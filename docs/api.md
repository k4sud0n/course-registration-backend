# Course Registration Backend API

Base URL for local development is `http://localhost:8787`.

Interactive docs are served at `/api/docs`, and the OpenAPI source is served at `/openapi.yaml`.

## Authentication

Student login:

```bash
curl -s http://localhost:8787/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"studentId":"20261234","password":"password123"}'
```

Admin login:

```bash
curl -s http://localhost:8787/api/admin/auth/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin","password":"admin123"}'
```

Use the returned token as `Authorization: Bearer <token>`.

## Error Format

```json
{
  "error": {
    "code": "TIME_CONFLICT",
    "message": "시간표가 겹치는 과목입니다."
  }
}
```

## Student APIs

- `GET /api/me`: current student profile, without `passwordHash`.
- `GET /api/registration-info`: semester metadata, notices, and registration windows.
- `GET /api/courses`: returns frontend-compatible course fields: `id`, `code`, `name`, `section`, `professor`, `credits`, `type`, `department`, `grade`, `classroom`, `capacity`, `appliedCount`, `preAppliedCount`, `timeText`, `slots`.
- `GET /api/enrollments`: enrolled courses and total credits.
- `POST /api/enrollments`: apply with `{ "courseId": "CS330-01", "idempotencyKey": "client-generated-uuid" }`.
- `DELETE /api/enrollments/:courseId`: cancel an enrollment.
- `GET /api/pre-cart`: list pre-cart courses.
- `POST /api/pre-cart`: add `{ "courseId": "CS330-01" }`.
- `DELETE /api/pre-cart/:courseId`: remove from pre-cart.
- `POST /api/pre-cart/apply-all`: apply all pre-cart courses sequentially.
- `GET /api/timetable`: timetable cells derived from enrolled courses.

## Admin APIs

Admin routes require an admin token from `POST /api/admin/auth/login`.

- `GET /api/admin/courses`
- `POST /api/admin/courses`
- `PATCH /api/admin/courses/:courseId`
- `DELETE /api/admin/courses/:courseId`
- `GET /api/admin/students`
- `POST /api/admin/students`
- `PATCH /api/admin/students/:studentId`
- `DELETE /api/admin/students/:studentId`
- `GET /api/admin/registration-windows`
- `POST /api/admin/registration-windows`
- `PATCH /api/admin/registration-windows/:id`
- `DELETE /api/admin/registration-windows/:id`

## Frontend Integration Order

1. Replace mock login with `POST /api/auth/login`.
2. Store the token in memory or session storage and send `Authorization` on every `/api/*` call.
3. Replace `mockData.student` with `GET /api/me`.
4. Replace course filtering state with `GET /api/courses` query parameters.
5. Replace local apply/cancel handlers with `POST /api/enrollments` and `DELETE /api/enrollments/:courseId`.
6. Replace pre-apply cart state with `/api/pre-cart`.
7. Replace timetable derivation with `GET /api/timetable` if the frontend wants server authority.
