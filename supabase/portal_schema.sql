-- Esquema SQL + Row Level Security (RLS) para el portal de 2 niveles de Zykon LLC.
-- Niveles:
--   1. publico (anon): puede leer proyectos publicados en web_proyectos.
--   2. cliente (authenticated, rol='cliente'): puede enviar mensajes y ver solo sus propios mensajes.
--   3. admin   (authenticated, rol='admin'):   puede publicar/editar proyectos y ver/gestionar todos los mensajes.
--
-- Ejecuta este archivo en Supabase -> SQL Editor.

-- 1. Perfiles de usuarios de la web (nunca permite auto-asignarse 'admin')
create table if not exists public.web_perfiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rol text not null default 'cliente' check (rol in ('cliente', 'admin')),
  nombre text not null default '',
  empresa text not null default '',
  creado timestamptz not null default now()
);

alter table public.web_perfiles enable row level security;

create or replace function public.es_web_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.web_perfiles
    where user_id = auth.uid() and rol = 'admin'
  );
$$;

drop policy if exists "perfil_select_propio_o_admin" on public.web_perfiles;
create policy "perfil_select_propio_o_admin"
  on public.web_perfiles for select
  using (auth.uid() = user_id or public.es_web_admin());

drop policy if exists "perfil_insert_solo_cliente" on public.web_perfiles;
create policy "perfil_insert_solo_cliente"
  on public.web_perfiles for insert
  with check (auth.uid() = user_id and rol = 'cliente');

drop policy if exists "perfil_update_propio_sin_cambiar_rol" on public.web_perfiles;
create policy "perfil_update_propio_sin_cambiar_rol"
  on public.web_perfiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and rol = (select p.rol from public.web_perfiles p where p.user_id = auth.uid()));

-- Trigger automático: cada nuevo registro en Auth recibe perfil 'cliente'
create or replace function public.crear_web_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.web_perfiles (user_id, rol, nombre)
  values (new.id, 'cliente', coalesce(new.raw_user_meta_data->>'nombre', ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_web_perfil on auth.users;
create trigger on_auth_user_created_web_perfil
  after insert on auth.users
  for each row execute function public.crear_web_perfil_nuevo_usuario();

-- 2. Ampliación de web_proyectos (proyectos propios, trabajos y habilidades mecatrónicas)
create table if not exists public.web_proyectos (
  id bigint generated always as identity primary key,
  slug text unique not null,
  orden integer not null default 40,
  publicado boolean not null default true,
  tipo text not null default 'propio' check (tipo in ('propio', 'trabajo')),
  especialidad text not null default 'mecatronica',
  estado text not null default 'en_desarrollo',
  widget text,
  contexto_es text default '',
  contexto_en text default '',
  etiqueta_es text default '',
  etiqueta_en text default '',
  titulo_es text not null,
  titulo_en text default '',
  resumen_es text not null,
  resumen_en text default '',
  ficha_ampliada_es text default '',
  ficha_ampliada_en text default '',
  habilidades text[] not null default '{}',
  puntos_es text[] not null default '{}',
  puntos_en text[] not null default '{}',
  cifras jsonb not null default '[]'::jsonb,
  enlaces jsonb not null default '[]'::jsonb,
  imagen_url text
);

alter table public.web_proyectos add column if not exists tipo text not null default 'propio';
alter table public.web_proyectos add column if not exists especialidad text not null default 'mecatronica';
alter table public.web_proyectos add column if not exists contexto_es text default '';
alter table public.web_proyectos add column if not exists contexto_en text default '';
alter table public.web_proyectos add column if not exists ficha_ampliada_es text default '';
alter table public.web_proyectos add column if not exists ficha_ampliada_en text default '';
alter table public.web_proyectos add column if not exists habilidades text[] not null default '{}';

alter table public.web_proyectos enable row level security;

drop policy if exists "proyectos_lectura_publica" on public.web_proyectos;
create policy "proyectos_lectura_publica"
  on public.web_proyectos for select
  using (publicado = true or public.es_web_admin());

drop policy if exists "proyectos_escritura_admin" on public.web_proyectos;
create policy "proyectos_escritura_admin"
  on public.web_proyectos for all
  using (public.es_web_admin())
  with check (public.es_web_admin());

-- 3. Mensajes de clientes
create table if not exists public.web_mensajes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null,
  correo text not null,
  empresa text not null default '',
  tipo_proyecto text not null default '',
  proyecto_slug text not null default '',
  mensaje text not null,
  estado text not null default 'nuevo' check (estado in ('nuevo', 'leido', 'respondido')),
  creado timestamptz not null default now()
);

alter table public.web_mensajes enable row level security;

drop policy if exists "mensajes_insert_autenticado" on public.web_mensajes;
create policy "mensajes_insert_autenticado"
  on public.web_mensajes for insert
  with check (auth.uid() = user_id);

drop policy if exists "mensajes_select_propio_o_admin" on public.web_mensajes;
create policy "mensajes_select_propio_o_admin"
  on public.web_mensajes for select
  using (auth.uid() = user_id or public.es_web_admin());

drop policy if exists "mensajes_update_admin" on public.web_mensajes;
create policy "mensajes_update_admin"
  on public.web_mensajes for update
  using (public.es_web_admin())
  with check (public.es_web_admin());

-- Para promover tu cuenta a administrador después de crearla en Auth:
-- update public.web_perfiles set rol = 'admin' where user_id = '<TU_USER_UUID>';
