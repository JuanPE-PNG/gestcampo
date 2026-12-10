-- F6.2: el hash del backup debe depender solo de los datos.
--
-- La foto incluye `generado_en` para trazabilidad, pero ese instante cambia en
-- cada llamada y hacía que el hash nunca coincidiera. Se excluye del hash.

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

  if extract(dow from current_date) = 0 then
    v_niveles := v_niveles || 'semanal';
  end if;

  if extract(day from current_date) = 1 then
    v_niveles := v_niveles || 'mensual';
  end if;

  v_datos := public.snapshot_cuenta(v_cuenta);
  v_hash := encode(digest((v_datos - 'generado_en')::text, 'sha256'), 'hex');
  v_bytes := octet_length(v_datos::text);

  foreach v_nivel in array v_niveles loop
    select b.id, b.hash, (b.creado_en::date = current_date)
      into v_ultimo_id, v_ultimo_hash, v_mismo_dia
    from public.backups b
    where b.cuenta_id = v_cuenta and b.nivel = v_nivel
    order by b.creado_en desc, b.id desc
    limit 1;

    if v_ultimo_hash is not null and v_ultimo_hash = v_hash then
      v_omitidos := v_omitidos || v_nivel;
      continue;
    end if;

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
  v_hash := encode(digest((v_datos - 'generado_en')::text, 'sha256'), 'hex');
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
