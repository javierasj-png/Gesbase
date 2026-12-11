import { supabase } from '@/integrations/supabase/client';
import { construirPropuesta122, type DatosPropuesta, type SondeoProp } from '@/lib/auditoria/propuesta122';
import { evaluarPlanAnual, redesDeBase } from '@/lib/auditoria/planAnual';
import { ajusteIndividual } from '@/lib/docReglamentaria/ajusteSondeo';
import type { Actuacion } from '@/lib/docReglamentaria/justificaciones';
import type { AsignacionCert, ConfigCert } from '@/lib/certificaciones/control';

// Tablas que aún no están en los tipos generados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** Lee todas las filas de una consulta, de 1000 en 1000 (límite de Supabase). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function todas<T>(q: (a: number, b: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let a = 0; ; a += 1000) {
    const { data, error } = await q(a, a + 999);
    if (error) throw error;
    out.push(...((data || []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

/** Igual que `todas`, pero repartiendo una lista larga de ids en lotes para no pasar del tamaño de URL. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function porLotes<T>(ids: string[], q: (lote: string[], a: number, b: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const lote = ids.slice(i, i + 150);
    out.push(...(await todas<T>((a, b) => q(lote, a, b))));
  }
  return out;
}

export async function generarPropuesta122(base: string, hoy = new Date()): Promise<string> {
  const anio = hoy.getFullYear();
  const desde = `${anio}-01-01`, hasta = `${anio}-12-31`;

  const [{ data: baseRow }, maquinistas] = await Promise.all([
    db.from('bases_conduccion').select('id, redes').eq('nombre', base).maybeSingle(),
    todas<DatosPropuesta['maquinistas'][number]>((a, b) => db.from('maquinistas')
      .select('id, nombre, apellidos, matricula, activo, fecha_licencia_conduccion').eq('base', base).order('apellidos').range(a, b)),
  ]);
  const activos = maquinistas.filter(m => m.activo).map(m => m.id);

  const [cfgRaw, asign, exp1603, exp1201, segs, visitas, planes, partes, sondeos, acts] = await Promise.all([
    baseRow ? todas<ConfigCert>((a, b) => db.from('base_certificaciones')
      .select('certificacion_id, certificacion_nombre, certificacion_tipo, obligatoria, vigilar_vencimiento, periodo_inactividad_meses, aviso_dias')
      .eq('base_id', baseRow.id).range(a, b)) : Promise.resolve([] as ConfigCert[]),
    porLotes<AsignacionCert>(activos, (l, a, b) => db.from('maquinista_certificaciones')
      .select('maquinista_id, certificacion_id, obtenida, fecha_ultimo_servicio, tipo_renovacion, referencia_renovacion').in('maquinista_id', l).range(a, b)),
    porLotes<{ id: string; maquinista_id: string; fecha_inicio: string }>(activos, (l, a, b) => db.from('expedientes_1603')
      .select('id, maquinista_id, fecha_inicio').in('maquinista_id', l).eq('estado', 'abierto').range(a, b)),
    porLotes<{ id: string; maquinista_id: string }>(activos, (l, a, b) => db.from('expedientes_1201')
      .select('id, maquinista_id').in('maquinista_id', l).eq('estado', 'abierto').range(a, b)),
    porLotes<{ id: string }>(activos, (l, a, b) => db.from('seguimientos_especiales')
      .select('id').in('maquinista_id', l).eq('estado', 'abierto').range(a, b)),
    todas<DatosPropuesta['visitas'][number]>((a, b) => db.from('visitas_base')
      .select('tipo, fecha_visita, titulo, resumen, no_conformidades, puntos_mejora').eq('base_nombre', base).eq('estado_analisis', 'completado').range(a, b)),
    todas<{ nombre: string; categoria: string; estado: string }>((a, b) => db.from('planes_vigilancia')
      .select('nombre, categoria, estado').eq('base', base).is('archived_at', null).range(a, b)),
    db.from('partes').select('id', { count: 'exact', head: true }).eq('base', base).gte('fecha_parte', desde).lte('fecha_parte', hasta),
    db.from('doc_sondeos').select('id, fecha_sondeo, modo').eq('base_nombre', base).order('fecha_sondeo', { ascending: false }).limit(20),
    todas<Actuacion>((a, b) => db.from('doc_actuaciones').select('*').eq('base_nombre', base).range(a, b)),
  ]);

  const [plan1603, plan1201] = await Promise.all([
    porLotes<DatosPropuesta['plan1603'][number]>(exp1603.map(e => e.id), (l, a, b) => db.from('plan_1603')
      .select('expediente_id, actuacion_id, fin_ventana, justificado_traslado, justificado_inactividad').in('expediente_id', l).range(a, b)),
    porLotes<DatosPropuesta['plan1201'][number]>(exp1201.map(e => e.id), (l, a, b) => db.from('plan_1201')
      .select('expediente_id, actuacion_id, estado, fecha_objetivo').in('expediente_id', l).range(a, b)),
  ]);

  // Plan anual individual: mismo cálculo que Auditoría → Estado de cumplimiento
  const [planActs, exps1603Todos, recientes1201] = await Promise.all([
    porLotes<{ maquinista_id: string; tipo: string; red: string | null; km_recorridos: number | null }>(activos, (l, a, b) => db.from('actuaciones_plan_anual')
      .select('maquinista_id, tipo, red, km_recorridos').in('maquinista_id', l).eq('anio', anio).range(a, b)),
    porLotes<{ id: string; maquinista_id: string }>(activos, (l, a, b) => db.from('expedientes_1603').select('id, maquinista_id').in('maquinista_id', l).range(a, b)),
    porLotes<{ maquinista_id: string }>(activos, (l, a, b) => db.from('expedientes_1201').select('maquinista_id')
      .in('maquinista_id', l).gte('fecha_primer_servicio', `${anio - 3}-01-01`).range(a, b)),
  ]);
  const expMaq = new Map(exps1603Todos.map(e => [e.id, e.maquinista_id]));
  const acts1603 = await porLotes<{ expediente_id: string; tipo: string; km_recorridos: number | null }>(exps1603Todos.map(e => e.id), (l, a, b) => db.from('actuaciones_1603')
    .select('expediente_id, tipo, km_recorridos').in('expediente_id', l).gte('fecha_real', desde).lte('fecha_real', hasta).range(a, b));
  const planAnual = evaluarPlanAnual(
    activos, redesDeBase(baseRow?.redes),
    planActs,
    acts1603.map(a => ({ maquinista_id: expMaq.get(a.expediente_id) || '', tipo: a.tipo, km_recorridos: a.km_recorridos })).filter(a => a.maquinista_id),
    new Set(recientes1201.map(e => e.maquinista_id)),
  );

  // Último sondeo de documentación con datos por maquinista (se quitan los «No computa», como en la consulta de sondeos)
  let sondeo: SondeoProp | null = null;
  const sList = (sondeos.data || []) as { id: string; fecha_sondeo: string; modo: string }[];
  if (sList.length) {
    const delDia = sList.filter(s => s.fecha_sondeo === sList[0].fecha_sondeo);
    const pick = delDia.find(s => s.modo === 'resumen_maquinista') || delDia.find(s => s.modo === 'detalle_agente') || delDia[0];
    let filas: { matricula: string; base: string; asignados: number; leidos: number }[] = [];
    if (pick.modo === 'resumen_maquinista') {
      const r = await todas<{ matricula: string; asignados: number; leidos_total: number }>((a, b) => db.from('doc_resumenes_maquinista')
        .select('matricula, asignados, leidos_total').eq('sondeo_id', pick.id).range(a, b));
      filas = r.map(x => ({ matricula: x.matricula, base, asignados: x.asignados || 0, leidos: x.leidos_total || 0 }));
    } else if (pick.modo === 'detalle_agente') {
      const r = await todas<{ matricula: string; estado: string }>((a, b) => db.from('doc_detalle_agente')
        .select('matricula, estado').eq('sondeo_id', pick.id).range(a, b));
      const porMat = new Map<string, { asignados: number; leidos: number }>();
      r.forEach(x => { const e = porMat.get(x.matricula) || { asignados: 0, leidos: 0 }; e.asignados++; if (x.estado === 'leido') e.leidos++; porMat.set(x.matricula, e); });
      filas = [...porMat.entries()].map(([matricula, e]) => ({ matricula, base, ...e }));
    }
    if (filas.length) {
      const aj = ajusteIndividual(filas, acts, pick.fecha_sondeo);
      const fuera = new Set(aj.excluidos);
      sondeo = {
        fecha: pick.fecha_sondeo,
        modalidad: pick.modo === 'resumen_maquinista' ? 'resumen por maquinista' : 'detalle por agente',
        asignaciones: aj.asignaciones, lecturas: aj.lecturas,
        maquinistasConPendientes: filas.filter(x => !fuera.has(x.matricula.trim()) && x.leidos < x.asignados).length,
        excluidosNoComputa: aj.excluidos.length,
        actuacionesRegistradas: acts.length,
      };
    } else {
      // Solo hay seguimiento de documentos (agregado): se suman los cuatro estados
      const r = await todas<{ incluidos: number; recibidos: number; abiertos: number; leidos: number }>((a, b) => db.from('doc_registros_agregados')
        .select('incluidos, recibidos, abiertos, leidos').eq('sondeo_id', pick.id).range(a, b));
      const asig = r.reduce((s, x) => s + (x.incluidos || 0) + (x.recibidos || 0) + (x.abiertos || 0) + (x.leidos || 0), 0);
      sondeo = { fecha: pick.fecha_sondeo, modalidad: 'seguimiento de documentos', asignaciones: asig, lecturas: r.reduce((s, x) => s + (x.leidos || 0), 0), maquinistasConPendientes: null, excluidosNoComputa: 0, actuacionesRegistradas: acts.length };
    }
  }

  // Registro de inactividad de más de 30 días (puede no existir si no se ha aplicado la migración)
  let reincorporaciones: number | null = null;
  if (maquinistas.length) {
    const ids = maquinistas.map(m => m.id);
    let total = 0, ok = true;
    for (let i = 0; i < ids.length && ok; i += 150) {
      const { count, error } = await db.from('maquinista_reincorporaciones').select('id', { count: 'exact', head: true }).in('maquinista_id', ids.slice(i, i + 150));
      if (error) ok = false; else total += count || 0;
    }
    reincorporaciones = ok ? total : null;
  }

  return construirPropuesta122({
    base, hoy, maquinistas,
    certConfigs: cfgRaw.map(c => ({ ...c, obligatoria: !!c.obligatoria, vigilar_vencimiento: !!c.vigilar_vencimiento, periodo_inactividad_meses: c.periodo_inactividad_meses ?? 12, aviso_dias: c.aviso_dias ?? 30 })),
    certAsignaciones: asign,
    exp1603, plan1603,
    exp1201Abiertos: exp1201.length, plan1201,
    segEspecialesAbiertos: segs.length,
    planAnual,
    visitas,
    planesVigilancia: planes,
    partesAnio: partes.count || 0,
    sondeo,
    reincorporacionesRegistradas: reincorporaciones,
  });
}
