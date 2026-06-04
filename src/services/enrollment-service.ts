import type { CancelEnrollmentRequest, Course, EnrollmentRequest, EnrollmentResult } from '../types';
import { getTotalCredits, getUnavailableReason, hasTimeConflict } from './course-rules';
import type { CourseSeatCoordinator } from './course-seat-coordinator';
import type { CourseRegistrationRepository } from './repository';

export class EnrollmentService {
  constructor(
    private readonly repository: CourseRegistrationRepository,
    private readonly courseSeats: CourseSeatCoordinator,
  ) {}

  async apply(input: EnrollmentRequest): Promise<EnrollmentResult> {
    return this.courseSeats.apply(this.repository, input);
  }

  async cancel(input: CancelEnrollmentRequest): Promise<EnrollmentResult> {
    return this.courseSeats.cancel(this.repository, input);
  }
}

export async function applyWithinCourseLock(
  repository: CourseRegistrationRepository,
  input: EnrollmentRequest,
): Promise<EnrollmentResult> {
  const existing = await repository.getIdempotencyResult(input.idempotencyKey);
  if (existing) return JSON.parse(existing) as EnrollmentResult;

  const result = await computeApply(repository, input);
  await repository.saveIdempotencyResult(input.idempotencyKey, JSON.stringify(result));
  return result;
}

export async function cancelWithinCourseLock(
  repository: CourseRegistrationRepository,
  input: CancelEnrollmentRequest,
): Promise<EnrollmentResult> {
  const course = await repository.getCourse(input.courseId);
  if (!course) {
    return failure(404, 'COURSE_NOT_FOUND', '과목을 찾을 수 없습니다.');
  }

  const removed = await repository.removeEnrollment(input.studentId, input.courseId);
  if (!removed) {
    return failure(404, 'ENROLLMENT_NOT_FOUND', '신청 내역을 찾을 수 없습니다.');
  }

  const updated = await repository.updateCourse(input.courseId, {
    appliedCount: Math.max(0, course.appliedCount - 1),
  });

  return {
    ok: true,
    status: 200,
    code: 'ENROLLMENT_CANCELLED',
    message: '수강신청이 취소되었습니다.',
    course: updated ?? course,
  };
}

async function computeApply(
  repository: CourseRegistrationRepository,
  input: EnrollmentRequest,
): Promise<EnrollmentResult> {
  const student = await repository.getStudentByStudentId(input.studentId);
  if (!student) return failure(404, 'STUDENT_NOT_FOUND', '학생을 찾을 수 없습니다.');

  const course = await repository.getCourse(input.courseId);
  if (!course) return failure(404, 'COURSE_NOT_FOUND', '과목을 찾을 수 없습니다.');

  const enrollments = await repository.getEnrollments(input.studentId);
  const enrolledCourseIds = enrollments.map((enrollment) => enrollment.courseId);
  const allCourses = await repository.listCourses();
  const reason = getUnavailableReason(course, enrolledCourseIds, allCourses, student.maxCredits);

  if (reason) {
    const code = reason.includes('정원') ? 'COURSE_FULL'
      : reason.includes('이미') ? 'ALREADY_ENROLLED'
      : reason.includes('시간표') ? 'TIME_CONFLICT'
      : 'CREDIT_LIMIT_EXCEEDED';
    return failure(code === 'ALREADY_ENROLLED' ? 409 : 422, code, reason);
  }

  await repository.addEnrollment(input.studentId, input.courseId);
  await repository.removePreCart(input.studentId, input.courseId);
  const updated = await repository.updateCourse(input.courseId, { appliedCount: course.appliedCount + 1 });

  return {
    ok: true,
    status: 201,
    code: 'ENROLLMENT_CREATED',
    message: '수강신청이 완료되었습니다.',
    course: updated ?? course,
  };
}

export function enrichCourseAvailability(
  course: Course,
  enrolledCourseIds: string[],
  allCourses: Course[],
  maxCredits: number,
): Course & { unavailableReason: string | null; hasConflict: boolean; totalCreditsAfterApply: number } {
  return {
    ...course,
    unavailableReason: getUnavailableReason(course, enrolledCourseIds, allCourses, maxCredits),
    hasConflict: hasTimeConflict(course, enrolledCourseIds, allCourses),
    totalCreditsAfterApply: getTotalCredits(enrolledCourseIds, allCourses) + course.credits,
  };
}

function failure(status: number, code: string, message: string): EnrollmentResult {
  return { ok: false, status, code, message };
}
