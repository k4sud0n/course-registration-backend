import { DurableObject } from 'cloudflare:workers';
import type { CancelEnrollmentRequest, EnrollmentRequest, EnrollmentResult, Env } from '../types';
import { applyWithinCourseLock, cancelWithinCourseLock } from '../services/enrollment-service';
import { D1CourseRegistrationRepository } from '../services/repository';

export class CourseSeat extends DurableObject<Env> {
  async apply(input: EnrollmentRequest): Promise<EnrollmentResult> {
    const result = await applyWithinCourseLock(new D1CourseRegistrationRepository(this.env.DB), input);
    this.ctx.waitUntil(this.audit('apply', input, result));
    return result;
  }

  async cancel(input: CancelEnrollmentRequest): Promise<EnrollmentResult> {
    const result = await cancelWithinCourseLock(new D1CourseRegistrationRepository(this.env.DB), input);
    this.ctx.waitUntil(this.audit('cancel', input, result));
    return result;
  }

  private async audit(action: string, input: EnrollmentRequest | CancelEnrollmentRequest, result: EnrollmentResult): Promise<void> {
    if (!this.env.AUDIT_QUEUE) return;
    await this.env.AUDIT_QUEUE.send({
      action,
      studentId: input.studentId,
      courseId: input.courseId,
      result: result.code,
      at: new Date().toISOString(),
    });
  }
}
