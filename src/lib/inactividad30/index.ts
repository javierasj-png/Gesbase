// Procedimiento de inactividad de más de 30 días: tipos, etiquetas y cálculos compartidos
// por la pestaña del maquinista, el dosier y el informe de auditoría.
import { differenceInCalendarDays, parseISO } from 'date-fns';

export const UMBRAL_DIAS = 30;

export type MedidaReincorporacion =
  | 'documentacion'
  | 'acompanamiento'
  | 'linea'
  | 'material'
  | 'entrevista'
  | 'otra';

export const MEDIDAS: { id: MedidaReincorporacion; label: string; corto: string }[] = [
  { id: 'documentacion', label: 'Actualización de documentación, avisos y consignas en vigor', corto: 'Documentación' },
  { id: 'acompanamiento', label: 'Viaje de acompañamiento / conducción supervisada', corto: 'Acompañamiento' },
  { id: 'linea', label: 'Repaso de conocimiento de línea', corto: 'Línea' },
  { id: 'material', label: 'Repaso de conocimiento de material', corto: 'Material' },
  { id: 'entrevista', label: 'Entrevista con el mando', corto: 'Entrevista' },
  { id: 'otra', label: 'Otra (ver observaciones)', corto: 'Otra' },
];

export const medidaCorta = (id: string) => MEDIDAS.find(m => m.id === id)?.corto ?? id;

export interface Reincorporacion {
  id: string;
  maquinista_id: string;
  inactividad_id: string | null;
  fecha_ultimo_servicio: string;
  fecha_reincorporacion: string;
  motivo: string | null;
  fecha_aplicacion: string | null;
  medidas: string[];
  responsable: string | null;
  observaciones: string | null;
  created_at: string;
}

export interface AdjuntoReincorporacion {
  id: string;
  reincorporacion_id: string;
  maquinista_id: string;
  nombre: string;
  ruta: string;
  tamano: number | null;
  tipo_mime: string | null;
  created_at: string;
}

export interface PeriodoInactividad {
  id: string;
  maquinista_id: string;
  motivo: string;
  fecha_inicio: string;
  fecha_fin: string | null;
}

/** Días sin prestar servicio entre el último servicio y la reincorporación */
export const diasAusencia = (desde: string, hasta: string) =>
  Math.max(0, differenceInCalendarDays(parseISO(hasta), parseISO(desde)));

export type EstadoAplicacion = 'en_plazo' | 'tras_reincorporacion' | 'pendiente';

export const ESTADO_LABEL: Record<EstadoAplicacion, string> = {
  en_plazo: 'Aplicado antes de reincorporarse',
  tras_reincorporacion: 'Aplicado tras la reincorporación',
  pendiente: 'Pendiente de aplicar',
};

/** El procedimiento se debe aplicar antes de volver a conducir (como muy tarde el día de reincorporación) */
export function estadoAplicacion(f: Pick<Reincorporacion, 'fecha_aplicacion' | 'fecha_reincorporacion'>): EstadoAplicacion {
  if (!f.fecha_aplicacion) return 'pendiente';
  return f.fecha_aplicacion <= f.fecha_reincorporacion ? 'en_plazo' : 'tras_reincorporacion';
}

/** ¿Este periodo de inactividad ya tiene ficha? (enlazada o con la misma fecha de reincorporación) */
export const periodoTieneFicha = (p: PeriodoInactividad, fichas: Reincorporacion[]) =>
  fichas.some(f => f.inactividad_id === p.id || (!!p.fecha_fin && f.fecha_reincorporacion === p.fecha_fin));

/** Inactividades cerradas de más de 30 días sin ficha de aplicación registrada */
export function periodosSinFicha(periodos: PeriodoInactividad[], fichas: Reincorporacion[]): PeriodoInactividad[] {
  return periodos.filter(
    p => !!p.fecha_fin && diasAusencia(p.fecha_inicio, p.fecha_fin) > UMBRAL_DIAS && !periodoTieneFicha(p, fichas),
  );
}

/** Inactividades abiertas que ya superan los 30 días: al reincorporarse habrá que aplicar el procedimiento */
export function periodosAbiertosLargos(periodos: PeriodoInactividad[], hoy: Date = new Date()): PeriodoInactividad[] {
  return periodos.filter(
    p => !p.fecha_fin && differenceInCalendarDays(hoy, parseISO(p.fecha_inicio)) > UMBRAL_DIAS,
  );
}

/** Nombre de archivo seguro para la ruta de almacenamiento */
export const nombreSeguro = (nombre: string) =>
  nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(-120);
