-- "Create my quiz" form: who leaves the lead (segment), whether they want the founders offer, and where the
-- form was shown (source). Same lists as LEAD_SEGMENTS and LEAD_SOURCES in @hashquiz/core.
-- The existing `grant insert on public.leads` covers the new columns; anon still cannot read the table.

alter table public.leads
  add column segment text
    check (segment in ('tech-trainer', 'non-tech-trainer', 'training-org', 'company', 'teacher')),
  add column founders bool not null default false,
  add column source text check (source in ('solo-end', 'gallery', 'podium'));
