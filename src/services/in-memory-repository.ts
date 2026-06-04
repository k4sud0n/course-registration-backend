import { admin, courses, initialEnrollments, initialPreCart, registrationWindows, student } from '../data/seed';
import type {
  AdminUser,
  Course,
  CourseFilters,
  Enrollment,
  PreCartItem,
  RegistrationWindow,
  Student,
} from '../types';
import type { CourseRegistrationRepository } from './repository';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class InMemoryRepository implements CourseRegistrationRepository {
  private readonly students = new Map<string, Student>();
  private readonly admins = new Map<string, AdminUser>();
  private readonly courses = new Map<string, Course>();
  private readonly enrollments = new Map<string, Enrollment>();
  private readonly preCart = new Map<string, PreCartItem>();
  private readonly windows = new Map<string, RegistrationWindow>();
  private readonly idempotency = new Map<string, string>();

  constructor(seed?: {
    students?: Student[];
    admins?: AdminUser[];
    courses?: Course[];
    enrollments?: Enrollment[];
    preCart?: PreCartItem[];
    windows?: RegistrationWindow[];
  }) {
    for (const item of seed?.students ?? []) this.students.set(item.studentId, clone(item));
    for (const item of seed?.admins ?? []) this.admins.set(item.username, clone(item));
    for (const item of seed?.courses ?? []) this.courses.set(item.id, clone(item));
    for (const item of seed?.enrollments ?? []) this.enrollments.set(`${item.studentId}:${item.courseId}`, clone(item));
    for (const item of seed?.preCart ?? []) this.preCart.set(`${item.studentId}:${item.courseId}`, clone(item));
    for (const item of seed?.windows ?? []) this.windows.set(item.id, clone(item));
  }

  async getStudentByStudentId(studentId: string): Promise<Student | null> {
    return clone(this.students.get(studentId) ?? null);
  }

  async listStudents(): Promise<Student[]> {
    return [...this.students.values()].map(clone);
  }

  async createStudent(newStudent: Student): Promise<Student> {
    this.students.set(newStudent.studentId, clone(newStudent));
    return clone(newStudent);
  }

  async updateStudent(studentId: string, patch: Partial<Omit<Student, 'id' | 'studentId'>>): Promise<Student | null> {
    const existing = this.students.get(studentId);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    this.students.set(studentId, next);
    return clone(next);
  }

  async deleteStudent(studentId: string): Promise<boolean> {
    return this.students.delete(studentId);
  }

  async getAdminByUsername(username: string): Promise<AdminUser | null> {
    return clone(this.admins.get(username) ?? null);
  }

  async listCourses(filters: CourseFilters = {}): Promise<Course[]> {
    let items = [...this.courses.values()];
    if (filters.type) items = items.filter((course) => course.type === filters.type);
    if (filters.department) items = items.filter((course) => course.department === filters.department);
    if (filters.grade) items = items.filter((course) => course.grade === filters.grade);
    if (filters.keyword) {
      const keyword = filters.keyword.toLowerCase();
      items = items.filter((course) =>
        `${course.name} ${course.code} ${course.professor}`.toLowerCase().includes(keyword),
      );
    }
    if (filters.availableOnly) items = items.filter((course) => course.appliedCount < course.capacity);
    const sort = filters.sort ?? 'name';
    items.sort((a, b) => {
      const aValue = a[sort];
      const bValue = b[sort];
      return typeof aValue === 'number' && typeof bValue === 'number'
        ? aValue - bValue
        : String(aValue).localeCompare(String(bValue), 'ko');
    });
    return items.map(clone);
  }

  async getCourse(courseId: string): Promise<Course | null> {
    return clone(this.courses.get(courseId) ?? null);
  }

  async createCourse(course: Course): Promise<Course> {
    this.courses.set(course.id, clone(course));
    return clone(course);
  }

  async updateCourse(courseId: string, patch: Partial<Course>): Promise<Course | null> {
    const existing = this.courses.get(courseId);
    if (!existing) return null;
    const next = { ...existing, ...patch, id: courseId };
    this.courses.set(courseId, clone(next));
    return clone(next);
  }

  async deleteCourse(courseId: string): Promise<boolean> {
    return this.courses.delete(courseId);
  }

  async getEnrollments(studentId: string): Promise<Enrollment[]> {
    return [...this.enrollments.values()].filter((item) => item.studentId === studentId).map(clone);
  }

  async addEnrollment(studentId: string, courseId: string): Promise<void> {
    this.enrollments.set(`${studentId}:${courseId}`, { studentId, courseId, createdAt: new Date().toISOString() });
  }

  async removeEnrollment(studentId: string, courseId: string): Promise<boolean> {
    return this.enrollments.delete(`${studentId}:${courseId}`);
  }

  async getPreCart(studentId: string): Promise<PreCartItem[]> {
    return [...this.preCart.values()].filter((item) => item.studentId === studentId).map(clone);
  }

  async addPreCart(studentId: string, courseId: string): Promise<void> {
    this.preCart.set(`${studentId}:${courseId}`, { studentId, courseId, createdAt: new Date().toISOString() });
  }

  async removePreCart(studentId: string, courseId: string): Promise<boolean> {
    return this.preCart.delete(`${studentId}:${courseId}`);
  }

  async listRegistrationWindows(): Promise<RegistrationWindow[]> {
    return [...this.windows.values()].map(clone);
  }

  async createRegistrationWindow(window: RegistrationWindow): Promise<RegistrationWindow> {
    this.windows.set(window.id, clone(window));
    return clone(window);
  }

  async updateRegistrationWindow(id: string, patch: Partial<Omit<RegistrationWindow, 'id'>>): Promise<RegistrationWindow | null> {
    const existing = this.windows.get(id);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    this.windows.set(id, clone(next));
    return clone(next);
  }

  async deleteRegistrationWindow(id: string): Promise<boolean> {
    return this.windows.delete(id);
  }

  async getIdempotencyResult(key: string): Promise<string | null> {
    return this.idempotency.get(key) ?? null;
  }

  async saveIdempotencyResult(key: string, result: string): Promise<void> {
    this.idempotency.set(key, result);
  }
}

export function createSeededRepository(): InMemoryRepository {
  return new InMemoryRepository({
    students: [student],
    admins: [admin],
    courses,
    enrollments: initialEnrollments.map((courseId) => ({
      studentId: student.studentId,
      courseId,
      createdAt: new Date('2026-08-17T01:00:00+09:00').toISOString(),
    })),
    preCart: initialPreCart.map((courseId) => ({
      studentId: student.studentId,
      courseId,
      createdAt: new Date('2026-08-16T01:00:00+09:00').toISOString(),
    })),
    windows: registrationWindows,
  });
}
