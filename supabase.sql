create table public.estado (
  user_id uuid primary key default auth.uid() references auth.users,
  data jsonb not null, version int not null default 1
);
create table public.copias (
  id bigint generated always as identity primary key,
  user_id uuid not null, data jsonb not null, creada timestamptz not null default now()
);
alter table public.estado enable row level security;
alter table public.copias enable row level security;
create policy propio on public.estado for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy leer on public.copias for select to authenticated using (user_id = auth.uid());
grant select, insert, update on public.estado to authenticated;
grant select on public.copias to authenticated;
-- Antes de un cambio se guarda la versión anterior: como máximo una por hora y durante 90 días.
create or replace function public.copiar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.copias
      where user_id = old.user_id and creada > now() - interval '1 hour') then
    insert into public.copias (user_id, data) values (old.user_id, old.data);
  end if;
  delete from public.copias
    where user_id = old.user_id and creada < now() - interval '90 days';
  return new;
end $$;
create trigger copia before update on public.estado for each row execute function public.copiar();
