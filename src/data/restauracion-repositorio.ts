import type { BaseDatos } from './tipos';
import { enTransaccion } from './transaccion';

/**
 * Deja la base local sin datos para que el próximo sync baje exactamente el
 * estado restaurado en el servidor.
 *
 * Los mensajes y los gastos tienen triggers de inmutabilidad: se quitan solo
 * durante la restauración y se vuelven a crear en la misma transacción.
 * `meta` no se toca: conserva el `device_id`, la cuenta y el marcador de chat.
 */
export async function vaciarParaRestaurar(db: BaseDatos): Promise<void> {
  await enTransaccion(db, async () => {
    await db.execAsync(`
      DROP TRIGGER IF EXISTS mensajes_no_delete;
      DROP TRIGGER IF EXISTS gastos_no_delete;

      DELETE FROM gastos_historial;
      DELETE FROM gastos;
      DELETE FROM mensajes;
      DELETE FROM categorias;
      DELETE FROM outbox;

      CREATE TRIGGER mensajes_no_delete
      BEFORE DELETE ON mensajes
      BEGIN
        SELECT RAISE(ABORT, 'los mensajes son inmutables');
      END;

      CREATE TRIGGER gastos_no_delete
      BEFORE DELETE ON gastos
      BEGIN
        SELECT RAISE(ABORT, 'los gastos se anulan, no se borran');
      END;
    `);
  });
}
