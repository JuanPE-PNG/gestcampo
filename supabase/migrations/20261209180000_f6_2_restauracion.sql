-- F6.2: restauración de una copia y auditoría.
--
-- La restauración la aplica el servidor en una sola transacción:
--   1. guarda una copia manual del estado actual,
--   2. reemplaza categorías, mensajes, gastos e historial por la foto elegida,
--   3. deja el registro en auditoría.
-- Después el teléfono vacía su base local y vuelve a bajar todo con el sync.

create table if not exists public.auditoria (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas(id) on delete cascade,
  accion text not null,
  detalle jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);

create index if not exists idx_auditoria_cuenta
  on public.auditoria (cuenta_id, creado_en desc);

alter table public.auditoria enable row level security;

drop policy if exists auditoria_select_propia on public.auditoria;
create policy auditoria_select_propia on public.auditoria
  for select using (auth.uid() = cuenta_id);

create or replace function public.restaurar_backup(p_backup_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cuenta uuid := auth.uid();
  v_backup public.backups%rowtype;
  v_previo jsonb;
  v_categorias integer := 0;
  v_mensajes integer := 0;
  v_gastos integer := 0;
  v_historial integer := 0;
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  select *
  into v_backup
  from public.backups
  where id = p_backup_id and cuenta_id = v_cuenta;

  if v_backup.id is null then
    raise exception 'La copia no existe';
  end if;

  if coalesce((v_backup.datos->>'version')::integer, 0) <> 1 then
    raise exception 'Versión de copia no soportada';
  end if;

  -- Copia de seguridad del estado actual, antes de tocar nada.
  v_previo := public.crear_backup_manual();

  delete from public.gastos_historial where cuenta_id = v_cuenta;
  delete from public.gastos where cuenta_id = v_cuenta;
  delete from public.mensajes where cuenta_id = v_cuenta;
  delete from public.categorias where cuenta_id = v_cuenta;

  insert into public.categorias (
    id, cuenta_id, nombre, orden, es_respaldo, creado_en, sync_actualizado_en
  )
  select
    x.id, v_cuenta, x.nombre, x.orden, x.es_respaldo, x.creado_en,
    x.sync_actualizado_en
  from jsonb_to_recordset(
    coalesce(v_backup.datos->'categorias', '[]'::jsonb)
  ) as x(
    id text,
    nombre text,
    orden integer,
    es_respaldo boolean,
    creado_en timestamptz,
    sync_actualizado_en timestamptz
  );
  get diagnostics v_categorias = row_count;

  insert into public.mensajes (
    id, cuenta_id, device_id, creado_en, tipo, texto, audio_uri,
    estado_parseo, sync_actualizado_en
  )
  select
    x.id, v_cuenta, x.device_id, x.creado_en, x.tipo, x.texto, x.audio_uri,
    x.estado_parseo, x.sync_actualizado_en
  from jsonb_to_recordset(
    coalesce(v_backup.datos->'mensajes', '[]'::jsonb)
  ) as x(
    id text,
    device_id text,
    creado_en timestamptz,
    tipo text,
    texto text,
    audio_uri text,
    estado_parseo text,
    sync_actualizado_en timestamptz
  );
  get diagnostics v_mensajes = row_count;

  insert into public.gastos (
    id, cuenta_id, mensaje_id, fecha, creado_en, actualizado_en, monto_menor,
    moneda, concepto, categoria_id, etiqueta, equipo, cantidad, unidad, nota,
    estado_ciclo, estado_sync, confianza_monto, confianza_concepto,
    confianza_categoria, version, sync_actualizado_en
  )
  select
    x.id, v_cuenta, x.mensaje_id, x.fecha, x.creado_en, x.actualizado_en,
    x.monto_menor, x.moneda, x.concepto, x.categoria_id, x.etiqueta, x.equipo,
    x.cantidad, x.unidad, x.nota, x.estado_ciclo, x.estado_sync,
    x.confianza_monto, x.confianza_concepto, x.confianza_categoria, x.version,
    x.sync_actualizado_en
  from jsonb_to_recordset(
    coalesce(v_backup.datos->'gastos', '[]'::jsonb)
  ) as x(
    id text,
    mensaje_id text,
    fecha date,
    creado_en timestamptz,
    actualizado_en timestamptz,
    monto_menor bigint,
    moneda text,
    concepto text,
    categoria_id text,
    etiqueta text,
    equipo text,
    cantidad numeric,
    unidad text,
    nota text,
    estado_ciclo text,
    estado_sync text,
    confianza_monto numeric,
    confianza_concepto numeric,
    confianza_categoria numeric,
    version integer,
    sync_actualizado_en timestamptz
  );
  get diagnostics v_gastos = row_count;

  insert into public.gastos_historial (
    id, cuenta_id, gasto_id, campo, valor_anterior, valor_nuevo, motivo,
    creado_en, sync_actualizado_en
  )
  select
    x.id, v_cuenta, x.gasto_id, x.campo, x.valor_anterior, x.valor_nuevo,
    x.motivo, x.creado_en, x.sync_actualizado_en
  from jsonb_to_recordset(
    coalesce(v_backup.datos->'historial', '[]'::jsonb)
  ) as x(
    id text,
    gasto_id text,
    campo text,
    valor_anterior text,
    valor_nuevo text,
    motivo text,
    creado_en timestamptz,
    sync_actualizado_en timestamptz
  );
  get diagnostics v_historial = row_count;

  insert into public.auditoria (cuenta_id, accion, detalle)
  values (
    v_cuenta,
    'restauracion',
    jsonb_build_object(
      'backup_id', v_backup.id,
      'nivel', v_backup.nivel,
      'backup_creado_en', v_backup.creado_en,
      'hash', v_backup.hash,
      'previo_id', v_previo->>'id'
    )
  );

  return jsonb_build_object(
    'restaurado', jsonb_build_object(
      'id', v_backup.id,
      'nivel', v_backup.nivel,
      'creado_en', v_backup.creado_en,
      'hash', v_backup.hash
    ),
    'previo', v_previo,
    'categorias', v_categorias,
    'mensajes', v_mensajes,
    'gastos', v_gastos,
    'historial', v_historial
  );
end;
$$;

revoke all on public.auditoria from anon;
grant select on public.auditoria to authenticated;

revoke all on function public.restaurar_backup(uuid) from public;
grant execute on function public.restaurar_backup(uuid) to authenticated;
