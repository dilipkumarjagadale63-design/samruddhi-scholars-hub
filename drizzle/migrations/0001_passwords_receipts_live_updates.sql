ALTER TABLE public.students
  ADD COLUMN parent_mobile text,
  ADD COLUMN password_salt text,
  ADD COLUMN password_hash text,
  ADD COLUMN password_iterations integer,
  ADD COLUMN active boolean NOT NULL DEFAULT true;

ALTER TABLE public.login_attempts ADD COLUMN account text;
CREATE INDEX IF NOT EXISTS login_attempts_account_idx ON public.login_attempts (kind, account, created_at);

CREATE SEQUENCE public.fee_receipt_no_seq START 1001;

CREATE TABLE public.fee_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_no bigint NOT NULL UNIQUE DEFAULT nextval('public.fee_receipt_no_seq'),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  student_class text NOT NULL,
  tappa smallint NOT NULL CHECK (tappa BETWEEN 1 AND 5),
  amount integer NOT NULL CHECK (amount > 0),
  mode text NOT NULL CHECK (mode IN ('Cash', 'UPI')),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  paid_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);
ALTER SEQUENCE public.fee_receipt_no_seq OWNED BY public.fee_receipts.receipt_no;

GRANT ALL ON public.fee_receipts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.fee_receipt_no_seq TO service_role;
ALTER TABLE public.fee_receipts ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX fee_receipts_active_tappa_idx ON public.fee_receipts (student_id, tappa) WHERE cancelled_at IS NULL;
CREATE INDEX fee_receipts_paid_on_idx ON public.fee_receipts (paid_on);
CREATE INDEX IF NOT EXISTS attendance_date_idx ON public.attendance (date);
CREATE INDEX IF NOT EXISTS marks_test_idx ON public.marks (subject, test_name);

INSERT INTO public.fee_receipts (student_id, student_name, student_class, tappa, amount, mode, balance_after, paid_on, created_at)
SELECT p.student_id, s.name, s.class, p.tappa, 4000, 'Cash',
       20000 - 4000 * (row_number() OVER (PARTITION BY p.student_id ORDER BY p.paid_at, p.tappa))::int,
       (p.paid_at AT TIME ZONE 'Asia/Kolkata')::date, p.paid_at
FROM public.fee_payments p JOIN public.students s ON s.id = p.student_id
ORDER BY p.paid_at, p.tappa;

COMMENT ON TABLE public.fee_payments IS 'DEPRECATED: replaced by fee_receipts';

CREATE FUNCTION public.notify_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  BEGIN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'samruddhi-updates', false);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER students_notify AFTER INSERT OR UPDATE OR DELETE ON public.students FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();
CREATE TRIGGER attendance_notify AFTER INSERT OR UPDATE OR DELETE ON public.attendance FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();
CREATE TRIGGER marks_notify AFTER INSERT OR UPDATE OR DELETE ON public.marks FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();
CREATE TRIGGER fee_receipts_notify AFTER INSERT OR UPDATE OR DELETE ON public.fee_receipts FOR EACH STATEMENT EXECUTE FUNCTION public.notify_change();