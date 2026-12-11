ALTER TABLE public.marks ADD COLUMN IF NOT EXISTS out_of smallint NOT NULL DEFAULT 20;
ALTER TABLE public.marks DROP CONSTRAINT IF EXISTS marks_marks_check;
ALTER TABLE public.marks ADD CONSTRAINT marks_out_of_check CHECK (out_of BETWEEN 1 AND 100);
ALTER TABLE public.marks ADD CONSTRAINT marks_range_check CHECK (marks >= 0 AND marks <= out_of);