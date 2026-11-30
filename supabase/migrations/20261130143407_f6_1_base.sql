-- F6.1: cuentas, dispositivos, suscripciones y esquema espejo de sincronización.
-- Todas las tablas de datos llevan cuenta_id y quedan aisladas por RLS.

-- ---------------------------------------------------------------------------
-- Cuentas
-- ---------------------------------------------------------------------------

create table if not exists public.cuentas (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text,
  estado text not null default 'activa'
    check (estado in ('activa', 'suspendida', 'eliminada')),
  creada_en timestamptz not null default now()
);

alter table public.cuentas enable row level security;

drop policy if exists cuentas_select_propia on public.cuentas;
create policy cuentas_select_propia on public.cuentas
  for select using (auth.uid() = id);

drop policy if exists cuentas_update_propia on public.cuentas;
create policy cuentas_update_propia on public.cuentas
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Crea la cuenta pública cuando el administrador crea el usuario en Auth.
create or replace function public.crear_cuenta_desde_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.cuentas (id, email, nombre)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.crear_cuenta_desde_auth();

-- Cuentas que ya existían antes de la migración.
insert into public.cuentas (id, email, nombre)
select
  id,
  email,
  coalesce(raw_user_meta_data->>'nombre', split_part(email, '@', 1))
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Suscripciones
-- ---------------------------------------------------------------------------

create table if not exists public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  plan text not null default 'anual',
  inicio date not null default current_date,
  vence date not null,
  estado text not null default 'vigente'
    check (estado in ('vigente', 'vencida', 'cancelada')),
  creada_en timestamptz not null default now()
);

create index if not exists idx_suscripciones_cuenta
  on public.suscripciones (cuenta_id);

alter table public.suscripciones enable row level security;

drop policy if exists suscripciones_select_propia on public.suscripciones;
create policy suscripciones_select_propia on public.suscripciones
  for select using (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Dispositivos
-- ---------------------------------------------------------------------------

create table if not exists public.dispositivos (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  device_id text not null,
  nombre text,
  activo boolean not null default true,
  ultimo_acceso timestamptz not null default now(),
  creado_en timestamptz not null default now(),
  unique (cuenta_id, device_id)
);

create index if not exists idx_dispositivos_cuenta
  on public.dispositivos (cuenta_id);

-- Un solo dispositivo activo por cuenta.
create unique index if not exists un_dispositivo_activo
  on public.dispositivos (cuenta_id)
  where activo;

alter table public.dispositivos enable row level security;

drop policy if exists dispositivos_select_propio on public.dispositivos;
create policy dispositivos_select_propio on public.dispositivos
  for select using (auth.uid() = cuenta_id);

create or replace function public.registrar_dispositivo(
  p_device_id text,
  p_nombre text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cuenta uuid := auth.uid();
  v_activo public.dispositivos%rowtype;
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  select * into v_activo
  from public.dispositivos
  where cuenta_id = v_cuenta and activo
  limit 1;

  if v_activo.id is null then
    insert into public.dispositivos (cuenta_id, device_id, nombre, activo)
    values (v_cuenta, p_device_id, p_nombre, true)
    on conflict (cuenta_id, device_id) do update
      set activo = true,
          nombre = excluded.nombre,
          ultimo_acceso = now();

    return jsonb_build_object('estado', 'activo');
  end if;

  if v_activo.device_id = p_device_id then
    update public.dispositivos
    set ultimo_acceso = now()
    where id = v_activo.id;

    return jsonb_build_object('estado', 'activo');
  end if;

  return jsonb_build_object(
    'estado', 'otro_dispositivo',
    'device_id', v_activo.device_id,
    'nombre', v_activo.nombre
  );
end;
$$;

create or replace function public.transferir_dispositivo(
  p_device_id text,
  p_nombre text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cuenta uuid := auth.uid();
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  update public.dispositivos
  set activo = false
  where cuenta_id = v_cuenta and activo;

  insert into public.dispositivos (cuenta_id, device_id, nombre, activo)
  values (v_cuenta, p_device_id, p_nombre, true)
  on conflict (cuenta_id, device_id) do update
    set activo = true,
        nombre = excluded.nombre,
        ultimo_acceso = now();

  return jsonb_build_object('estado', 'transferido');
end;
$$;

revoke all on function public.registrar_dispositivo(text, text) from public;
revoke all on function public.transferir_dispositivo(text, text) from public;
grant execute on function public.registrar_dispositivo(text, text) to authenticated;
grant execute on function public.transferir_dispositivo(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------------------

create table if not exists public.categorias (
  id text primary key,
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  nombre text not null,
  orden integer not null default 0,
  es_respaldo boolean not null default false,
  creado_en timestamptz not null default now(),
  sync_actualizado_en timestamptz not null default now()
);

create index if not exists idx_categorias_cuenta
  on public.categorias (cuenta_id);

create unique index if not exists un_categoria_nombre
  on public.categorias (cuenta_id, lower(nombre));

alter table public.categorias enable row level security;

drop policy if exists categorias_select_propia on public.categorias;
create policy categorias_select_propia on public.categorias
  for select using (auth.uid() = cuenta_id);

drop policy if exists categorias_insert_propia on public.categorias;
create policy categorias_insert_propia on public.categorias
  for insert with check (auth.uid() = cuenta_id);

drop policy if exists categorias_update_propia on public.categorias;
create policy categorias_update_propia on public.categorias
  for update using (auth.uid() = cuenta_id)
  with check (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Mensajes
-- ---------------------------------------------------------------------------

create table if not exists public.mensajes (
  id text primary key,
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  device_id text not null,
  creado_en timestamptz not null,
  tipo text not null check (tipo in ('texto', 'audio')),
  texto text not null,
  audio_uri text,
  estado_parseo text not null default 'pendiente'
    check (estado_parseo in ('pendiente', 'interpretado', 'con_error')),
  sync_actualizado_en timestamptz not null default now()
);

create index if not exists idx_mensajes_cuenta_fecha
  on public.mensajes (cuenta_id, creado_en desc);

alter table public.mensajes enable row level security;

drop policy if exists mensajes_select_propios on public.mensajes;
create policy mensajes_select_propios on public.mensajes
  for select using (auth.uid() = cuenta_id);

drop policy if exists mensajes_insert_propios on public.mensajes;
create policy mensajes_insert_propios on public.mensajes
  for insert with check (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Gastos
-- ---------------------------------------------------------------------------

create table if not exists public.gastos (
  id text primary key,
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  mensaje_id text,
  fecha date not null,
  creado_en timestamptz not null,
  actualizado_en timestamptz not null,
  monto_menor bigint,
  moneda text not null default 'COP',
  concepto text not null,
  categoria_id text,
  etiqueta text,
  equipo text,
  cantidad numeric,
  unidad text,
  nota text,
  estado_ciclo text not null default 'propuesto'
    check (estado_ciclo in ('propuesto', 'revisado', 'anulado')),
  estado_sync text not null default 'local'
    check (estado_sync in ('local', 'en_cola', 'sincronizado', 'error')),
  confianza_monto numeric not null default 0,
  confianza_concepto numeric not null default 0,
  confianza_categoria numeric not null default 0,
  version integer not null default 1,
  sync_actualizado_en timestamptz not null default now()
);

create index if not exists idx_gastos_cuenta_fecha
  on public.gastos (cuenta_id, fecha);

create index if not exists idx_gastos_cuenta_actualizado
  on public.gastos (cuenta_id, sync_actualizado_en);

create index if not exists idx_gastos_mensaje
  on public.gastos (mensaje_id);

alter table public.gastos enable row level security;

drop policy if exists gastos_select_propios on public.gastos;
create policy gastos_select_propios on public.gastos
  for select using (auth.uid() = cuenta_id);

drop policy if exists gastos_insert_propios on public.gastos;
create policy gastos_insert_propios on public.gastos
  for insert with check (auth.uid() = cuenta_id);

drop policy if exists gastos_update_propios on public.gastos;
create policy gastos_update_propios on public.gastos
  for update using (auth.uid() = cuenta_id)
  with check (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Historial de gastos
-- ---------------------------------------------------------------------------

create table if not exists public.gastos_historial (
  id text primary key,
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  gasto_id text not null,
  campo text not null,
  valor_anterior text,
  valor_nuevo text,
  motivo text,
  creado_en timestamptz not null,
  sync_actualizado_en timestamptz not null default now()
);

create index if not exists idx_historial_cuenta_gasto
  on public.gastos_historial (cuenta_id, gasto_id);

alter table public.gastos_historial enable row level security;

drop policy if exists historial_select_propio on public.gastos_historial;
create policy historial_select_propio on public.gastos_historial
  for select using (auth.uid() = cuenta_id);

drop policy if exists historial_insert_propio on public.gastos_historial;
create policy historial_insert_propio on public.gastos_historial
  for insert with check (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Marca de sincronización
-- ---------------------------------------------------------------------------

create or replace function public.tocar_sync_actualizado()
returns trigger
language plpgsql
as $$
begin
  new.sync_actualizado_en = now();
  return new;
end;
$$;

drop trigger if exists trg_categorias_sync on public.categorias;
create trigger trg_categorias_sync
before update on public.categorias
for each row execute function public.tocar_sync_actualizado();

drop trigger if exists trg_gastos_sync on public.gastos;
create trigger trg_gastos_sync
before update on public.gastos
for each row execute function public.tocar_sync_actualizado();

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

grant select, update on public.cuentas to authenticated;
grant select on public.suscripciones to authenticated;
grant select on public.dispositivos to authenticated;

grant select, insert, update on public.categorias to authenticated;
grant select, insert on public.mensajes to authenticated;
grant select, insert, update on public.gastos to authenticated;
grant select, insert on public.gastos_historial to authenticated;

revoke all on public.cuentas from anon;
revoke all on public.suscripciones from anon;
revoke all on public.dispositivos from anon;
revoke all on public.categorias from anon;
revoke all on public.mensajes from anon;
revoke all on public.gastos from anon;
revoke all on public.gastos_historial from anon;
