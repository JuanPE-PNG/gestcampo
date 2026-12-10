import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { APP_NAME, MONEDA } from '@/config';
import { useAuth } from '@/auth/AuthProvider';
import { useDevice } from '@/device/DeviceProvider';
import {
  etiquetaNivel,
  formatearBytes,
  type BackupResumen,
} from '@/domain/backups';
import { formatearFechaLarga } from '@/domain/fechas';
import type { Categoria } from '@/domain/types';
import { MODELO_VOZ } from '@/domain/voz';
import { cargarBackups, crearBackupManual } from '@/services/backups';
import { restaurarCopia } from '@/services/restauracion';
import { useSuscripcion } from '@/suscripcion/SuscripcionProvider';
import { ES_EXPO_GO, MOTIVO_SIN_TRANSCRIPCION } from '@/voz/entorno';
import {
  descargarModelo,
  estadoModelo,
  type EstadoModelo,
} from '@/voz/modelo';
import {
  crearCategoria,
  eliminarCategoria,
  renombrarCategoria,
} from '@/services/categorias';
import { cargarCategorias } from '@/services/gastos';
import { useSync } from '@/sync/SyncProvider';
import { colors, fontSize, radius, spacing, touchTarget } from '@/theme/tokens';

function FilaInfo({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.filaInfo}>
      <Text style={styles.etiquetaInfo}>{etiqueta}</Text>
      <Text style={styles.valorInfo}>{valor}</Text>
    </View>
  );
}

function diasEnTexto(dias: number | null): string {
  if (dias === null) return '';
  return dias === 1 ? '1 día' : `${dias} días`;
}

function estadoSuscripcionTexto(evaluacion: {
  estado: string;
  porVencer: boolean;
  diasRestantes: number | null;
}): string {
  if (evaluacion.estado === 'cancelada') return 'Cancelada';
  if (evaluacion.estado === 'sin_suscripcion') return 'Sin suscripción';
  if (evaluacion.estado === 'vencida') return 'Vencida';
  if (evaluacion.estado === 'desconocida') return 'Sin verificar';
  if (evaluacion.porVencer) {
    return `Por vencer (${diasEnTexto(evaluacion.diasRestantes)})`;
  }
  return `Vigente (${diasEnTexto(evaluacion.diasRestantes)})`;
}

export default function AjustesScreen() {
  const { sesion, cerrarSesion } = useAuth();
  const { estado, nombreDispositivo, verificar } = useDevice();
  const {
    evaluacion: suscripcion,
    licencia,
    verificando: verificandoSuscripcion,
    verificar: verificarSuscripcion,
  } = useSuscripcion();
  const { pendientes, ultima, inicialHecha, sincronizando, sincronizar, refrescar } =
    useSync();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [backups, setBackups] = useState<BackupResumen[]>([]);
  const [nueva, setNueva] = useState('');
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [nombreEditado, setNombreEditado] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [creandoBackup, setCreandoBackup] = useState(false);
  const [restaurando, setRestaurando] = useState<string | null>(null);
  const [modelo, setModelo] = useState<EstadoModelo | null>(null);
  const [descargandoModelo, setDescargandoModelo] = useState(false);
  const [progresoModelo, setProgresoModelo] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    const [lista, copias] = await Promise.all([
      cargarCategorias(),
      cargarBackups().catch(() => [] as BackupResumen[]),
    ]);
    setCategorias(lista);
    setBackups(copias);
    setError(null);
    void refrescar();
  }, [refrescar]);

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      (async () => {
        try {
          const [lista, copias, estadoDelModelo] = await Promise.all([
            cargarCategorias(),
            cargarBackups().catch(() => [] as BackupResumen[]),
            estadoModelo().catch(() => null),
          ]);
          if (!activo) return;
          setCategorias(lista);
          setBackups(copias);
          setModelo(estadoDelModelo);
          setError(null);
        } catch {
          if (activo) setError('No se pudieron cargar las categorías.');
        } finally {
          if (activo) setCargando(false);
        }
      })();

      return () => {
        activo = false;
      };
    }, []),
  );

  const existeNombre = (nombre: string, exceptoId?: string): boolean =>
    categorias.some(
      (categoria) =>
        categoria.id !== exceptoId &&
        categoria.nombre.toLowerCase() === nombre.toLowerCase(),
    );

  const crear = async () => {
    const nombre = nueva.trim();
    if (!nombre) return;
    if (existeNombre(nombre)) {
      setError('Ya existe una categoría con ese nombre.');
      return;
    }

    setGuardando(true);
    try {
      await crearCategoria(nombre);
      setNueva('');
      await recargar();
    } catch {
      setError('No se pudo crear la categoría.');
    } finally {
      setGuardando(false);
    }
  };

  const abrirRenombrar = (categoria: Categoria) => {
    setEditando(categoria);
    setNombreEditado(categoria.nombre);
    setError(null);
  };

  const guardarNombre = async () => {
    if (!editando) return;
    const nombre = nombreEditado.trim();
    if (!nombre) {
      setError('El nombre no puede estar vacío.');
      return;
    }
    if (existeNombre(nombre, editando.id)) {
      setError('Ya existe una categoría con ese nombre.');
      return;
    }

    setGuardando(true);
    try {
      await renombrarCategoria(editando.id, nombre);
      setEditando(null);
      await recargar();
    } catch {
      setError('No se pudo renombrar la categoría.');
    } finally {
      setGuardando(false);
    }
  };

  const sincronizarAhora = async () => {
    const resultado = await sincronizar();
    if (!resultado.ok && resultado.error) {
      Alert.alert('No se pudo sincronizar', resultado.error);
    }
  };

  const crearCopiaManual = async () => {
    setCreandoBackup(true);
    try {
      await crearBackupManual();
      setBackups(await cargarBackups());
      setError(null);
    } catch {
      setError('No se pudo crear la copia. Revisá la conexión.');
    } finally {
      setCreandoBackup(false);
    }
  };

  const restaurar = async (backup: BackupResumen) => {
    setRestaurando(backup.id);
    try {
      const resultado = await restaurarCopia(backup.id);
      const sincronizacion = await sincronizar();
      await recargar();

      if (!sincronizacion.ok) {
        Alert.alert(
          'Copia restaurada',
          'El servidor ya tiene los datos restaurados, pero no se pudieron bajar al teléfono. Sincronizá cuando tengas red.',
        );
      } else {
        Alert.alert(
          'Copia restaurada',
          `Quedaron ${resultado.gastos} gastos y ${resultado.mensajes} mensajes. Se guardó una copia del estado anterior.`,
        );
      }
    } catch (e) {
      Alert.alert(
        'No se pudo restaurar',
        e instanceof Error ? e.message : 'Intentá de nuevo.',
      );
    } finally {
      setRestaurando(null);
    }
  };

  const descargarVoz = async () => {
    setDescargandoModelo(true);
    setProgresoModelo(0);
    try {
      await descargarModelo(setProgresoModelo);
      setModelo(await estadoModelo());
      setError(null);
    } catch {
      setError('No se pudo descargar el modelo. Revisá la conexión.');
    } finally {
      setDescargandoModelo(false);
    }
  };

  const confirmarRestaurar = (backup: BackupResumen) => {    Alert.alert(
      'Restaurar copia',
      `Se va a restaurar la copia ${etiquetaNivel(backup.nivel).toLowerCase()} del ${new Date(backup.creadoEn).toLocaleString('es-CO')}.\n\nAntes se guarda una copia del estado actual. Los cambios que no se hayan sincronizado se pierden.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: () => {
            void restaurar(backup);
          },
        },
      ],
    );
  };

  const confirmarSalida = () => {    Alert.alert(
      'Cerrar sesión',
      'Tus datos quedan guardados en este teléfono. Podés volver a ingresar cuando quieras.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: () => {
            void cerrarSesion().catch(() => {
              Alert.alert('No se pudo cerrar sesión', 'Intentá de nuevo.');
            });
          },
        },
      ],
    );
  };

  const confirmarEliminar = (categoria: Categoria) => {    if (categoria.esRespaldo) return;

    Alert.alert(
      'Eliminar categoría',
      `Los gastos de “${categoria.nombre}” pasarán a “Otros” y conservarán una etiqueta. No se borra ningún gasto.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setGuardando(true);
              try {
                await eliminarCategoria(categoria.id);
                await recargar();
              } catch {
                setError('No se pudo eliminar la categoría.');
              } finally {
                setGuardando(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.titulo}>Ajustes</Text>
        <Text style={styles.subtitulo}>Categorías y configuración.</Text>

        {error ? (
          <View style={styles.error}>
            <Text style={styles.errorTexto}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.seccion}>Dispositivo</Text>
        <View style={styles.tarjeta}>
          <FilaInfo etiqueta="Este teléfono" valor={nombreDispositivo} />
          <FilaInfo
            etiqueta="Estado"
            valor={
              estado === 'activo'
                ? 'Activo'
                : estado === 'otro'
                  ? 'Bloqueado'
                  : 'Verificando'
            }
          />

          <Pressable
            onPress={() => {
              void verificar();
            }}
            accessibilityRole="button"
            style={styles.botonVerificar}>
            <Ionicons name="refresh" size={16} color={colors.primary} />
            <Text style={styles.botonVerificarTexto}>Verificar de nuevo</Text>
          </Pressable>
        </View>

        <Text style={styles.seccion}>Sincronización</Text>
        <View style={styles.tarjeta}>
          <FilaInfo
            etiqueta="Cambios sin subir"
            valor={String(pendientes)}
          />
          <FilaInfo
            etiqueta="Respaldo inicial"
            valor={inicialHecha ? 'Hecho' : 'Pendiente'}
          />
          <FilaInfo
            etiqueta="Última sincronización"
            valor={ultima ? new Date(ultima).toLocaleString('es-CO') : 'Nunca'}
          />

          <Pressable
            onPress={sincronizarAhora}
            disabled={sincronizando}
            accessibilityRole="button"
            style={styles.botonVerificar}>
            {sincronizando ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons name="sync" size={16} color={colors.primary} />
            )}
            <Text style={styles.botonVerificarTexto}>Sincronizar ahora</Text>
          </Pressable>
        </View>

        <Text style={styles.seccion}>Suscripción</Text>
        <View style={styles.tarjeta}>
          <FilaInfo
            etiqueta="Plan"
            valor={licencia?.plan === 'anual' ? 'Anual' : licencia?.plan ?? 'Sin plan'}
          />
          <FilaInfo
            etiqueta="Vence"
            valor={suscripcion.vence ? formatearFechaLarga(suscripcion.vence) : '—'}
          />
          <FilaInfo
            etiqueta="Estado"
            valor={estadoSuscripcionTexto(suscripcion)}
          />

          <Pressable
            onPress={() => {
              void verificarSuscripcion();
            }}
            disabled={verificandoSuscripcion}
            accessibilityRole="button"
            style={styles.botonVerificar}>
            {verificandoSuscripcion ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons name="refresh" size={16} color={colors.primary} />
            )}
            <Text style={styles.botonVerificarTexto}>Verificar suscripción</Text>
          </Pressable>
        </View>

        <Text style={styles.seccion}>Backups</Text>
        <View style={styles.tarjeta}>
          {backups.length === 0 ? (
            <Text style={styles.ayudaBackup}>
              Todavía no hay copias. Se crean solas al sincronizar.
            </Text>
          ) : (
            backups.map((backup) => (
              <Pressable
                key={backup.id}
                onPress={() => confirmarRestaurar(backup)}
                disabled={restaurando !== null}
                accessibilityRole="button"
                accessibilityLabel={`Restaurar copia ${etiquetaNivel(backup.nivel)}`}
                style={styles.filaBackup}>
                <View style={styles.datosBackup}>
                  <Text style={styles.nivelBackup}>
                    {etiquetaNivel(backup.nivel)}
                  </Text>
                  <Text style={styles.fechaBackup}>
                    {new Date(backup.creadoEn).toLocaleString('es-CO')} ·{' '}
                    {formatearBytes(backup.bytes)}
                  </Text>
                </View>

                {restaurando === backup.id ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <View style={styles.accionRestaurar}>
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={colors.primary}
                    />
                    <Text style={styles.accionRestaurarTexto}>Restaurar</Text>
                  </View>
                )}
              </Pressable>
            ))
          )}

          <Text style={styles.ayudaBackup}>
            Se guardan 7 diarias, 4 semanales, 12 mensuales y 3 manuales. Solo
            se crea una copia si los datos cambiaron.
          </Text>

          <Pressable
            onPress={crearCopiaManual}
            disabled={creandoBackup}
            accessibilityRole="button"
            style={styles.botonVerificar}>
            {creandoBackup ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Ionicons name="save-outline" size={16} color={colors.primary} />
            )}
            <Text style={styles.botonVerificarTexto}>Crear copia manual</Text>
          </Pressable>
        </View>

        <Text style={styles.seccion}>Voz</Text>
        <View style={styles.tarjeta}>
          <FilaInfo
            etiqueta="Modelo"
            valor={
              modelo?.descargado
                ? `Descargado (${formatearBytes(modelo.bytes)})`
                : 'Falta descargar'
            }
          />

          {modelo?.descargado ? (
            <Text style={styles.ayudaBackup}>
              La transcripción de las notas de voz funciona sin internet.
            </Text>
          ) : (
            <>
              <Text style={styles.ayudaBackup}>
                Se descarga una sola vez ({MODELO_VOZ.etiqueta}) y después
                funciona sin internet. Hacelo con wifi.
              </Text>

              <Pressable
                onPress={descargarVoz}
                disabled={descargandoModelo}
                accessibilityRole="button"
                style={styles.botonVerificar}>
                {descargandoModelo ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Ionicons
                    name="cloud-download-outline"
                    size={16}
                    color={colors.primary}
                  />
                )}
                <Text style={styles.botonVerificarTexto}>
                  {descargandoModelo
                    ? `Descargando ${Math.round(progresoModelo * 100)}%`
                    : 'Descargar modelo de voz'}
                </Text>
              </Pressable>
            </>
          )}

          {ES_EXPO_GO ? (
            <Text style={styles.ayudaBackup}>{MOTIVO_SIN_TRANSCRIPCION}</Text>
          ) : null}
        </View>

        <Text style={styles.seccion}>Cuenta</Text>
        <View style={styles.tarjeta}>
          <View style={styles.filaCuenta}>
            <Ionicons
              name="person-circle-outline"
              size={30}
              color={colors.textMuted}
            />
            <View style={styles.datosCuenta}>
              <Text style={styles.emailCuenta}>
                {sesion?.user.email ?? 'Sin sesión'}
              </Text>
              <Text style={styles.estadoCuenta}>Sesión activa</Text>
            </View>
          </View>

          <Pressable
            onPress={confirmarSalida}
            accessibilityRole="button"
            style={styles.botonSalir}>
            <Ionicons
              name="log-out-outline"
              size={18}
              color={colors.danger}
            />
            <Text style={styles.botonSalirTexto}>Cerrar sesión</Text>
          </Pressable>
        </View>

        <Text style={styles.seccion}>Categorías</Text>

        {cargando ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <View style={styles.tarjeta}>
              {categorias.map((categoria, indice) => (
                <View
                  key={categoria.id}
                  style={[
                    styles.filaCategoria,
                    indice < categorias.length - 1 && styles.separador,
                  ]}>
                  <View style={styles.datosCategoria}>
                    <Text style={styles.nombreCategoria}>
                      {categoria.nombre}
                    </Text>
                    {categoria.esRespaldo ? (
                      <Text style={styles.badgeRespaldo}>Respaldo</Text>
                    ) : null}
                  </View>

                  {!categoria.esRespaldo ? (
                    <View style={styles.accionesCategoria}>
                      <Pressable
                        onPress={() => abrirRenombrar(categoria)}
                        accessibilityRole="button"
                        accessibilityLabel={`Renombrar ${categoria.nombre}`}
                        style={styles.iconoBoton}>
                        <Ionicons
                          name="pencil"
                          size={18}
                          color={colors.primary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => confirmarEliminar(categoria)}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar ${categoria.nombre}`}
                        style={styles.iconoBoton}>
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={colors.danger}
                        />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>

            <View style={styles.agregar}>
              <TextInput
                value={nueva}
                onChangeText={setNueva}
                placeholder="Nueva categoría"
                placeholderTextColor={colors.textMuted}
                style={styles.entrada}
                maxLength={40}
                editable={!guardando}
                onSubmitEditing={crear}
              />
              <Pressable
                onPress={crear}
                disabled={!nueva.trim() || guardando}
                accessibilityRole="button"
                accessibilityLabel="Agregar categoría"
                style={[
                  styles.botonAgregar,
                  (!nueva.trim() || guardando) && styles.botonInactivo,
                ]}>
                {guardando ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Ionicons name="add" size={22} color={colors.onPrimary} />
                )}
              </Pressable>
            </View>

            <Text style={styles.ayuda}>
              Al eliminar una categoría sus gastos pasan a “Otros”. La
              categoría “Otros” no se puede borrar.
            </Text>
          </>
        )}

        <Text style={styles.seccion}>Información</Text>
        <View style={styles.tarjeta}>
          <FilaInfo etiqueta="Aplicación" valor={APP_NAME} />
          <FilaInfo etiqueta="Moneda" valor={MONEDA} />
          <FilaInfo
            etiqueta="Versión"
            valor={Constants.expoConfig?.version ?? '0.1.0'}
          />
        </View>
      </ScrollView>

      <Modal
        visible={editando !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditando(null)}>
        <KeyboardAvoidingView style={styles.modalFondo} behavior="padding">
          <Pressable
            style={styles.velo}
            onPress={() => setEditando(null)}
          />
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Renombrar categoría</Text>
            <TextInput
              value={nombreEditado}
              onChangeText={setNombreEditado}
              style={styles.entrada}
              maxLength={40}
              autoFocus
              editable={!guardando}
            />
            <View style={styles.modalAcciones}>
              <Pressable
                onPress={() => setEditando(null)}
                style={[styles.botonModal, styles.botonCancelar]}>
                <Text style={styles.botonCancelarTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={guardarNombre}
                disabled={guardando}
                style={[styles.botonModal, styles.botonGuardar]}>
                {guardando ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Text style={styles.botonGuardarTexto}>Guardar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contenido: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  titulo: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  seccion: {
    marginTop: spacing.lg,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
  filaCategoria: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  separador: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  datosCategoria: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  nombreCategoria: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  badgeRespaldo: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    backgroundColor: '#EEF1F4',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  accionesCategoria: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconoBoton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agregar: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  entrada: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: fontSize.body,
  },
  botonAgregar: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonInactivo: {
    opacity: 0.4,
  },
  ayuda: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  filaCuenta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  datosCuenta: {
    flex: 1,
    gap: 2,
  },
  emailCuenta: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  estadoCuenta: {
    color: colors.textMuted,
    fontSize: 12,
  },
  botonSalir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  botonVerificar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  botonVerificarTexto: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  filaBackup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  datosBackup: {
    flex: 1,
    gap: 2,
  },
  nivelBackup: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  fechaBackup: {
    color: colors.textMuted,
    fontSize: 12,
  },
  bytesBackup: {
    color: colors.textMuted,
    fontSize: 12,
  },
  accionRestaurar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  accionRestaurarTexto: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  ayudaBackup: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: spacing.sm,
  },
  botonSalirTexto: {
    color: colors.danger,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
  filaInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },  etiquetaInfo: {
    color: colors.textMuted,
    fontSize: fontSize.body,
  },
  valorInfo: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  error: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#FDE8E8',
  },
  errorTexto: {
    color: colors.danger,
    fontSize: 13,
  },
  modalFondo: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  velo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modal: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitulo: {
    color: colors.text,
    fontSize: fontSize.subtitle,
    fontWeight: '700',
  },
  modalAcciones: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  botonModal: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonCancelar: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  botonCancelarTexto: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  botonGuardar: {
    backgroundColor: colors.primary,
  },
  botonGuardarTexto: {
    color: colors.onPrimary,
    fontSize: fontSize.body,
    fontWeight: '700',
  },
});
