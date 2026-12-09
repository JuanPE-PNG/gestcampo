-- F6.2: suscripción anual y licencia que el teléfono puede validar sin red.
--
-- El servidor sigue siendo la autoridad. La columna `estado` solo registra
-- una cancelación explícita; el paso a "vencida" se calcula por fecha, así no
-- hace falta un proceso que actualice filas todos los días.

-- ---------------------------------------------------------------------------
-- Cuentas existentes
-- ---------------------------------------------------------------------------

-- Las cuentas creadas antes de F6.2 quedan activas por un año para no cortar
-- el servicio. Las cuentas nuevas las activa el administrador a mano.
insert into public.suscripciones (cuenta_id, plan, inicio, vence, estado)
select
  c.id,
  'anual',
  current_date,
  (current_date + interval '1 year')::date,
  'vigente'
from public.cuentas c
where c.estado = 'activa'
  and not exists (
    select 1 from public.suscripciones s where s.cuenta_id = c.id
  );

create index if not exists idx_suscripciones_cuenta_vence
  on public.suscripciones (cuenta_id, vence desc);

-- ---------------------------------------------------------------------------
-- Consulta de estado
-- ---------------------------------------------------------------------------

create or replace function public.estado_suscripcion()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cuenta uuid := auth.uid();
  v_sub public.suscripciones%rowtype;
begin
  if v_cuenta is null then
    raise exception 'No autenticado';
  end if;

  select *
  into v_sub
  from public.suscripciones
  where cuenta_id = v_cuenta
  order by vence desc, creada_en desc
  limit 1;

  if v_sub.id is null then
    return jsonb_build_object(
      'estado', 'sin_suscripcion',
      'plan', null,
      'vence', null
    );
  end if;

  if v_sub.estado = 'cancelada' then
    return jsonb_build_object(
      'estado', 'cancelada',
      'plan', v_sub.plan,
      'vence', v_sub.vence
    );
  end if;

  if v_sub.vence < current_date then
    return jsonb_build_object(
      'estado', 'vencida',
      'plan', v_sub.plan,
      'vence', v_sub.vence
    );
  end if;

  return jsonb_build_object(
    'estado', 'vigente',
    'plan', v_sub.plan,
    'vence', v_sub.vence
  );
end;
$$;

revoke all on function public.estado_suscripcion() from public;
grant execute on function public.estado_suscripcion() to authenticated;
