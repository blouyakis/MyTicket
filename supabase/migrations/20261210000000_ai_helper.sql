-- Daily limit for the AI helpers (Fill in from photo, Just back from a trip?).
-- Each signed-in user gets a set number of uses a day, so nobody can run up the Claude bill.
-- The ai-helper Edge Function calls use_ai_helper() before every request to Claude.
-- Safe to run more than once: Dashboard > SQL Editor > New query > paste > Run.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  uses integer not null default 0 check (uses >= 0),
  primary key (user_id, day)
);

-- Row level security: users can see their own counts and nothing else. Nobody can change them directly;
-- only use_ai_helper() below adds to them.
alter table public.ai_usage enable row level security;
drop policy if exists "Users read their own AI use" on public.ai_usage;
create policy "Users read their own AI use" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ai_usage to authenticated;

-- Counts one use for the signed-in user today (UTC) and returns how many are left,
-- or -1 when today's limit is already used up (nothing is counted then).
create or replace function public.use_ai_helper(daily_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  n integer;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  insert into public.ai_usage as u (user_id, day, uses)
  values (uid, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set uses = u.uses + 1 where u.uses < daily_limit
  returning u.uses into n;
  if n is null or n > daily_limit then
    return -1;
  end if;
  return daily_limit - n;
end;
$$;

revoke all on function public.use_ai_helper(integer) from public, anon;
grant execute on function public.use_ai_helper(integer) to authenticated;
