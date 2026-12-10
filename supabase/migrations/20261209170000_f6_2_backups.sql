-- F6.2: backups escalonados por cuenta.
--
-- Los genera el servidor, no el teléfono: cada copia es una foto JSON de todo
-- el estado sincronizado de la cuenta. Postgres comprime el jsonb (TOAST) y la
-- base está cifrada en reposo, igual que el resto de los datos.
--
-- Retención: 7 diarios + 4 semanales + 12 mensuales + 3 manuales.
-- Solo se crea una copia del nivel si el hash de los datos cambió.

create table if not exists public.backups (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  nivel text not null check (nivel in ('diario', 'semanal', 'mensual', 'manual')),
  creado_en timestamptz not null default now(),
  hash text not null,
  bytes integer not null,
  datos jsonb not null,
  estado text not null default 'listo' check (estado in ('listo', 'error'))
);

create index if not exists idx_backups_cuenta_nivel
  on public.backups (cuenta_id, nivel, creado_en desc);

alter table public.backups enable row level security;

drop policy if exists backups_select_propios on public.backups;
create policy backups_select_propios on public.backups
  for select using (auth.uid() = cuenta_id);

-- ---------------------------------------------------------------------------
-- Foto del estado de una cuenta
-- ---------------------------------------------------------------------------

create or replace function public.snapshot_cuenta(p_cuenta uuid)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'version', 1,
    'cuenta_id', p_cuenta,
    'generado_en', now(),
    'categorias', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.id)
      from public.categorias c
      where c.cuenta_id = p_cuenta
    ), '[]'::jsonb),
    'mensajes', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.id)
      from public.mensajes m
      where m.cuenta_id = p_cuenta
    ), '[]'::jsonb),
    'gastos', coalesce((
      select jsonb_agg(to_jsonb(g) order by g.id)
      from public.gastos g
      where g.cuenta_id = p_cuenta
    ), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(to_jsonb(h) order by h.id)
      from public.gastos_historial h
      where h.cuenta_id = p_cuenta
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.snapshot_cuenta(uuid) from public;

-- ---------------------------------------------------------------------------
-- Creación automática (diaria, semanal los domingos y mensual el día 1)
-- ---------------------------------------------------------------------------

create or replace function public.crear_backup()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cuenta uuid := auth.uid();
  v_datos jsonb;
  v_hash text;
  v_bytes integer;
  v_niveles text[] := array['diario'];
  v_nivel text;
  v_ultimo_id uuid;
  v_ultimo_hash text;
  v_mismo_dia boolean;
  v_cupo integer;
  v_creados text[] := array[]::text[];
  v_actualizados text[] := array[]::text[];
  v_omitidos text[] := array[]::text[];
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  -- Los domingos además se guarda la semanal; el día 1, la mensual.
  if extract(dow from current_date) = 0 then
    v_niveles := v_niveles || 'semanal';
  end if;

  if extract(day from current_date) = 1 then
    v_niveles := v_niveles || 'mensual';
  end if;

  v_datos := public.snapshot_cuenta(v_cuenta);
  v_hash := encode(digest(v_datos::text, 'sha256'), 'hex');
  v_bytes := octet_length(v_datos::text);

  foreach v_nivel in array v_niveles loop
    select b.id, b.hash, (b.creado_en::date = current_date)
      into v_ultimo_id, v_ultimo_hash, v_mismo_dia
    from public.backups b
    where b.cuenta_id = v_cuenta and b.nivel = v_nivel
    order by b.creado_en desc, b.id desc
    limit 1;

    -- Nada cambió desde la última copia de este nivel.
    if v_ultimo_hash is not null and v_ultimo_hash = v_hash then
      v_omitidos := v_omitidos || v_nivel;
      continue;
    end if;

    -- Ya hay una copia de hoy: se actualiza para no tener dos del mismo día.
    if v_mismo_dia then
      update public.backups
      set datos = v_datos,
          hash = v_hash,
          bytes = v_bytes,
          creado_en = now()
      where id = v_ultimo_id;

      v_actualizados := v_actualizados || v_nivel;
      continue;
    end if;

    insert into public.backups (cuenta_id, nivel, hash, bytes, datos)
    values (v_cuenta, v_nivel, v_hash, v_bytes, v_datos);

    v_creados := v_creados || v_nivel;

    v_cupo := case v_nivel
      when 'diario' then 7
      when 'semanal' then 4
      when 'mensual' then 12
      else 3
    end;

    -- Rotación: se elimina la más vieja del nivel que se pasó del cupo.
    delete from public.backups b
    where b.cuenta_id = v_cuenta
      and b.nivel = v_nivel
      and b.id not in (
        select b2.id
        from public.backups b2
        where b2.cuenta_id = v_cuenta and b2.nivel = v_nivel
        order by b2.creado_en desc, b2.id desc
        limit v_cupo
      );
  end loop;

  return jsonb_build_object(
    'creados', to_jsonb(v_creados),
    'actualizados', to_jsonb(v_actualizados),
    'omitidos', to_jsonb(v_omitidos),
    'hash', v_hash,
    'bytes', v_bytes,
    'sin_cambios',
      coalesce(array_length(v_creados, 1), 0) = 0
      and coalesce(array_length(v_actualizados, 1), 0) = 0
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Copia manual (a pedido o antes de restaurar)
-- ---------------------------------------------------------------------------

create or replace function public.crear_backup_manual()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cuenta uuid := auth.uid();
  v_datos jsonb;
  v_hash text;
  v_bytes integer;
  v_id uuid;
  v_creado timestamptz;
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  v_datos := public.snapshot_cuenta(v_cuenta);
  v_hash := encode(digest(v_datos::text, 'sha256'), 'hex');
  v_bytes := octet_length(v_datos::text);

  insert into public.backups (cuenta_id, nivel, hash, bytes, datos)
  values (v_cuenta, 'manual', v_hash, v_bytes, v_datos)
  returning id, creado_en into v_id, v_creado;

  delete from public.backups b
  where b.cuenta_id = v_cuenta
    and b.nivel = 'manual'
    and b.id not in (
      select b2.id
      from public.backups b2
      where b2.cuenta_id = v_cuenta and b2.nivel = 'manual'
      order by b2.creado_en desc, b2.id desc
      limit 3
    );

  return jsonb_build_object(
    'id', v_id,
    'creado_en', v_creado,
    'bytes', v_bytes,
    'hash', v_hash
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

revoke all on public.backups from anon;
grant select on public.backups to authenticated;

revoke all on function public.crear_backup() from public;
revoke all on function public.crear_backup_manual() from public;
grant execute on function public.crear_backup() to authenticated;
grant execute on function public.crear_backup_manual() to authenticated;
