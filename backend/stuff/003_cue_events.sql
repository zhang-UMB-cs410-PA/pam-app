create table if not exists public.cue_events (
  id bigint generated always as identity
    primary key,

  user_id uuid not null,
  memory_id bigint
    references public.memories(id)
    on delete set null,

  question text not null,
  max_level_reached int not null
    check (max_level_reached between 1 and 4),
  resolved_by text not null
    check (resolved_by in ('user_recalled', 'answer_given', 'abandoned')),

  created_at timestamptz not null
    default now()
);

create index if not exists cue_events_user_idx
on public.cue_events(user_id, created_at);

alter table public.cue_events
enable row level security;
