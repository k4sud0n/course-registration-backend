import type { CancelEnrollmentRequest, EnrollmentRequest, EnrollmentResult, Env } from '../types';
import { applyWithinCourseLock, cancelWithinCourseLock } from './enrollment-service';
import type { CourseRegistrationRepository } from './repository';

export interface CourseSeatCoordinator {
  apply(repository: CourseRegistrationRepository, input: EnrollmentRequest): Promise<EnrollmentResult>;
  cancel(repository: CourseRegistrationRepository, input: CancelEnrollmentRequest): Promise<EnrollmentResult>;
}

export class InMemoryCourseSeatCoordinator implements CourseSeatCoordinator {
  private readonly queues = new Map<string, Promise<void>>();

  async apply(repository: CourseRegistrationRepository, input: EnrollmentRequest): Promise<EnrollmentResult> {
    return this.serial(input.courseId, () => applyWithinCourseLock(repository, input));
  }

  async cancel(repository: CourseRegistrationRepository, input: CancelEnrollmentRequest): Promise<EnrollmentResult> {
    return this.serial(input.courseId, () => cancelWithinCourseLock(repository, input));
  }

  private async serial<T>(courseId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(courseId) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.queues.set(courseId, previous.then(() => current));
    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.queues.get(courseId) === current) this.queues.delete(courseId);
    }
  }
}

export class DurableObjectCourseSeatCoordinator implements CourseSeatCoordinator {
  constructor(private readonly env: Env) {}

  async apply(_repository: CourseRegistrationRepository, input: EnrollmentRequest): Promise<EnrollmentResult> {
    const stub = this.env.COURSE_SEATS.getByName(input.courseId) as unknown as {
      apply(input: EnrollmentRequest): Promise<EnrollmentResult>;
    };
    return stub.apply(input);
  }

  async cancel(_repository: CourseRegistrationRepository, input: CancelEnrollmentRequest): Promise<EnrollmentResult> {
    const stub = this.env.COURSE_SEATS.getByName(input.courseId) as unknown as {
      cancel(input: CancelEnrollmentRequest): Promise<EnrollmentResult>;
    };
    return stub.cancel(input);
  }
}
