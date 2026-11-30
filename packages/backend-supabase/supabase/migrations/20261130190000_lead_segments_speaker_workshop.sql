-- Three more lead segments: conference or meetup speaker, workshop host, and "other".
-- Same list as LEAD_SEGMENTS in @hashquiz/core.

alter table public.leads drop constraint if exists leads_segment_check;
alter table public.leads
  add constraint leads_segment_check
    check (segment in ('tech-trainer', 'non-tech-trainer', 'training-org', 'company', 'teacher', 'speaker',
      'workshop-host', 'other'));
