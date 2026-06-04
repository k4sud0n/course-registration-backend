import { describe, expect, it } from 'vitest';
import { courses, student } from '../src/data/seed';
import { getTotalCredits, getUnavailableReason, hasTimeConflict } from '../src/services/course-rules';

describe('course registration rules', () => {
  it('detects time conflicts using the frontend slot model', () => {
    const programming = courses.find((course) => course.id === 'CS101-01');

    expect(programming).toBeDefined();
    expect(hasTimeConflict(programming!, ['CS101-01'], courses)).toBe(true);
  });

  it('rejects applications that exceed the student max credits', () => {
    const reason = getUnavailableReason(
      courses.find((course) => course.id === 'BUS205-01')!,
      ['CS101-01', 'CS201-02', 'CS330-01', 'LIB101-01', 'LIB210-03', 'CS410-01'],
      courses,
      student.maxCredits,
    );

    expect(reason).toContain('18학점');
  });

  it('computes total credits from enrolled course ids', () => {
    expect(getTotalCredits(['CS101-01', 'CS201-02'], courses)).toBe(6);
  });
});
