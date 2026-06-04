import { apiReference } from '@scalar/hono-api-reference';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Context, MiddlewareHandler } from 'hono';
import type { AuthUser, CourseFilters, Env, Student } from './types';
import { OPENAPI_YAML } from './openapi';
import {
  adminLoginSchema,
  applyEnrollmentSchema,
  createCourseSchema,
  preCartSchema,
  registrationWindowSchema,
  studentSchema,
  updateCourseSchema,
  updateRegistrationWindowSchema,
  updateStudentSchema,
} from './schema/api';
import { signToken, verifyPassword, verifyToken } from './services/auth';
import { DurableObjectCourseSeatCoordinator, type CourseSeatCoordinator } from './services/course-seat-coordinator';
import { enrichCourseAvailability } from './services/enrollment-service';
import { EnrollmentService } from './services/enrollment-service';
import { D1CourseRegistrationRepository, type CourseRegistrationRepository } from './services/repository';
import { getTotalCredits } from './services/course-rules';

type AppEnv = { Bindings: Env; Variables: { user: AuthUser } };
type AppContext = Context<AppEnv>;

interface AppDependencies {
  repository?: CourseRegistrationRepository;
  courseSeats?: CourseSeatCoordinator;
}

function publicStudent(student: Student): Omit<Student, 'passwordHash'> {
  const { passwordHash: _passwordHash, ...safe } = student;
  return safe;
}

function repositoryFor(c: { env: Env }, deps?: AppDependencies): CourseRegistrationRepository {
  return deps?.repository ?? new D1CourseRegistrationRepository(c.env.DB);
}

function seatsFor(c: { env: Env }, deps?: AppDependencies): CourseSeatCoordinator {
  return deps?.courseSeats ?? new DurableObjectCourseSeatCoordinator(c.env);
}

function error(code: string, message: string) {
  return { error: { code, message } };
}

function bool(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  return value === 'true' || value === '1';
}

const authenticate: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = c.req.header('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice('Bearer '.length) : null;
  if (!token) return c.json(error('UNAUTHORIZED', '인증 토큰이 필요합니다.'), 401);

  const user = await verifyToken(token, c.env.JWT_SECRET);
  if (!user) return c.json(error('UNAUTHORIZED', '유효하지 않은 인증 토큰입니다.'), 401);

  c.set('user', user);
  await next();
};

function requireAdmin(c: AppContext) {
  const user = c.get('user');
  if (user.role !== 'admin') return c.json(error('FORBIDDEN', '관리자 권한이 필요합니다.'), 403);
  return null;
}

export function createApp(deps?: AppDependencies) {
  const app = new Hono<AppEnv>();

  app.use('*', cors({
    origin: (origin, c) => c.env.CORS_ORIGIN ?? origin ?? '*',
    allowHeaders: ['authorization', 'content-type'],
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  }));

  app.get('/', (c) => c.redirect('/api/docs'));
  app.get('/openapi.yaml', (c) => c.text(OPENAPI_YAML, 200, { 'content-type': 'application/yaml; charset=utf-8' }));
  app.get('/api/docs', apiReference({ url: '/openapi.yaml', theme: 'default' }));

  app.post('/api/auth/login', zValidator('json', studentSchema.pick({ studentId: true }).extend({ password: studentSchema.shape.passwordHash })), async (c) => {
    const body = c.req.valid('json');
    const repository = repositoryFor(c, deps);
    const student = await repository.getStudentByStudentId(body.studentId);
    if (!student || !(await verifyPassword(body.password, student.passwordHash))) {
      return c.json(error('INVALID_CREDENTIALS', '학번 또는 비밀번호가 올바르지 않습니다.'), 401);
    }

    return c.json({
      token: await signToken({ sub: student.studentId, role: 'student' }, c.env.JWT_SECRET),
      student: publicStudent(student),
    });
  });

  app.post('/api/admin/auth/login', zValidator('json', adminLoginSchema), async (c) => {
    const body = c.req.valid('json');
    const repository = repositoryFor(c, deps);
    const admin = await repository.getAdminByUsername(body.username);
    if (!admin || !(await verifyPassword(body.password, admin.passwordHash))) {
      return c.json(error('INVALID_CREDENTIALS', '관리자 계정 또는 비밀번호가 올바르지 않습니다.'), 401);
    }

    return c.json({
      token: await signToken({ sub: admin.username, role: 'admin' }, c.env.JWT_SECRET),
      admin: { id: admin.id, username: admin.username, name: admin.name },
    });
  });

  app.use('/api/*', authenticate);

  app.get('/api/me', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const student = await repositoryFor(c, deps).getStudentByStudentId(user.sub);
    if (!student) return c.json(error('STUDENT_NOT_FOUND', '학생을 찾을 수 없습니다.'), 404);
    return c.json({ student: publicStudent(student) });
  });

  app.get('/api/registration-info', async (c) => {
    const repository = repositoryFor(c, deps);
    const windows = await repository.listRegistrationWindows();
    return c.json({
      schoolName: '한국대학교',
      semester: '2026-2',
      periodText: '2026년 8월 17일 - 2026년 8월 20일',
      notices: ['신청 요청은 서버에서 정원과 시간표를 재검증합니다.', '동일 요청 재시도에는 idempotencyKey를 사용합니다.'],
      windows,
    });
  });

  app.get('/api/courses', async (c) => {
    const user = c.get('user');
    const query = c.req.query();
    const filters: CourseFilters = {
      type: query.type as CourseFilters['type'],
      department: query.department,
      grade: query.grade ? Number(query.grade) : undefined,
      keyword: query.keyword,
      availableOnly: bool(query.availableOnly),
      excludeConflict: bool(query.excludeConflict),
      sort: query.sort as CourseFilters['sort'],
      studentId: user.role === 'student' ? user.sub : undefined,
    };
    const repository = repositoryFor(c, deps);
    const student = user.role === 'student' ? await repository.getStudentByStudentId(user.sub) : null;
    const enrollments = student ? await repository.getEnrollments(user.sub) : [];
    const enrolledCourseIds = enrollments.map((enrollment) => enrollment.courseId);
    const allCourses = await repository.listCourses();
    let filtered = await repository.listCourses(filters);
    if (filters.excludeConflict && student) {
      filtered = filtered.filter((course) => !enrichCourseAvailability(course, enrolledCourseIds, allCourses, student.maxCredits).hasConflict);
    }

    return c.json({
      courses: student
        ? filtered.map((course) => enrichCourseAvailability(course, enrolledCourseIds, allCourses, student.maxCredits))
        : filtered,
    });
  });

  app.get('/api/enrollments', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const repository = repositoryFor(c, deps);
    const enrollments = await repository.getEnrollments(user.sub);
    const allCourses = await repository.listCourses();
    const courseIds = enrollments.map((enrollment) => enrollment.courseId);
    const courses = allCourses.filter((course) => courseIds.includes(course.id));
    return c.json({ enrollments, courses, totalCredits: getTotalCredits(courseIds, allCourses) });
  });

  app.post('/api/enrollments', zValidator('json', applyEnrollmentSchema), async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const body = c.req.valid('json');
    const service = new EnrollmentService(repositoryFor(c, deps), seatsFor(c, deps));
    const result = await service.apply({ studentId: user.sub, courseId: body.courseId, idempotencyKey: body.idempotencyKey });
    if (!result.ok) return c.json(error(result.code, result.message), result.status as 400);
    return c.json(result, 201);
  });

  app.delete('/api/enrollments/:courseId', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const service = new EnrollmentService(repositoryFor(c, deps), seatsFor(c, deps));
    const result = await service.cancel({ studentId: user.sub, courseId: c.req.param('courseId') });
    if (!result.ok) return c.json(error(result.code, result.message), result.status as 400);
    return c.json(result);
  });

  app.get('/api/pre-cart', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const repository = repositoryFor(c, deps);
    const items = await repository.getPreCart(user.sub);
    const allCourses = await repository.listCourses();
    const courseIds = items.map((item) => item.courseId);
    return c.json({ items, courses: allCourses.filter((course) => courseIds.includes(course.id)) });
  });

  app.post('/api/pre-cart', zValidator('json', preCartSchema), async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const body = c.req.valid('json');
    const repository = repositoryFor(c, deps);
    const course = await repository.getCourse(body.courseId);
    if (!course) return c.json(error('COURSE_NOT_FOUND', '과목을 찾을 수 없습니다.'), 404);
    await repository.addPreCart(user.sub, body.courseId);
    await repository.updateCourse(body.courseId, { preAppliedCount: course.preAppliedCount + 1 });
    return c.json({ ok: true, courseId: body.courseId }, 201);
  });

  app.delete('/api/pre-cart/:courseId', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const repository = repositoryFor(c, deps);
    const course = await repository.getCourse(c.req.param('courseId'));
    const removed = await repository.removePreCart(user.sub, c.req.param('courseId'));
    if (removed && course) await repository.updateCourse(course.id, { preAppliedCount: Math.max(0, course.preAppliedCount - 1) });
    return c.json({ ok: true, removed });
  });

  app.post('/api/pre-cart/apply-all', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const repository = repositoryFor(c, deps);
    const service = new EnrollmentService(repository, seatsFor(c, deps));
    const items = await repository.getPreCart(user.sub);
    const results = [];
    for (const item of items) {
      results.push(await service.apply({
        studentId: user.sub,
        courseId: item.courseId,
        idempotencyKey: `pre-cart:${user.sub}:${item.courseId}`,
      }));
    }
    return c.json({ results });
  });

  app.get('/api/timetable', async (c) => {
    const user = c.get('user');
    if (user.role !== 'student') return c.json(error('FORBIDDEN', '학생 권한이 필요합니다.'), 403);
    const repository = repositoryFor(c, deps);
    const enrollments = await repository.getEnrollments(user.sub);
    const allCourses = await repository.listCourses();
    const courseIds = new Set(enrollments.map((enrollment) => enrollment.courseId));
    const courses = allCourses.filter((course) => courseIds.has(course.id));
    return c.json({
      slots: courses.flatMap((course) => course.slots.map((slot) => ({
        ...slot,
        courseId: course.id,
        code: course.code,
        name: course.name,
        classroom: course.classroom,
      }))),
    });
  });

  app.get('/api/admin/courses', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    return c.json({ courses: await repositoryFor(c, deps).listCourses() });
  });

  app.post('/api/admin/courses', zValidator('json', createCourseSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const course = await repositoryFor(c, deps).createCourse(c.req.valid('json'));
    return c.json({ course }, 201);
  });

  app.patch('/api/admin/courses/:courseId', zValidator('json', updateCourseSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const course = await repositoryFor(c, deps).updateCourse(c.req.param('courseId'), c.req.valid('json'));
    if (!course) return c.json(error('COURSE_NOT_FOUND', '과목을 찾을 수 없습니다.'), 404);
    return c.json({ course });
  });

  app.delete('/api/admin/courses/:courseId', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    return c.json({ ok: await repositoryFor(c, deps).deleteCourse(c.req.param('courseId')) });
  });

  app.get('/api/admin/students', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const students = await repositoryFor(c, deps).listStudents();
    return c.json({ students: students.map(publicStudent) });
  });

  app.post('/api/admin/students', zValidator('json', studentSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const student = await repositoryFor(c, deps).createStudent(c.req.valid('json'));
    return c.json({ student: publicStudent(student) }, 201);
  });

  app.patch('/api/admin/students/:studentId', zValidator('json', updateStudentSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const student = await repositoryFor(c, deps).updateStudent(c.req.param('studentId'), c.req.valid('json'));
    if (!student) return c.json(error('STUDENT_NOT_FOUND', '학생을 찾을 수 없습니다.'), 404);
    return c.json({ student: publicStudent(student) });
  });

  app.delete('/api/admin/students/:studentId', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    return c.json({ ok: await repositoryFor(c, deps).deleteStudent(c.req.param('studentId')) });
  });

  app.get('/api/admin/registration-windows', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    return c.json({ windows: await repositoryFor(c, deps).listRegistrationWindows() });
  });

  app.post('/api/admin/registration-windows', zValidator('json', registrationWindowSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const window = await repositoryFor(c, deps).createRegistrationWindow(c.req.valid('json'));
    return c.json({ window }, 201);
  });

  app.patch('/api/admin/registration-windows/:id', zValidator('json', updateRegistrationWindowSchema), async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    const window = await repositoryFor(c, deps).updateRegistrationWindow(c.req.param('id'), c.req.valid('json'));
    if (!window) return c.json(error('WINDOW_NOT_FOUND', '수강신청 일정을 찾을 수 없습니다.'), 404);
    return c.json({ window });
  });

  app.delete('/api/admin/registration-windows/:id', async (c) => {
    const forbidden = requireAdmin(c);
    if (forbidden) return forbidden;
    return c.json({ ok: await repositoryFor(c, deps).deleteRegistrationWindow(c.req.param('id')) });
  });

  return app;
}
