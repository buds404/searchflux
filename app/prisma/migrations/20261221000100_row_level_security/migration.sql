-- Row-level security: each brand, and everything under it, is visible only to
-- the user who owns it. The app runs tenant queries as Supabase's
-- `authenticated` role with the user's id in request.jwt.claims (see
-- src/lib/db.ts), so these policies apply to every read and write.
-- The anon role (the public browser key) gets no access at all.

create or replace function public.owns_brand(b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.brands where id = b and owner_id = (select auth.uid())
  );
$$;

revoke all on function public.owns_brand(uuid) from public;
grant execute on function public.owns_brand(uuid) to authenticated;

revoke all on table public.brands, public.competitors, public.prompts, public.runs,
  public.samples, public.mentions, public.citations, public.fixes from anon;
revoke all on table public._prisma_migrations from anon, authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.brands, public.competitors, public.prompts,
  public.runs, public.samples, public.mentions, public.citations, public.fixes to authenticated;

alter table public.brands enable row level security;
alter table public.competitors enable row level security;
alter table public.prompts enable row level security;
alter table public.runs enable row level security;
alter table public.samples enable row level security;
alter table public.mentions enable row level security;
alter table public.citations enable row level security;
alter table public.fixes enable row level security;
alter table public._prisma_migrations enable row level security;

create policy brands_owner on public.brands
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy competitors_owner on public.competitors
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy prompts_owner on public.prompts
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy runs_owner on public.runs
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy samples_owner on public.samples
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy mentions_owner on public.mentions
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy citations_owner on public.citations
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));
create policy fixes_owner on public.fixes
  for all to authenticated using (public.owns_brand(brand_id)) with check (public.owns_brand(brand_id));

-- Child rows must point at parents of the same brand, so a crafted id can't
-- attach data to another tenant's run, prompt or competitor.

create or replace function public.check_same_brand()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'samples' then
    if not exists (select 1 from public.runs r where r.id = new.run_id and r.brand_id = new.brand_id)
       or not exists (select 1 from public.prompts p where p.id = new.prompt_id and p.brand_id = new.brand_id) then
      raise exception 'sample does not belong to this brand';
    end if;
  elsif tg_table_name in ('mentions', 'citations') then
    if not exists (select 1 from public.samples s where s.id = new.sample_id and s.brand_id = new.brand_id) then
      raise exception '% row does not belong to this brand', tg_table_name;
    end if;
    -- Nested: plpgsql may evaluate both sides of an AND, and citations has no competitor_id.
    if tg_table_name = 'mentions' then
      if new.competitor_id is not null
         and not exists (select 1 from public.competitors c where c.id = new.competitor_id and c.brand_id = new.brand_id) then
        raise exception 'competitor does not belong to this brand';
      end if;
    end if;
  elsif tg_table_name = 'fixes' then
    if not exists (select 1 from public.runs r where r.id = new.run_id and r.brand_id = new.brand_id) then
      raise exception 'fix does not belong to this brand';
    end if;
  end if;
  return new;
end;
$$;

create trigger samples_same_brand before insert or update on public.samples
  for each row execute function public.check_same_brand();
create trigger mentions_same_brand before insert or update on public.mentions
  for each row execute function public.check_same_brand();
create trigger citations_same_brand before insert or update on public.citations
  for each row execute function public.check_same_brand();
create trigger fixes_same_brand before insert or update on public.fixes
  for each row execute function public.check_same_brand();
