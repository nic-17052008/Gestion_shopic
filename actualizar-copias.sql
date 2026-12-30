-- Para un proyecto que ya está creado: ejecútalo una vez en el SQL Editor.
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
