-- Registro privado por docente. La aplicación usa la sesión de Supabase Auth.
create table public.cuadernos (
  docente uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  contenido jsonb not null check (
    jsonb_typeof(contenido) = 'object'
    and contenido ? 'groups'
    and jsonb_typeof(contenido->'groups') = 'array'
    and jsonb_array_length(contenido->'groups') > 0
  )
);
alter table public.cuadernos enable row level security;
revoke all on public.cuadernos from public, anon, authenticated;
grant select, insert on public.cuadernos to authenticated;
grant update (contenido, revision) on public.cuadernos to authenticated;
create policy leer_cuaderno on public.cuadernos for select to authenticated
  using (docente = (select auth.uid()));
create policy crear_cuaderno on public.cuadernos for insert to authenticated
  with check (docente = (select auth.uid()));
create policy guardar_cuaderno on public.cuadernos for update to authenticated
  using (docente = (select auth.uid())) with check (docente = (select auth.uid()));
