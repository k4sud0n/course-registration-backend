# Course Registration Backend

Cloudflare Workers 기반 수강신청 백엔드 서버입니다.

## Project Structure

```text
.
├── src/
│   ├── app.ts                         # Hono API routes and middleware
│   ├── index.ts                       # Worker entrypoint
│   ├── openapi.ts                     # Runtime OpenAPI document source
│   ├── types.ts                       # Shared domain and Env types
│   ├── data/
│   │   └── seed.ts                    # Demo student, admin, course seed data
│   ├── durable-objects/
│   │   └── course-seat.ts             # CourseSeat Durable Object for seat coordination
│   ├── schema/
│   │   └── api.ts                     # Zod request schemas
│   └── services/
│       ├── auth.ts                    # Password hashing and JWT helpers
│       ├── course-rules.ts            # Credit limit and timetable conflict rules
│       ├── course-seat-coordinator.ts # Durable Object and test coordinators
│       ├── enrollment-service.ts      # Enrollment and cancellation workflow
│       ├── in-memory-repository.ts    # Test repository
│       └── repository.ts              # D1 repository
├── migrations/
│   ├── 0001_initial.sql               # D1 schema
│   └── 0002_seed.sql                  # Demo data
├── tests/
│   ├── app.test.ts                    # API contract tests
│   ├── concurrency.test.ts            # Concurrent seat contention test
│   ├── courseRules.test.ts            # Registration rule tests
│   └── openapi.test.ts                # OpenAPI contract test
├── docs/
│   ├── api.md                         # API usage notes
│   └── frontend-integration.md        # Frontend integration mapping
├── openapi.yaml                       # OpenAPI document
├── wrangler.jsonc                     # Cloudflare Worker, D1, DO, Queue config
└── package.json                       # Scripts and dependencies
```
