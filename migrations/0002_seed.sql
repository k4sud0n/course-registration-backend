INSERT OR IGNORE INTO students (id, student_id, name, department, grade, max_credits, password_hash)
VALUES ('student-1', '20261234', '김민서', '컴퓨터공학과', 3, 18, 'sha256:ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f');

INSERT OR IGNORE INTO admins (id, username, name, password_hash)
VALUES ('admin-1', 'admin', '수강관리자', 'sha256:240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9');

INSERT OR IGNORE INTO courses (
  id, code, name, section, professor, credits, type, department, grade, classroom,
  capacity, applied_count, pre_applied_count, time_text, slots_json
) VALUES
('CS101-01', 'CS101', '컴퓨터프로그래밍', '01', '이교수', 3, 'MAJOR', 'CS', 1, '공학관 101', 40, 35, 22, '월 1-2', '[{"day":"월","period":1},{"day":"월","period":2}]'),
('CS201-02', 'CS201', '자료구조', '02', '박교수', 3, 'MAJOR', 'CS', 2, '공학관 202', 45, 43, 31, '수 5-6', '[{"day":"수","period":5},{"day":"수","period":6}]'),
('CS301-01', 'CS301', '데이터베이스', '01', '최교수', 3, 'MAJOR', 'CS', 3, '공학관 303', 40, 39, 27, '월 3-4', '[{"day":"월","period":3},{"day":"월","period":4}]'),
('CS330-01', 'CS330', '운영체제', '01', '정교수', 3, 'MAJOR', 'CS', 3, '공학관 305', 35, 22, 19, '화 3-4', '[{"day":"화","period":3},{"day":"화","period":4}]'),
('LIB101-01', 'LIB101', '글쓰기와 토론', '01', '문교수', 2, 'LIBERAL', 'LIB', 1, '교양관 110', 30, 18, 12, '목 1-2', '[{"day":"목","period":1},{"day":"목","period":2}]'),
('LIB210-03', 'LIB210', '현대사회와 윤리', '03', '윤교수', 2, 'LIBERAL', 'LIB', 2, '교양관 203', 50, 41, 35, '금 3-4', '[{"day":"금","period":3},{"day":"금","period":4}]'),
('CS410-01', 'CS410', '클라우드컴퓨팅', '01', '강교수', 3, 'MAJOR', 'CS', 4, '공학관 410', 30, 12, 16, '금 7-8', '[{"day":"금","period":7},{"day":"금","period":8}]'),
('BUS205-01', 'BUS205', '경영학원론', '01', '송교수', 3, 'ELECTIVE', 'BUS', 2, '상경관 205', 60, 55, 40, '화 7-8', '[{"day":"화","period":7},{"day":"화","period":8}]');

INSERT OR IGNORE INTO enrollments (student_id, course_id, created_at)
VALUES
('20261234', 'CS101-01', '2026-08-17T01:00:00.000Z'),
('20261234', 'CS201-02', '2026-08-17T01:00:00.000Z');

INSERT OR IGNORE INTO pre_cart (student_id, course_id, created_at)
VALUES
('20261234', 'CS330-01', '2026-08-16T01:00:00.000Z'),
('20261234', 'LIB210-03', '2026-08-16T01:00:00.000Z');

INSERT OR IGNORE INTO registration_windows (id, audience, starts_at, ends_at, description)
VALUES
('window-3', '3학년', '2026-08-17T00:00:00+09:00', '2026-08-17T23:59:59+09:00', '3학년 전공 및 교양 수강신청'),
('window-all', '전체', '2026-08-20T00:00:00+09:00', '2026-08-20T23:59:59+09:00', '전체 학년 정정 기간');
