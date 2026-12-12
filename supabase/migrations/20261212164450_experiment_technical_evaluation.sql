alter table public.experiments
  add column if not exists technical_evaluation jsonb
  check (technical_evaluation is null or jsonb_typeof(technical_evaluation) = 'object');
