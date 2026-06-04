import { describe, expect, it } from 'vitest';
import { InMemoryCourseSeatCoordinator } from '../src/services/course-seat-coordinator';
import { createSeededRepository } from '../src/services/in-memory-repository';
import { EnrollmentService } from '../src/services/enrollment-service';

describe('concurrent enrollment protection', () => {
  it('allows only one winner when fifty students compete for one remaining seat', async () => {
    const repository = createSeededRepository();
    const seats = new InMemoryCourseSeatCoordinator();
    const service = new EnrollmentService(repository, seats);

    await repository.updateCourse('CS410-01', { appliedCount: 29, capacity: 30 });
    await Promise.all(Array.from({ length: 50 }, (_, index) => repository.createStudent({
      id: `stress-${index}`,
      studentId: `20269${String(index).padStart(3, '0')}`,
      name: `부하학생${index}`,
      department: '컴퓨터공학과',
      grade: 4,
      maxCredits: 18,
      passwordHash: 'password123',
    })));

    const results = await Promise.all(Array.from({ length: 50 }, (_, index) => service.apply({
      studentId: `20269${String(index).padStart(3, '0')}`,
      courseId: 'CS410-01',
      idempotencyKey: `stress-${index}`,
    })));

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toHaveLength(49);
    expect((await repository.getCourse('CS410-01'))?.appliedCount).toBe(30);
  });
});
