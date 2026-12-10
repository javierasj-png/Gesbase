import { addMonths, differenceInDays, format, subMonths } from 'date-fns';

/** Control de certificaciones de una base: una fila por maquinista y certificación asignada a la base. */
export type EstadoControl = 'Vigente' | 'Próxima a vencer' | 'Vencida' | 'Sin vigilancia' | 'Sin obtener';
export type TipoRenov = 'servicio' | 'asesoramiento';

export interface ConfigCert {
  certificacion_id: string; certificacion_nombre: string; certificacion_tipo: string;
  obligatoria: boolean; vigilar_vencimiento: boolean; periodo_inactividad_meses: number; aviso_dias: number;
}
export interface MaqControl { id: string; nombre: string; apellidos: string; matricula: string }
export interface AsignacionCert {
  maquinista_id: string; certificacion_id: string; obtenida: boolean | null;
  fecha_ultimo_servicio: string | null; tipo_renovacion: string | null; referencia_renovacion: string | null;
}

export interface FilaControl {
  maquinistaId: string; nombre: string; matricula: string;
  certificacionId: string; certificacion: string; tipo: string; obligatoria: boolean;
  /** Meses de inactividad que admite la certificación; null si no se vigila */
  periodoMeses: number | null;
  ultimaRenovacion: string | null; tipoRenovacion: TipoRenov | null; referencia: string | null;
  vencimiento: string | null; dias: number | null; estado: EstadoControl;
}

export interface FiltrosControl {
  certificacion: string;                       // 'all' o id
  periodo: string;                             // 'all', 'sin' o número de meses
  renovacion: 'all' | TipoRenov | 'sin';
  renovadaEn: string;                          // 'all', '12m' o un año ('2026')
  estado: 'obtenidas' | 'all' | EstadoControl;
  texto: string;
}

export const FILTROS_INICIALES: FiltrosControl = { certificacion: 'all', periodo: 'all', renovacion: 'all', renovadaEn: 'all', estado: 'obtenidas', texto: '' };
export const RENOVACION_LABEL: Record<TipoRenov, string> = { servicio: 'Servicio', asesoramiento: 'Formación' };

/** Mismo cálculo que la ficha del maquinista: vence a los N meses del último servicio o formación. */
export function construirControl(maqs: MaqControl[], configs: ConfigCert[], asignaciones: AsignacionCert[], hoy = new Date()): FilaControl[] {
  const porClave = new Map(asignaciones.map(a => [`${a.maquinista_id}|${a.certificacion_id}`, a]));
  const filas: FilaControl[] = [];
  for (const m of maqs) {
    for (const c of configs) {
      const a = porClave.get(`${m.id}|${c.certificacion_id}`);
      const obtenida = !!a?.obtenida;
      const ultima = a?.fecha_ultimo_servicio ?? null;
      let estado: EstadoControl; let vencimiento: string | null = null; let dias: number | null = null;
      if (!obtenida) estado = 'Sin obtener';
      else if (!c.vigilar_vencimiento) estado = 'Sin vigilancia';
      else if (!ultima) estado = 'Vencida';
      else {
        const v = addMonths(new Date(ultima), c.periodo_inactividad_meses);
        vencimiento = format(v, 'yyyy-MM-dd');
        dias = differenceInDays(v, hoy);
        estado = dias < 0 ? 'Vencida' : dias <= c.aviso_dias ? 'Próxima a vencer' : 'Vigente';
      }
      const tipoRenov = a?.tipo_renovacion === 'servicio' || a?.tipo_renovacion === 'asesoramiento' ? a.tipo_renovacion : null;
      filas.push({
        maquinistaId: m.id, nombre: `${m.apellidos}, ${m.nombre}`, matricula: m.matricula,
        certificacionId: c.certificacion_id, certificacion: c.certificacion_nombre, tipo: c.certificacion_tipo, obligatoria: c.obligatoria,
        periodoMeses: c.vigilar_vencimiento ? c.periodo_inactividad_meses : null,
        ultimaRenovacion: obtenida ? ultima : null, tipoRenovacion: obtenida ? tipoRenov : null, referencia: obtenida ? a?.referencia_renovacion ?? null : null,
        vencimiento, dias, estado,
      });
    }
  }
  // Primero lo más urgente: vencidas, luego por días que faltan
  const orden: Record<EstadoControl, number> = { 'Vencida': 0, 'Próxima a vencer': 1, 'Vigente': 2, 'Sin vigilancia': 3, 'Sin obtener': 4 };
  return filas.sort((a, b) => orden[a.estado] - orden[b.estado] || (a.dias ?? 1e9) - (b.dias ?? 1e9) || a.nombre.localeCompare(b.nombre));
}

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function filtrarControl(filas: FilaControl[], f: FiltrosControl, hoy = new Date()): FilaControl[] {
  const desde12m = format(subMonths(hoy, 12), 'yyyy-MM-dd');
  const q = norm(f.texto.trim());
  return filas.filter(r => {
    if (f.certificacion !== 'all' && r.certificacionId !== f.certificacion) return false;
    if (f.periodo === 'sin' && r.periodoMeses !== null) return false;
    if (f.periodo !== 'all' && f.periodo !== 'sin' && r.periodoMeses !== Number(f.periodo)) return false;
    if (f.renovacion === 'sin' && r.tipoRenovacion !== null) return false;
    if ((f.renovacion === 'servicio' || f.renovacion === 'asesoramiento') && r.tipoRenovacion !== f.renovacion) return false;
    if (f.renovadaEn === '12m' && !(r.ultimaRenovacion && r.ultimaRenovacion >= desde12m)) return false;
    if (/^\d{4}$/.test(f.renovadaEn) && !(r.ultimaRenovacion && r.ultimaRenovacion.startsWith(f.renovadaEn))) return false;
    if (f.estado === 'obtenidas' && r.estado === 'Sin obtener') return false;
    if (f.estado !== 'obtenidas' && f.estado !== 'all' && r.estado !== f.estado) return false;
    if (q && !norm(r.nombre).includes(q) && !norm(r.matricula).includes(q) && !norm(r.certificacion).includes(q)) return false;
    return true;
  });
}

export type ColControl = 'maquinista' | 'matricula' | 'certificacion' | 'vigilancia' | 'ultimaRenovacion' | 'renovacion' | 'referencia' | 'vencimiento' | 'dias' | 'estado';
const GRAVEDAD: Record<EstadoControl, number> = { 'Vencida': 0, 'Próxima a vencer': 1, 'Vigente': 2, 'Sin vigilancia': 3, 'Sin obtener': 4 };

/** Ordena la tabla de control por una columna. Las celdas vacías van siempre al final. */
export function ordenarControl(filas: FilaControl[], col: ColControl, dir: 'asc' | 'desc'): FilaControl[] {
  const s = dir === 'asc' ? 1 : -1;
  const valor = (r: FilaControl): string | number | null => {
    switch (col) {
      case 'maquinista': return r.nombre;
      case 'matricula': return r.matricula;
      case 'certificacion': return r.certificacion;
      case 'vigilancia': return r.periodoMeses;
      case 'ultimaRenovacion': return r.ultimaRenovacion;
      case 'renovacion': return r.tipoRenovacion ? RENOVACION_LABEL[r.tipoRenovacion] : null;
      case 'referencia': return r.referencia || null;
      case 'vencimiento': return r.vencimiento;
      case 'dias': return r.dias;
      case 'estado': return GRAVEDAD[r.estado];
    }
  };
  return [...filas].sort((a, b) => {
    const x = valor(a), y = valor(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true, sensitivity: 'base' });
    return s * c || a.nombre.localeCompare(b.nombre, 'es');
  });
}
