import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { InMemoryCourseSeatCoordinator } from '../src/services/course-seat-coordinator';
import { createSeededRepository } from '../src/services/in-memory-repository';

const env = {
  JWT_SECRET: 'test-secret',
  CORS_ORIGIN: 'http://localhost:5173',
};

async function login(app: ReturnType<typeof createApp>) {
  const response = await app.request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ studentId: '20261234', password: 'password123' }),
    headers: { 'content-type': 'application/json' },
  }, env);

  const body = await response.json() as { token: string };
  return body.token;
}

describe('frontend-compatible API', () => {
  it('logs in and returns the mock-compatible student shape', async () => {
    const app = createApp({
      repository: createSeededRepository(),
      courseSeats: new InMemoryCourseSeatCoordinator(),
    });

    const token = await login(app);
    const response = await app.request('/api/me', {
      headers: { authorization: `Bearer ${token}` },
    }, env);
    const body = await response.json() as { student: { studentId: string; maxCredits: number } };

    expect(response.status).toBe(200);
    expect(body.student).toMatchObject({ studentId: '20261234', maxCredits: 18 });
  });

  it('returns courses with the exact frontend field names', async () => {
    const app = createApp({
      repository: createSeededRepository(),
      courseSeats: new InMemoryCourseSeatCoordinator(),
    });
    const token = await login(app);

    const response = await app.request('/api/courses?type=MAJOR&keyword=데이터', {
      headers: { authorization: `Bearer ${token}` },
    }, env);
    const body = await response.json() as { courses: Array<Record<string, unknown>> };

    expect(response.status).toBe(200);
    expect(body.courses).toHaveLength(1);
    expect(body.courses[0]).toMatchObject({
      id: 'CS301-01',
      code: 'CS301',
      name: '데이터베이스',
      appliedCount: 39,
      preAppliedCount: 27,
      timeText: '월 3-4',
    });
  });

  it('applies for and cancels a course through durable-seat-style coordination', async () => {
    const app = createApp({
      repository: createSeededRepository(),
      courseSeats: new InMemoryCourseSeatCoordinator(),
    });
    const token = await login(app);

    const apply = await app.request('/api/enrollments', {
      method: 'POST',
      body: JSON.stringify({ courseId: 'CS330-01', idempotencyKey: 'apply-cs330' }),
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
    }, env);

    expect(apply.status).toBe(201);

    const cancel = await app.request('/api/enrollments/CS330-01', {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    }, env);

    expect(cancel.status).toBe(200);
  });

  it('admin users can create and patch courses', async () => {
    const app = createApp({
      repository: createSeededRepository(),
      courseSeats: new InMemoryCourseSeatCoordinator(),
    });

    const loginResponse = await app.request('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
      headers: { 'content-type': 'application/json' },
    }, env);
    const { token } = await loginResponse.json() as { token: string };

    const createResponse = await app.request('/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify({
        id: 'CS999-01',
        code: 'CS999',
        name: '클라우드 아키텍처',
        section: '01',
        professor: '한교수',
        credits: 3,
        type: 'MAJOR',
        department: 'CS',
        grade: 3,
        classroom: '공학관 999',
        capacity: 25,
        timeText: '화 5-6',
        slots: [{ day: '화', period: 5 }, { day: '화', period: 6 }],
      }),
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
    }, env);

    expect(createResponse.status).toBe(201);

    const patchResponse = await app.request('/api/admin/courses/CS999-01', {
      method: 'PATCH',
      body: JSON.stringify({ capacity: 30 }),
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
    }, env);

    expect(patchResponse.status).toBe(200);
    expect(await patchResponse.json()).toMatchObject({ course: { capacity: 30 } });
  });
});
