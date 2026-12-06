
CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  mobile text NOT NULL UNIQUE,
  class text NOT NULL DEFAULT '10th',
  photo text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.students TO service_role;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.fee_payments (
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  tappa smallint NOT NULL CHECK (tappa BETWEEN 1 AND 5),
  paid_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, tappa)
);
GRANT ALL ON public.fee_payments TO service_role;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.attendance (
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  date date NOT NULL,
  present boolean NOT NULL,
  PRIMARY KEY (student_id, date)
);
CREATE INDEX attendance_date_idx ON public.attendance(date);
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (subject IN ('Maths','Science','English')),
  test_name text NOT NULL,
  marks smallint NOT NULL CHECK (marks BETWEEN 0 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject, test_name)
);
GRANT ALL ON public.marks TO service_role;
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.app_sessions (
  token_hash text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('admin','student')),
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.app_sessions TO service_role;
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_credentials (
  admin_id text PRIMARY KEY,
  salt text NOT NULL,
  password_hash text NOT NULL,
  iterations integer NOT NULL
);
GRANT ALL ON public.admin_credentials TO service_role;
ALTER TABLE public.admin_credentials ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip text NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempts_ip_idx ON public.login_attempts(ip, kind, created_at);
GRANT ALL ON public.login_attempts TO service_role;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

CREATE VIEW public.attendance_stats WITH (security_invoker = on) AS
SELECT student_id,
       count(*) FILTER (WHERE present)::int AS present_days,
       count(*) FILTER (WHERE NOT present)::int AS absent_days
FROM public.attendance GROUP BY student_id;
REVOKE ALL ON public.attendance_stats FROM anon, authenticated;
GRANT SELECT ON public.attendance_stats TO service_role;

INSERT INTO public.admin_credentials (admin_id, salt, password_hash, iterations) VALUES
('waykule', '4e6dcc826c766dea3b609b485ce4cbdb', 'e1872a512fd7bed4b2c315319aa2dde5fef7f7441739ddc4421d00e78e38c2e1', 100000);

INSERT INTO public.students (id, name, mobile, photo, created_at) VALUES
('11111111-1111-4111-8111-111111111111', 'Rohan', '9876543210', '/avatars/rohan.jpg', '2026-04-01T04:00:00Z'),
('22222222-2222-4222-8222-222222222222', 'Priya', '9876543211', '/avatars/priya.jpg', '2026-04-01T04:01:00Z'),
('33333333-3333-4333-8333-333333333333', 'Om',    '9876543212', '/avatars/om.jpg',    '2026-04-01T04:02:00Z');

INSERT INTO public.fee_payments (student_id, tappa) VALUES
('11111111-1111-4111-8111-111111111111', 1),
('11111111-1111-4111-8111-111111111111', 2),
('11111111-1111-4111-8111-111111111111', 3),
('11111111-1111-4111-8111-111111111111', 4),
('22222222-2222-4222-8222-222222222222', 1),
('22222222-2222-4222-8222-222222222222', 2),
('22222222-2222-4222-8222-222222222222', 3),
('33333333-3333-4333-8333-333333333333', 1),
('33333333-3333-4333-8333-333333333333', 2);

INSERT INTO public.marks (student_id, subject, test_name, marks) VALUES
('11111111-1111-4111-8111-111111111111', 'Maths',   'Unit Test 1', 18),
('11111111-1111-4111-8111-111111111111', 'Science', 'Unit Test 1', 15),
('11111111-1111-4111-8111-111111111111', 'English', 'Unit Test 1', 17),
('22222222-2222-4222-8222-222222222222', 'Maths',   'Unit Test 1', 19),
('22222222-2222-4222-8222-222222222222', 'Science', 'Unit Test 1', 18),
('22222222-2222-4222-8222-222222222222', 'English', 'Unit Test 1', 19),
('33333333-3333-4333-8333-333333333333', 'Maths',   'Unit Test 1', 14),
('33333333-3333-4333-8333-333333333333', 'Science', 'Unit Test 1', 12),
('33333333-3333-4333-8333-333333333333', 'English', 'Unit Test 1', 15);

-- 100 class days (Sundays skipped) ending 5 Dec 2026: Rohan 88%, Priya 95%, Om 80%
WITH days AS (
  SELECT d::date AS date, row_number() OVER (ORDER BY d DESC) AS rn
  FROM generate_series('2026-07-01'::date, '2026-12-05'::date, interval '1 day') d
  WHERE extract(dow FROM d) <> 0
  ORDER BY d DESC LIMIT 100
)
INSERT INTO public.attendance (student_id, date, present)
SELECT '11111111-1111-4111-8111-111111111111'::uuid, date, NOT (rn % 8 = 3 AND rn < 99) FROM days
UNION ALL
SELECT '22222222-2222-4222-8222-222222222222'::uuid, date, NOT (rn % 20 = 7) FROM days
UNION ALL
SELECT '33333333-3333-4333-8333-333333333333'::uuid, date, NOT (rn % 5 = 2) FROM days;
