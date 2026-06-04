import type {
  AdminUser,
  Course,
  CourseFilters,
  Enrollment,
  PreCartItem,
  RegistrationWindow,
  Student,
} from '../types';

export interface CourseRegistrationRepository {
  getStudentByStudentId(studentId: string): Promise<Student | null>;
  listStudents(): Promise<Student[]>;
  createStudent(student: Student): Promise<Student>;
  updateStudent(studentId: string, patch: Partial<Omit<Student, 'id' | 'studentId'>>): Promise<Student | null>;
  deleteStudent(studentId: string): Promise<boolean>;

  getAdminByUsername(username: string): Promise<AdminUser | null>;

  listCourses(filters?: CourseFilters): Promise<Course[]>;
  getCourse(courseId: string): Promise<Course | null>;
  createCourse(course: Course): Promise<Course>;
  updateCourse(courseId: string, patch: Partial<Course>): Promise<Course | null>;
  deleteCourse(courseId: string): Promise<boolean>;

  getEnrollments(studentId: string): Promise<Enrollment[]>;
  addEnrollment(studentId: string, courseId: string): Promise<void>;
  removeEnrollment(studentId: string, courseId: string): Promise<boolean>;

  getPreCart(studentId: string): Promise<PreCartItem[]>;
  addPreCart(studentId: string, courseId: string): Promise<void>;
  removePreCart(studentId: string, courseId: string): Promise<boolean>;

  listRegistrationWindows(): Promise<RegistrationWindow[]>;
  createRegistrationWindow(window: RegistrationWindow): Promise<RegistrationWindow>;
  updateRegistrationWindow(id: string, patch: Partial<Omit<RegistrationWindow, 'id'>>): Promise<RegistrationWindow | null>;
  deleteRegistrationWindow(id: string): Promise<boolean>;

  getIdempotencyResult(key: string): Promise<string | null>;
  saveIdempotencyResult(key: string, result: string): Promise<void>;
}

type CourseRow = Omit<Course, 'appliedCount' | 'preAppliedCount' | 'timeText' | 'slots'> & {
  applied_count: number;
  pre_applied_count: number;
  time_text: string;
  slots_json: string;
};

type StudentRow = Omit<Student, 'studentId' | 'maxCredits' | 'passwordHash'> & {
  student_id: string;
  max_credits: number;
  password_hash: string;
};

type AdminRow = Omit<AdminUser, 'passwordHash'> & { password_hash: string };
type EnrollmentRow = { student_id: string; course_id: string; created_at: string };
type PreCartRow = { student_id: string; course_id: string; created_at: string };
type RegistrationWindowRow = {
  id: string;
  audience: string;
  starts_at: string;
  ends_at: string;
  description: string;
};

function mapCourse(row: CourseRow): Course {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    section: row.section,
    professor: row.professor,
    credits: row.credits,
    type: row.type,
    department: row.department,
    grade: row.grade,
    classroom: row.classroom,
    capacity: row.capacity,
    appliedCount: row.applied_count,
    preAppliedCount: row.pre_applied_count,
    timeText: row.time_text,
    slots: JSON.parse(row.slots_json),
  };
}

function mapStudent(row: StudentRow): Student {
  return {
    id: row.id,
    studentId: row.student_id,
    name: row.name,
    department: row.department,
    grade: row.grade,
    maxCredits: row.max_credits,
    passwordHash: row.password_hash,
  };
}

function mapAdmin(row: AdminRow): AdminUser {
  return { id: row.id, username: row.username, name: row.name, passwordHash: row.password_hash };
}

function mapEnrollment(row: EnrollmentRow): Enrollment {
  return { studentId: row.student_id, courseId: row.course_id, createdAt: row.created_at };
}

function mapPreCart(row: PreCartRow): PreCartItem {
  return { studentId: row.student_id, courseId: row.course_id, createdAt: row.created_at };
}

function mapWindow(row: RegistrationWindowRow): RegistrationWindow {
  return {
    id: row.id,
    audience: row.audience,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    description: row.description,
  };
}

export class D1CourseRegistrationRepository implements CourseRegistrationRepository {
  constructor(private readonly db: D1Database) {}

  async getStudentByStudentId(studentId: string): Promise<Student | null> {
    const row = await this.db.prepare('SELECT * FROM students WHERE student_id = ?').bind(studentId).first<StudentRow>();
    return row ? mapStudent(row) : null;
  }

  async listStudents(): Promise<Student[]> {
    const result = await this.db.prepare('SELECT * FROM students ORDER BY student_id').all<StudentRow>();
    return result.results.map(mapStudent);
  }

  async createStudent(student: Student): Promise<Student> {
    await this.db.prepare(`
      INSERT INTO students (id, student_id, name, department, grade, max_credits, password_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(student.id, student.studentId, student.name, student.department, student.grade, student.maxCredits, student.passwordHash).run();
    return student;
  }

  async updateStudent(studentId: string, patch: Partial<Omit<Student, 'id' | 'studentId'>>): Promise<Student | null> {
    const existing = await this.getStudentByStudentId(studentId);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    await this.db.prepare(`
      UPDATE students SET name = ?, department = ?, grade = ?, max_credits = ?, password_hash = ? WHERE student_id = ?
    `).bind(next.name, next.department, next.grade, next.maxCredits, next.passwordHash, studentId).run();
    return next;
  }

  async deleteStudent(studentId: string): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM students WHERE student_id = ?').bind(studentId).run();
    return result.meta.changes > 0;
  }

  async getAdminByUsername(username: string): Promise<AdminUser | null> {
    const row = await this.db.prepare('SELECT * FROM admins WHERE username = ?').bind(username).first<AdminRow>();
    return row ? mapAdmin(row) : null;
  }

  async listCourses(filters: CourseFilters = {}): Promise<Course[]> {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (filters.type) {
      clauses.push('type = ?');
      values.push(filters.type);
    }
    if (filters.department) {
      clauses.push('department = ?');
      values.push(filters.department);
    }
    if (filters.grade) {
      clauses.push('grade = ?');
      values.push(filters.grade);
    }
    if (filters.keyword) {
      clauses.push('(name LIKE ? OR code LIKE ? OR professor LIKE ?)');
      values.push(`%${filters.keyword}%`, `%${filters.keyword}%`, `%${filters.keyword}%`);
    }
    if (filters.availableOnly) {
      clauses.push('applied_count < capacity');
    }
    const orderColumn = filters.sort === 'credits' ? 'credits'
      : filters.sort === 'capacity' ? 'capacity'
      : filters.sort === 'appliedCount' ? 'applied_count'
      : 'name';
    const sql = `SELECT * FROM courses${clauses.length ? ` WHERE ${clauses.join(' AND ')}` : ''} ORDER BY ${orderColumn}, id`;
    const result = await this.db.prepare(sql).bind(...values).all<CourseRow>();
    return result.results.map(mapCourse);
  }

  async getCourse(courseId: string): Promise<Course | null> {
    const row = await this.db.prepare('SELECT * FROM courses WHERE id = ?').bind(courseId).first<CourseRow>();
    return row ? mapCourse(row) : null;
  }

  async createCourse(course: Course): Promise<Course> {
    await this.db.prepare(`
      INSERT INTO courses (
        id, code, name, section, professor, credits, type, department, grade, classroom,
        capacity, applied_count, pre_applied_count, time_text, slots_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      course.id,
      course.code,
      course.name,
      course.section,
      course.professor,
      course.credits,
      course.type,
      course.department,
      course.grade,
      course.classroom,
      course.capacity,
      course.appliedCount,
      course.preAppliedCount,
      course.timeText,
      JSON.stringify(course.slots),
    ).run();
    return course;
  }

  async updateCourse(courseId: string, patch: Partial<Course>): Promise<Course | null> {
    const existing = await this.getCourse(courseId);
    if (!existing) return null;
    const next = { ...existing, ...patch, id: courseId };
    await this.db.prepare(`
      UPDATE courses SET
        code = ?, name = ?, section = ?, professor = ?, credits = ?, type = ?, department = ?,
        grade = ?, classroom = ?, capacity = ?, applied_count = ?, pre_applied_count = ?,
        time_text = ?, slots_json = ?
      WHERE id = ?
    `).bind(
      next.code,
      next.name,
      next.section,
      next.professor,
      next.credits,
      next.type,
      next.department,
      next.grade,
      next.classroom,
      next.capacity,
      next.appliedCount,
      next.preAppliedCount,
      next.timeText,
      JSON.stringify(next.slots),
      courseId,
    ).run();
    return next;
  }

  async deleteCourse(courseId: string): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM courses WHERE id = ?').bind(courseId).run();
    return result.meta.changes > 0;
  }

  async getEnrollments(studentId: string): Promise<Enrollment[]> {
    const result = await this.db.prepare('SELECT * FROM enrollments WHERE student_id = ? ORDER BY created_at').bind(studentId).all<EnrollmentRow>();
    return result.results.map(mapEnrollment);
  }

  async addEnrollment(studentId: string, courseId: string): Promise<void> {
    await this.db.prepare('INSERT INTO enrollments (student_id, course_id, created_at) VALUES (?, ?, ?)').bind(studentId, courseId, new Date().toISOString()).run();
  }

  async removeEnrollment(studentId: string, courseId: string): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM enrollments WHERE student_id = ? AND course_id = ?').bind(studentId, courseId).run();
    return result.meta.changes > 0;
  }

  async getPreCart(studentId: string): Promise<PreCartItem[]> {
    const result = await this.db.prepare('SELECT * FROM pre_cart WHERE student_id = ? ORDER BY created_at').bind(studentId).all<PreCartRow>();
    return result.results.map(mapPreCart);
  }

  async addPreCart(studentId: string, courseId: string): Promise<void> {
    await this.db.prepare('INSERT OR IGNORE INTO pre_cart (student_id, course_id, created_at) VALUES (?, ?, ?)').bind(studentId, courseId, new Date().toISOString()).run();
  }

  async removePreCart(studentId: string, courseId: string): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM pre_cart WHERE student_id = ? AND course_id = ?').bind(studentId, courseId).run();
    return result.meta.changes > 0;
  }

  async listRegistrationWindows(): Promise<RegistrationWindow[]> {
    const result = await this.db.prepare('SELECT * FROM registration_windows ORDER BY starts_at').all<RegistrationWindowRow>();
    return result.results.map(mapWindow);
  }

  async createRegistrationWindow(window: RegistrationWindow): Promise<RegistrationWindow> {
    await this.db.prepare('INSERT INTO registration_windows (id, audience, starts_at, ends_at, description) VALUES (?, ?, ?, ?, ?)')
      .bind(window.id, window.audience, window.startsAt, window.endsAt, window.description)
      .run();
    return window;
  }

  async updateRegistrationWindow(id: string, patch: Partial<Omit<RegistrationWindow, 'id'>>): Promise<RegistrationWindow | null> {
    const existing = (await this.listRegistrationWindows()).find((window) => window.id === id);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    await this.db.prepare('UPDATE registration_windows SET audience = ?, starts_at = ?, ends_at = ?, description = ? WHERE id = ?')
      .bind(next.audience, next.startsAt, next.endsAt, next.description, id)
      .run();
    return next;
  }

  async deleteRegistrationWindow(id: string): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM registration_windows WHERE id = ?').bind(id).run();
    return result.meta.changes > 0;
  }

  async getIdempotencyResult(key: string): Promise<string | null> {
    const row = await this.db.prepare('SELECT result_json FROM idempotency_keys WHERE key = ?').bind(key).first<{ result_json: string }>();
    return row?.result_json ?? null;
  }

  async saveIdempotencyResult(key: string, result: string): Promise<void> {
    await this.db.prepare('INSERT OR REPLACE INTO idempotency_keys (key, result_json, created_at) VALUES (?, ?, ?)')
      .bind(key, result, new Date().toISOString())
      .run();
  }
}
