-- Let signed-in users reach the MyTicket tables.
-- Newer Supabase projects no longer grant table access to the API roles automatically,
-- so without this every read and save fails with "permission denied".
-- Row level security still limits each user to their own rows. Signed-out visitors (anon) get nothing.
-- Safe to run more than once: Dashboard > SQL Editor > New query > paste > Run.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.credentials to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
