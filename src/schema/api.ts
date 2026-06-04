import { z } from 'zod';

export const courseSlotSchema = z.object({
  day: z.enum(['월', '화', '수', '목', '금']),
  period: z.number().int().min(1).max(12),
});

export const courseSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  name: z.string().min(1),
  section: z.string().min(1),
  professor: z.string().min(1),
  credits: z.number().int().min(1).max(6),
  type: z.enum(['MAJOR', 'LIBERAL', 'ELECTIVE']),
  department: z.string().min(1),
  grade: z.number().int().min(1).max(6),
  classroom: z.string().min(1),
  capacity: z.number().int().min(1),
  appliedCount: z.number().int().min(0).default(0),
  preAppliedCount: z.number().int().min(0).default(0),
  timeText: z.string().min(1),
  slots: z.array(courseSlotSchema).min(1),
});

export const createCourseSchema = courseSchema;
export const updateCourseSchema = courseSchema.partial().omit({ id: true });

export const studentSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  name: z.string().min(1),
  department: z.string().min(1),
  grade: z.number().int().min(1).max(6),
  maxCredits: z.number().int().min(1).max(30),
  passwordHash: z.string().min(1),
});

export const updateStudentSchema = studentSchema.partial().omit({ id: true, studentId: true });

export const loginSchema = z.object({
  studentId: z.string().min(1),
  password: z.string().min(1),
});

export const adminLoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const applyEnrollmentSchema = z.object({
  courseId: z.string().min(1),
  idempotencyKey: z.string().min(8),
});

export const preCartSchema = z.object({
  courseId: z.string().min(1),
});

export const registrationWindowSchema = z.object({
  id: z.string().min(1),
  audience: z.string().min(1),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  description: z.string().min(1),
});

export const updateRegistrationWindowSchema = registrationWindowSchema.partial().omit({ id: true });
