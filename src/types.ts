export type CourseType = 'MAJOR' | 'LIBERAL' | 'ELECTIVE';

export type DayOfWeek = '월' | '화' | '수' | '목' | '금';

export interface CourseSlot {
  day: DayOfWeek;
  period: number;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  section: string;
  professor: string;
  credits: number;
  type: CourseType;
  department: string;
  grade: number;
  classroom: string;
  capacity: number;
  appliedCount: number;
  preAppliedCount: number;
  timeText: string;
  slots: CourseSlot[];
}

export interface Student {
  id: string;
  studentId: string;
  name: string;
  department: string;
  grade: number;
  maxCredits: number;
  passwordHash: string;
}

export interface AdminUser {
  id: string;
  username: string;
  name: string;
  passwordHash: string;
}

export interface RegistrationWindow {
  id: string;
  audience: string;
  startsAt: string;
  endsAt: string;
  description: string;
}

export interface Enrollment {
  studentId: string;
  courseId: string;
  createdAt: string;
}

export interface PreCartItem {
  studentId: string;
  courseId: string;
  createdAt: string;
}

export interface CourseFilters {
  type?: CourseType;
  department?: string;
  grade?: number;
  keyword?: string;
  availableOnly?: boolean;
  excludeConflict?: boolean;
  sort?: 'name' | 'credits' | 'capacity' | 'appliedCount';
  studentId?: string;
}

export interface AuthUser {
  sub: string;
  role: 'student' | 'admin';
}

export interface Env {
  DB: D1Database;
  COURSE_SEATS: DurableObjectNamespace;
  AUDIT_QUEUE?: Queue;
  JWT_SECRET: string;
  CORS_ORIGIN?: string;
}

export interface EnrollmentRequest {
  studentId: string;
  courseId: string;
  idempotencyKey: string;
}

export interface CancelEnrollmentRequest {
  studentId: string;
  courseId: string;
}

export interface EnrollmentResult {
  ok: boolean;
  status: number;
  code: string;
  message: string;
  course?: Course;
}
