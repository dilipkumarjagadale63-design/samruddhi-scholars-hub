CREATE SEQUENCE public.student_serial_seq;
ALTER TABLE public.students ADD COLUMN serial_no integer;
UPDATE public.students s SET serial_no = x.n FROM (SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM public.students) x WHERE x.id = s.id;
SELECT setval('public.student_serial_seq', GREATEST((SELECT COALESCE(MAX(serial_no), 0) FROM public.students), 1), (SELECT COUNT(*) > 0 FROM public.students));
ALTER TABLE public.students ALTER COLUMN serial_no SET DEFAULT nextval('public.student_serial_seq');
ALTER TABLE public.students ALTER COLUMN serial_no SET NOT NULL;
ALTER TABLE public.students ADD CONSTRAINT students_serial_no_key UNIQUE (serial_no);
ALTER SEQUENCE public.student_serial_seq OWNED BY public.students.serial_no;
GRANT USAGE, SELECT ON SEQUENCE public.student_serial_seq TO service_role;

CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  path text,
  url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER videos_notify AFTER INSERT OR UPDATE OR DELETE ON public.videos
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();

CREATE TABLE public.password_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  code text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_otps_student_idx ON public.password_otps (student_id, created_at DESC);
GRANT ALL ON public.password_otps TO service_role;
ALTER TABLE public.password_otps ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER password_otps_notify AFTER INSERT OR UPDATE OR DELETE ON public.password_otps
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();