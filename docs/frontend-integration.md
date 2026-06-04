# Frontend Integration Notes

The frontend repository currently keeps the course-registration state in React and mock data. This backend preserves the same visible course fields so the UI can migrate incrementally.

## Required Environment

Set the frontend API base URL to the Worker origin:

```bash
VITE_API_BASE_URL=http://localhost:8787
```

## Mapping

- `mockData.student` -> `GET /api/me`
- `mockData.courses` -> `GET /api/courses`
- `mockData.enrolledCourseIds` -> `GET /api/enrollments`
- `mockData.preAppliedCourseIds` -> `GET /api/pre-cart`
- `handleApply(courseId)` -> `POST /api/enrollments`
- `handleCancel(courseId)` -> `DELETE /api/enrollments/:courseId`
- `handlePreApply(courseId)` -> `POST /api/pre-cart`
- `handlePreApplyCancel(courseId)` -> `DELETE /api/pre-cart/:courseId`
- `handleApplyAllPreApplied()` -> `POST /api/pre-cart/apply-all`

Generate a new `idempotencyKey` for each apply button click. Reusing the same key is safe for retries, but a different course application should use a different key.
