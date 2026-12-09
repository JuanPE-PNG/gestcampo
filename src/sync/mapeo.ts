import type {
  Categoria,
  Gasto,
  HistorialGasto,
  Mensaje,
} from '@/domain/types';

/** Fila con los nombres de columna del servidor, sin `cuenta_id`. */
export type FilaSync = Record<string, unknown>;

export function mensajeAFila(mensaje: Mensaje): FilaSync {
  return {
    id: mensaje.id,
    device_id: mensaje.deviceId,
    creado_en: mensaje.creadoEn,
    tipo: mensaje.tipo,
    texto: mensaje.texto,
    audio_uri: mensaje.audioUri,
    estado_parseo: mensaje.estadoParseo,
  };
}

export function gastoAFila(gasto: Gasto): FilaSync {
  return {
    id: gasto.id,
    mensaje_id: gasto.mensajeId,
    fecha: gasto.fecha,
    creado_en: gasto.creadoEn,
    actualizado_en: gasto.actualizadoEn,
    monto_menor: gasto.montoMenor,
    moneda: gasto.moneda,
    concepto: gasto.concepto,
    categoria_id: gasto.categoriaId,
    etiqueta: gasto.etiqueta,
    equipo: gasto.equipo,
    cantidad: gasto.cantidad,
    unidad: gasto.unidad,
    nota: gasto.nota,
    estado_ciclo: gasto.estadoCiclo,
    estado_sync: gasto.estadoSync,
    confianza_monto: gasto.confianza.monto,
    confianza_concepto: gasto.confianza.concepto,
    confianza_categoria: gasto.confianza.categoria,
    version: gasto.version,
  };
}

export function categoriaAFila(categoria: Categoria): FilaSync {
  return {
    id: categoria.id,
    nombre: categoria.nombre,
    orden: categoria.orden,
    es_respaldo: categoria.esRespaldo,
    creado_en: categoria.creadoEn,
  };
}

export function historialAFila(historial: HistorialGasto): FilaSync {
  return {
    id: historial.id,
    gasto_id: historial.gastoId,
    campo: historial.campo,
    valor_anterior: historial.valorAnterior,
    valor_nuevo: historial.valorNuevo,
    motivo: historial.motivo,
    creado_en: historial.creadoEn,
  };
}
