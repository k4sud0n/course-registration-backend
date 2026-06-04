import type { Course } from '../types';

export function getTotalCredits(courseIds: string[], allCourses: Course[]): number {
  const selected = new Set(courseIds);
  return allCourses
    .filter((course) => selected.has(course.id))
    .reduce((sum, course) => sum + course.credits, 0);
}

export function hasTimeConflict(target: Course, enrolledCourseIds: string[], allCourses: Course[]): boolean {
  const occupied = new Set(
    allCourses
      .filter((course) => enrolledCourseIds.includes(course.id))
      .flatMap((course) => course.slots.map((slot) => `${slot.day}:${slot.period}`)),
  );

  return target.slots.some((slot) => occupied.has(`${slot.day}:${slot.period}`));
}

export function getUnavailableReason(
  course: Course,
  enrolledCourseIds: string[],
  allCourses: Course[],
  maxCredits: number,
): string | null {
  if (enrolledCourseIds.includes(course.id)) {
    return '이미 신청한 과목입니다.';
  }

  if (course.appliedCount >= course.capacity) {
    return '정원이 마감되었습니다.';
  }

  if (hasTimeConflict(course, enrolledCourseIds, allCourses)) {
    return '시간표가 겹치는 과목입니다.';
  }

  if (getTotalCredits(enrolledCourseIds, allCourses) + course.credits > maxCredits) {
    return `최대 ${maxCredits}학점을 초과할 수 없습니다.`;
  }

  return null;
}
