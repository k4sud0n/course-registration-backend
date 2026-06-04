export const OPENAPI_YAML = `openapi: 3.1.0
info:
  title: Course Registration Backend API
  version: 0.1.0
servers:
  - url: http://localhost:8787
paths:
  /api/auth/login:
    post:
      summary: Student login
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [studentId, password]
              properties:
                studentId: { type: string, example: "20261234" }
                password: { type: string, example: "password123" }
      responses:
        "200": { description: JWT token and student profile }
  /api/admin/auth/login:
    post:
      summary: Admin login
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [username, password]
              properties:
                username: { type: string, example: admin }
                password: { type: string, example: admin123 }
      responses:
        "200": { description: JWT token and admin profile }
  /api/me:
    get:
      security: [{ bearerAuth: [] }]
      summary: Current student profile
      responses:
        "200": { description: Current student }
  /api/registration-info:
    get:
      security: [{ bearerAuth: [] }]
      summary: Registration metadata and windows
      responses:
        "200": { description: Registration info }
  /api/courses:
    get:
      security: [{ bearerAuth: [] }]
      summary: List courses with frontend-compatible fields
      parameters:
        - { in: query, name: type, schema: { type: string, enum: [MAJOR, LIBERAL, ELECTIVE] } }
        - { in: query, name: department, schema: { type: string } }
        - { in: query, name: grade, schema: { type: integer } }
        - { in: query, name: keyword, schema: { type: string } }
        - { in: query, name: availableOnly, schema: { type: boolean } }
        - { in: query, name: excludeConflict, schema: { type: boolean } }
        - { in: query, name: sort, schema: { type: string, enum: [name, credits, capacity, appliedCount] } }
      responses:
        "200": { description: Course list }
  /api/enrollments:
    get:
      security: [{ bearerAuth: [] }]
      summary: Current student enrollments
      responses:
        "200": { description: Enrolled courses and total credits }
    post:
      security: [{ bearerAuth: [] }]
      summary: Apply for a course
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [courseId, idempotencyKey]
              properties:
                courseId: { type: string, example: CS330-01 }
                idempotencyKey: { type: string, example: frontend-click-uuid }
      responses:
        "201": { description: Enrollment created }
        "409": { description: Already enrolled }
        "422": { description: Full, conflict, or credit limit }
  /api/enrollments/{courseId}:
    delete:
      security: [{ bearerAuth: [] }]
      summary: Cancel a course enrollment
      parameters:
        - { in: path, name: courseId, required: true, schema: { type: string } }
      responses:
        "200": { description: Enrollment cancelled }
  /api/pre-cart:
    get:
      security: [{ bearerAuth: [] }]
      summary: List pre-cart courses
      responses:
        "200": { description: Pre-cart courses }
    post:
      security: [{ bearerAuth: [] }]
      summary: Add a course to pre-cart
      responses:
        "201": { description: Added }
  /api/pre-cart/{courseId}:
    delete:
      security: [{ bearerAuth: [] }]
      summary: Remove a course from pre-cart
      parameters:
        - { in: path, name: courseId, required: true, schema: { type: string } }
      responses:
        "200": { description: Removed }
  /api/pre-cart/apply-all:
    post:
      security: [{ bearerAuth: [] }]
      summary: Apply all courses in pre-cart
      responses:
        "200": { description: Per-course results }
  /api/timetable:
    get:
      security: [{ bearerAuth: [] }]
      summary: Timetable from current enrollments
      responses:
        "200": { description: Timetable slots }
  /api/admin/courses:
    get:
      security: [{ bearerAuth: [] }]
      summary: Admin list courses
      responses:
        "200": { description: Course list }
    post:
      security: [{ bearerAuth: [] }]
      summary: Admin create course
      responses:
        "201": { description: Created course }
  /api/admin/courses/{courseId}:
    patch:
      security: [{ bearerAuth: [] }]
      summary: Admin patch course
      parameters:
        - { in: path, name: courseId, required: true, schema: { type: string } }
      responses:
        "200": { description: Updated course }
    delete:
      security: [{ bearerAuth: [] }]
      summary: Admin delete course
      parameters:
        - { in: path, name: courseId, required: true, schema: { type: string } }
      responses:
        "200": { description: Deleted }
  /api/admin/students:
    get:
      security: [{ bearerAuth: [] }]
      summary: Admin list students
      responses:
        "200": { description: Student list }
    post:
      security: [{ bearerAuth: [] }]
      summary: Admin create student
      responses:
        "201": { description: Created student }
  /api/admin/students/{studentId}:
    patch:
      security: [{ bearerAuth: [] }]
      summary: Admin patch student
      parameters:
        - { in: path, name: studentId, required: true, schema: { type: string } }
      responses:
        "200": { description: Updated student }
    delete:
      security: [{ bearerAuth: [] }]
      summary: Admin delete student
      parameters:
        - { in: path, name: studentId, required: true, schema: { type: string } }
      responses:
        "200": { description: Deleted }
  /api/admin/registration-windows:
    get:
      security: [{ bearerAuth: [] }]
      summary: Admin list registration windows
      responses:
        "200": { description: Registration windows }
    post:
      security: [{ bearerAuth: [] }]
      summary: Admin create registration window
      responses:
        "201": { description: Created window }
  /api/admin/registration-windows/{id}:
    patch:
      security: [{ bearerAuth: [] }]
      summary: Admin patch registration window
      parameters:
        - { in: path, name: id, required: true, schema: { type: string } }
      responses:
        "200": { description: Updated window }
    delete:
      security: [{ bearerAuth: [] }]
      summary: Admin delete registration window
      parameters:
        - { in: path, name: id, required: true, schema: { type: string } }
      responses:
        "200": { description: Deleted }
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
`;
