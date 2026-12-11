/**
 * Propuesta de auditoría de base de conducción ordenada como la lista PREVER 122.
 * Todas las cifras salen de GesBase; lo que GesBase no puede comprobar se marca ==así== (amarillo).
 * Función pura: recibe los datos ya leídos y devuelve Markdown.
 */
import { addYears, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { construirControl, type AsignacionCert, type ConfigCert } from '@/lib/certificaciones/control';

export interface MaqProp {
  id: string; nombre: string; apellidos: string; matricula: string;
  activo: boolean; fecha_licencia_conduccion: string | null;
}
export interface Exp1603Prop { id: string; maquinista_id: string; fecha_inicio: string }
export interface Plan1603Prop {
  expediente_id: string; actuacion_id: string | null; fin_ventana: string | null;
  justificado_traslado: boolean | null; justificado_inactividad?: boolean | null;
}
export interface Plan1201Prop { expediente_id: string; actuacion_id: string | null; estado: string | null; fecha_objetivo: string | null }
export interface VisitaProp {
  tipo: string; fecha_visita: string; titulo: string | null; resumen: string | null;
  no_conformidades: unknown; puntos_mejora: unknown; acta_completa?: string | null;
}
export interface SondeoProp {
  fecha: string; modalidad: string; asignaciones: number; lecturas: number;
  maquinistasConPendientes: number | null; excluidosNoComputa: number; actuacionesRegistradas: number;
}

export interface DatosPropuesta {
  base: string;
  hoy: Date;
  maquinistas: MaqProp[];
  certConfigs: ConfigCert[];
  certAsignaciones: AsignacionCert[];
  exp1603: Exp1603Prop[];
  plan1603: Plan1603Prop[];
  exp1201Abiertos: number;
  plan1201: Plan1201Prop[];
  segEspecialesAbiertos: number;
  planAnual: { porcentaje: number; cumplen: number; coberturaDrogas: number };
  visitas: VisitaProp[];
  planesVigilancia: { nombre: string; categoria: string; estado: string }[];
  partesAnio: number;
  sondeo: SondeoProp | null;
  reincorporacionesRegistradas: number | null; // null: el registro no existe aún
}

const Y = (t: string) => `==${t}==`;
const f = (d: string | Date | null | undefined) => (d ? format(typeof d === 'string' ? parseISO(d) : d, 'dd/MM/yyyy') : '—');
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const num = (n: number) => n.toLocaleString('es-ES');
const pctTxt = (n: number) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
const nombreMaq = (m: MaqProp) => `${m.nombre} ${m.apellidos}`;
const lista = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const celda = (t: string) => t.replace(/\|/g, '/').replace(/\n+/g, ' ');

/** Umbrales del equipo auditor para acciones del plan (RV-SGS-PG-09, práctica DTSC Norte). */
export function nivelPlan(p: number): 'Satisfactorio' | 'Aceptable' | 'Mejorable' | 'Insuficiente' {
  if (p > 80) return 'Satisfactorio';
  if (p >= 65) return 'Aceptable';
  if (p >= 50) return 'Mejorable';
  return 'Insuficiente';
}
/** Umbrales de lectura de documentación reglamentaria que usa GesBase. */
export function nivelLectura(p: number): 'Satisfactorio' | 'Aceptable' | 'Mejorable' | 'Insuficiente' {
  if (p >= 90) return 'Satisfactorio';
  if (p >= 75) return 'Aceptable';
  if (p >= 60) return 'Mejorable';
  return 'Insuficiente';
}

interface Hallazgo { tipo: 'NC-me' | 'PM' | 'OB'; item: string; texto: string; confirma: string; conclusion: string }

function titulos(x: unknown): string[] {
  if (!Array.isArray(x)) return [];
  return x.map((e) => (typeof e === 'string' ? e : (e as { titulo?: string })?.titulo || '')).filter(Boolean);
}

export function construirPropuesta122(d: DatosPropuesta): string {
  const hoy = new Date(d.hoy); hoy.setHours(23, 59, 59, 999);
  const activos = d.maquinistas.filter(m => m.activo);
  const inactivos = d.maquinistas.length - activos.length;
  const porId = new Map(d.maquinistas.map(m => [m.id, m]));

  // ── Licencias (10 años desde la obtención; aviso 6 meses antes) ──
  const lic = activos.map(m => {
    if (!m.fecha_licencia_conduccion) return { m, estado: 'sin' as const, cad: null as Date | null };
    const cad = addYears(parseISO(m.fecha_licencia_conduccion), 10);
    const dias = differenceInCalendarDays(cad, d.hoy);
    return { m, estado: dias < 0 ? 'caducada' as const : dias <= 183 ? 'proxima' as const : 'vigente' as const, cad };
  });
  const licCad = lic.filter(l => l.estado === 'caducada');
  const licProx = lic.filter(l => l.estado === 'proxima');
  const licSin = lic.filter(l => l.estado === 'sin');

  // ── Certificaciones de los activos ──
  const filas = construirControl(activos, d.certConfigs, d.certAsignaciones, d.hoy);
  const vencidas = filas.filter(r => r.estado === 'Vencida');
  const proximas = filas.filter(r => r.estado === 'Próxima a vencer');
  const maqsVencidas = new Set(vencidas.map(r => r.maquinistaId));
  const vencidasPorCert = new Map<string, number>();
  vencidas.forEach(r => vencidasPorCert.set(r.certificacion, (vencidasPorCert.get(r.certificacion) || 0) + 1));
  const antiguas = vencidas.filter(r => r.ultimaRenovacion && r.ultimaRenovacion < `${d.hoy.getFullYear() - 4}-01-01`).length;
  const obligatorias = d.certConfigs.filter(c => c.obligatoria);
  const sinObligatoria = obligatorias.map(c => {
    const faltan = filas.filter(r => r.certificacionId === c.certificacion_id && r.estado === 'Sin obtener').map(r => r.maquinistaId);
    return { cert: c.certificacion_nombre, faltan };
  });

  // ── RV-SGS-PE-16-03 (expedientes abiertos de activos) ──
  const expIds = new Set(d.exp1603.map(e => e.id));
  const bloques = d.plan1603.filter(p => expIds.has(p.expediente_id) && !p.justificado_traslado);
  const exigibles = bloques.filter(p => p.actuacion_id || (p.fin_ventana && parseISO(p.fin_ventana) <= hoy));
  const realizadasHoy = exigibles.filter(p => p.actuacion_id).length;
  const cumpl1603 = pct(realizadasHoy, exigibles.length);
  const porExp = d.exp1603.map(e => {
    const b = bloques.filter(p => p.expediente_id === e.id);
    const ultimo = b.reduce<string | null>((mx, p) => (p.fin_ventana && (!mx || p.fin_ventana > mx) ? p.fin_ventana : mx), null);
    const hechos = b.filter(p => p.actuacion_id).length;
    const vencidos = b.filter(p => !p.actuacion_id && p.fin_ventana && parseISO(p.fin_ventana) < d.hoy).length;
    const agotado = !!ultimo && parseISO(ultimo) < d.hoy;
    return { e, m: porId.get(e.maquinista_id), total: b.length, hechos, vencidos, agotado, ultimo };
  });
  const agotados = porExp.filter(x => x.agotado && x.hechos < x.total).sort((a, b) => a.hechos / a.total - b.hechos / b.total);
  const pendAgotados = agotados.reduce((s, x) => s + (x.total - x.hechos), 0);
  const totAgotados = agotados.reduce((s, x) => s + x.total, 0);
  const altasRecientes = porExp.filter(x => x.vencidos > 0 && differenceInCalendarDays(d.hoy, parseISO(x.e.fecha_inicio)) <= 30);

  // ── RV-SGS-PE-12-01 ──
  const b1201 = d.plan1201.filter(p => p.estado !== 'no_procede');
  const exi1201 = b1201.filter(p => p.actuacion_id || (p.fecha_objetivo && parseISO(p.fecha_objetivo) <= hoy));
  const cumpl1201 = pct(exi1201.filter(p => p.actuacion_id).length, exi1201.length);

  // ── Visitas y auditorías ──
  const vis = [...d.visitas].sort((a, b) => b.fecha_visita.localeCompare(a.fecha_visita));
  const auditorias = vis.filter(v => v.tipo === 'auditoria');
  const ultAud = auditorias[0];
  const visitasDesde = vis.filter(v => v.tipo === 'visita_seguridad' && (!ultAud || v.fecha_visita >= ultAud.fecha_visita));
  const diasAud = ultAud ? differenceInCalendarDays(d.hoy, parseISO(ultAud.fecha_visita)) : null;

  // ── Hallazgos propuestos ──
  const hall: Hallazgo[] = [];
  if (agotados.length) {
    hall.push({
      tipo: 'NC-me', item: '1.8.7',
      texto: `${agotados.length} expediente(s) RV-SGS-PE-16-03 con el plazo agotado y ${pendAgotados} acciones sin realizar.`,
      confirma: 'Que las acciones no se hicieron y no es solo falta de registro en GesBase.',
      conclusion: `Completar las ${pendAgotados} acciones pendientes de los ${agotados.length} expedientes RV-SGS-PE-16-03 con el plazo agotado y cerrar cada expediente.`,
    });
  }
  if (exigibles.length && cumpl1603 < 65) {
    const tipo = cumpl1603 < 50 ? 'NC-me' : 'PM';
    hall.push({
      tipo, item: '1.8.7',
      texto: `Cumplimiento RV-SGS-PE-16-03 a fecha del ${pctTxt(cumpl1603)} (${realizadasHoy} de ${exigibles.length}): ${nivelPlan(cumpl1603)}.`,
      confirma: 'Acciones realizadas y no registradas en GesBase.',
      conclusion: `Elevar el cumplimiento del seguimiento RV-SGS-PE-16-03 (${pctTxt(cumpl1603)} a ${f(d.hoy)}).`,
    });
  }
  if (licCad.length) {
    hall.push({
      tipo: 'NC-me', item: '1.6.4',
      texto: `${licCad.length} agente(s) activo(s) con la licencia caducada (RV-SGS-PE-16-02).`,
      confirma: 'Que están en gráfico. Si están de baja, no hay hallazgo.',
      conclusion: 'Retirar del gráfico a los agentes con la licencia caducada hasta su renovación.',
    });
  }
  if (vencidas.length) {
    hall.push({
      tipo: 'PM', item: '1.6.6',
      texto: `${vencidas.length} habilitaciones vigiladas vencidas en ${maqsVencidas.size} agentes${antiguas ? ` (${antiguas} sin servicio desde hace más de 4 años)` : ''}.`,
      confirma: 'Si se nombran en esas líneas o series, pasa a NC-me. Si no, basta depurar el registro.',
      conclusion: 'Mantener al día el registro de habilitaciones vigiladas: renovar las que se usen y depurar las que ya no se necesitan.',
    });
  }
  if (d.planAnual.coberturaDrogas < 25 && activos.length) {
    hall.push({
      tipo: 'PM', item: '1.6.14',
      texto: `Controles de drogas a ${d.planAnual.coberturaDrogas} % de los maquinistas en el año (criterio de GesBase: 25 %).`,
      confirma: 'Cumplimiento del PAS en PREVER.',
      conclusion: 'Programar los controles de drogas pendientes del año.',
    });
  }
  const lectura = d.sondeo ? pct(d.sondeo.lecturas, d.sondeo.asignaciones) : null;
  if (lectura !== null && lectura < 75) {
    hall.push({
      tipo: lectura < 60 ? 'NC-me' : 'PM', item: '1.7.7',
      texto: `Lectura de documentación reglamentaria del ${pctTxt(lectura)} en el sondeo de ${f(d.sondeo!.fecha)}.`,
      confirma: 'Acuses de recibo en DSN.',
      conclusion: 'Elevar la lectura de la documentación reglamentaria por encima del 90 %.',
    });
  }
  const cont: Record<string, number> = {};
  const cod = (h: Hallazgo) => { cont[h.tipo] = (cont[h.tipo] || 0) + 1; return `${h.tipo}${cont[h.tipo]}`; };
  const hallCod = hall.map(h => ({ ...h, codigo: cod(h) }));

  // ── Markdown ──
  const L: string[] = [];
  const P = (s = '') => L.push(s);
  const T = (head: string[], rows: string[][]) => {
    P(`| ${head.join(' | ')} |`);
    P(`|${head.map(() => '---').join('|')}|`);
    rows.forEach(r => P(`| ${r.map(celda).join(' | ')} |`));
    P();
  };

  P(`# Propuesta de auditoría · Base de Conducción de ${d.base}`);
  P(`Lista PREVER modelo 122 · Datos de GesBase a ${f(d.hoy)}`);
  P();
  P(`Lo resaltado ${Y('no se puede comprobar en GesBase')} y queda para la documentación de la base o para la visita.`);
  P();

  P('## 1. Datos de la auditoría propuesta');
  T(['Campo', 'Valor'], [
    ['Dependencia', `Base de Conducción de ${d.base}`],
    ['Tipo', 'Auditoría interna de base de conducción. Lista PREVER modelo 122. Acción programada, causa PAS.'],
    ['Motivo', ultAud ? `Última auditoría el ${f(ultAud.fecha_visita)}: ${diasAud} días.${diasAud! > 365 ? ' Supera los 12 meses.' : ''}` : Y('Sin auditorías registradas en GesBase.')],
    ['Fecha, hora y lugar', Y('[PENDIENTE]')],
    ['Duración estimada', activos.length >= 50 ? `4 horas (base grande: ${activos.length} maquinistas activos).` : `2 horas (${activos.length} maquinistas activos).`],
    ['Equipo auditor', Y('[PENDIENTE]')],
    ['Parte auditada', Y('[PENDIENTE: nombre, cargo y matrícula]')],
    ['Referencia', 'RV-SGS-PG-09 Edición 6.'],
  ]);

  P('## 2. Fuentes');
  P(`Fecha de corte: ${f(d.hoy)}. GesBase: maquinistas y licencias, habilitaciones, expedientes RV-SGS-PE-16-03 y RV-SGS-PE-12-01, seguimiento especial, plan anual individual, sondeos de documentación reglamentaria, planes específicos, partes, visitas y auditorías analizadas, y registro de inactividad de más de 30 días.`);
  P();
  P(`**GesBase no recoge:** ${Y('el PAS y su cumplimiento (PREVER), PIRSC, PAI, DSN, psicofísicos, gráfico y actas de validación, HABILITA, formación SGS ni acreditaciones de los MM.II.')}`);
  P();

  P('## 3. Resumen de indicadores');
  P('Umbrales del equipo auditor: más del 80 % Satisfactorio; 65–80 % Aceptable; 50–65 % Mejorable; menos del 50 % Insuficiente.');
  P();
  const filasRes: string[][] = [
    ['Maquinistas', `${d.maquinistas.length} (${activos.length} activos, ${inactivos} inactivos)`, '—'],
    ['Licencias de activos', `${activos.length - licCad.length - licProx.length - licSin.length} en vigor, ${licProx.length} caducan en 6 meses, ${licCad.length} caducadas${licSin.length ? `, ${licSin.length} sin fecha` : ''}`, licCad.length ? 'Verificar (posible NC-me)' : 'Conforme'],
    ['Habilitaciones vigiladas', `${vencidas.length} vencidas en ${maqsVencidas.size} agentes; ${proximas.length} próximas a vencer`, vencidas.length ? 'Verificar uso' : 'Conforme'],
  ];
  if (exigibles.length) filasRes.push(['RV-SGS-PE-16-03 a fecha', `${d.exp1603.length} expedientes; ${realizadasHoy} de ${exigibles.length} acciones (${pctTxt(cumpl1603)})`, nivelPlan(cumpl1603)]);
  else filasRes.push(['RV-SGS-PE-16-03', `${d.exp1603.length} expedientes abiertos`, '—']);
  if (agotados.length) filasRes.push(['RV-SGS-PE-16-03 con plazo agotado', `${agotados.length} expedientes con ${pendAgotados} acciones sin realizar`, 'Posible NC-me']);
  filasRes.push(['RV-SGS-PE-12-01', d.exp1201Abiertos ? `${d.exp1201Abiertos} abiertos; ${pctTxt(cumpl1201)} a fecha` : '0 expedientes abiertos', d.exp1201Abiertos && exi1201.length ? nivelPlan(cumpl1201) : Y('Contrastar con PAI')]);
  filasRes.push(['Seguimiento especial', `${d.segEspecialesAbiertos} abiertos`, '—']);
  filasRes.push(['Plan anual individual', `${d.planAnual.porcentaje} % de maquinistas cumplen (${d.planAnual.cumplen})`, Y('Referencia; el PAS está en PREVER')]);
  filasRes.push(['Controles de drogas en el año', `${d.planAnual.coberturaDrogas} % de los maquinistas`, d.planAnual.coberturaDrogas >= 25 ? 'Cumple (≥25 %)' : 'No cumple (<25 %)']);
  filasRes.push(['Lectura de documentación', d.sondeo ? `${pctTxt(lectura!)} (${num(d.sondeo.lecturas)} de ${num(d.sondeo.asignaciones)}) el ${f(d.sondeo.fecha)}` : 'Sin sondeos', d.sondeo ? nivelLectura(lectura!) : Y('Verificar DSN')]);
  filasRes.push(['Planes específicos y campañas', d.planesVigilancia.length ? `${d.planesVigilancia.length}` : 'Ninguno registrado', Y('Verificar en PREVER')]);
  filasRes.push([`Partes de anomalías ${d.hoy.getFullYear()}`, String(d.partesAnio), '—']);
  filasRes.push(['Visitas desde la última auditoría', visitasDesde.length ? `${visitasDesde.length} (${visitasDesde.map(v => f(v.fecha_visita)).join(', ')})` : '0', visitasDesde.length ? 'Conforme' : Y('Verificar en PREVER')]);
  filasRes.push(['Inactividad de más de 30 días', d.reincorporacionesRegistradas === null ? 'Registro no disponible' : `${d.reincorporacionesRegistradas} aplicaciones registradas; ${inactivos} inactivos`, Y('Verificar registro de la base')]);
  T(['Indicador (GesBase)', 'Valor', 'Valoración'], filasRes);

  P('## 4. Análisis por bloque de la lista 122');

  P('### 1.1 Identificación de la base');
  const oblig = obligatorias.map(c => c.certificacion_nombre);
  P(oblig.length ? `Habilitaciones obligatorias configuradas en GesBase: ${lista(oblig)}.` : 'La base no tiene habilitaciones obligatorias configuradas en GesBase.');
  P();
  P(`Plantilla: ${d.maquinistas.length} maquinistas (${activos.length} activos y ${inactivos} inactivos). ${d.exp1603.length} en seguimiento RV-SGS-PE-16-03, ${d.exp1201Abiertos} en RV-SGS-PE-12-01 y ${d.segEspecialesAbiertos} en seguimiento especial.`);
  P();
  P(Y('Pendiente: MM.II. y acreditaciones, trenes/día y agentes en gráfico, de baja y en gestión.'));
  P();

  P('### 1.5 Vigilancia a la base');
  if (visitasDesde.length) {
    T(['Fecha', 'Resultado (análisis GesBase)'], visitasDesde.map(v => {
      const nc = titulos(v.no_conformidades), pm = titulos(v.puntos_mejora);
      const r = [nc.length ? `${nc.length} no conformidad(es): ${nc.join('; ')}` : '', pm.length ? `${pm.length} mejora(s): ${pm.join('; ')}` : ''].filter(Boolean).join('. ');
      return [f(v.fecha_visita), r || 'Sin anomalías.'];
    }));
  } else P('Sin visitas de seguridad registradas desde la última auditoría.');
  P(Y('Pendiente: índices PREVER de las listas 80 y estado de las anomalías comunicadas.'));
  P();

  P('### 1.6 Plan de seguridad de la base');
  if (licCad.length || licProx.length) {
    P(`**1.6.4 Licencias.** ${licCad.length ? `Con la licencia caducada: ${lista(licCad.map(l => `${nombreMaq(l.m)} (${l.m.matricula}, ${f(l.cad)})`))}. ` : ''}${licProx.length ? `Caducan en los próximos 6 meses: ${lista(licProx.map(l => `${nombreMaq(l.m)} (${f(l.cad)})`))}.` : ''}`);
  } else P('**1.6.4 Licencias.** Todas en vigor.');
  P();
  if (vencidas.length) {
    P(`**1.6.6 Habilitaciones vigiladas.** ${vencidas.length} vencidas en ${maqsVencidas.size} maquinistas${antiguas ? `; ${antiguas} sin servicio desde hace más de 4 años, posiblemente ya no se usan` : ''}:`);
    P();
    T(['Habilitación', 'Vencidas'], [...vencidasPorCert.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => [c, String(n)]));
  } else P('**1.6.6 Habilitaciones vigiladas.** Ninguna vencida.');
  P(`**1.6.14 Drogas.** ${d.planAnual.coberturaDrogas} % de los maquinistas activos con control de drogas en el año (criterio de GesBase: 25 %).`);
  P();
  P(Y('Pendiente: cumplimiento del PAS a mes vencido acción por acción (1.6.2 y 1.6.7 a 1.6.18) en PREVER y psicofísicos (1.6.5).'));
  P();

  P('### 1.7 Documentación reglamentaria');
  if (d.sondeo) {
    const s = d.sondeo;
    P(`Sondeo de ${f(s.fecha)} (${s.modalidad}): ${pctTxt(lectura!)} de lectura, ${num(s.lecturas)} de ${num(s.asignaciones)} asignaciones${s.excluidosNoComputa ? `, sin contar ${s.excluidosNoComputa} maquinista(s) «No computa»` : ''}.${s.maquinistasConPendientes !== null ? ` ${s.maquinistasConPendientes} agentes con algún documento pendiente.` : ''} ${s.actuacionesRegistradas} actuaciones de seguimiento registradas.`);
    if (s.maquinistasConPendientes !== null && s.maquinistasConPendientes > activos.length) {
      P();
      P(`El sondeo tiene más agentes con pendientes (${s.maquinistasConPendientes}) que maquinistas activos (${activos.length}): ${Y('verificar bajas o traslados sin depurar en DSN.')}`);
    }
  } else P('Sin sondeos de documentación registrados en GesBase.');
  P();
  P(Y('Pendiente: registro de recepción y entrega en DSN, acuses de recibo y Seguriteca Normativa.'));
  P();

  P('### 1.8 Gestión de anomalías y factor humano');
  if (exigibles.length) P(`**1.8.7 RV-SGS-PE-16-03.** ${d.exp1603.length} expedientes abiertos. A ${f(d.hoy)} se han realizado ${realizadasHoy} de las ${exigibles.length} acciones exigibles (${pctTxt(cumpl1603)}, ${nivelPlan(cumpl1603)}).`);
  else P(`**1.8.7 RV-SGS-PE-16-03.** ${d.exp1603.length} expedientes abiertos, sin acciones exigibles todavía.`);
  P();
  if (agotados.length) {
    P(`${agotados.length} expediente(s) han agotado el plazo con acciones sin realizar:`);
    P();
    T(['Maquinista', 'Fin del plan', 'Realizadas', 'Pendientes'], [
      ...agotados.map(x => [x.m ? nombreMaq(x.m) : '—', f(x.ultimo), `${x.hechos} de ${x.total}`, String(x.total - x.hechos)]),
      ['**Total**', '', `**${totAgotados - pendAgotados} de ${totAgotados}**`, `**${pendAgotados}**`],
    ]);
  }
  if (altasRecientes.length) {
    P(`${altasRecientes.length} expediente(s) abiertos en los últimos 30 días ya tienen acciones vencidas (${lista(altasRecientes.map(x => x.m ? `${x.m.apellidos}` : '—'))}). ${Y('Revisar las fechas de su plan.')}`);
    P();
  }
  P(`**1.8.6 RV-SGS-PE-12-01.** ${d.exp1201Abiertos} expedientes abiertos. ${Y('Comprobar con el registro PAI que ningún suceso lo requería.')}`);
  P();
  P(`**1.8.8 Inactividad de más de 30 días.** ${d.reincorporacionesRegistradas === null ? 'El registro aún no está disponible en GesBase.' : `${d.reincorporacionesRegistradas} aplicaciones registradas en GesBase.`} ${inactivos} maquinistas inactivos.`);
  P();
  P(`**1.8.1 Partes.** ${d.partesAnio} partes de anomalías de la base registrados en ${d.hoy.getFullYear()}.`);
  P();
  P(Y('Pendiente: PIRSC desde la última auditoría con el plazo de 7 días entre entrada y tramitación (RV-SGS-PE-12-02) y registro PAI.'));
  P();

  P('### 1.9 Gestión de personal y material');
  const conFalta = sinObligatoria.filter(x => x.faltan.length);
  if (obligatorias.length) {
    if (conFalta.length) {
      T(['Habilitación obligatoria', 'La tienen', 'Les falta'], conFalta.map(x => [x.cert, `${activos.length - x.faltan.length} de ${activos.length}`, String(x.faltan.length)]));
      P(Y('Verificar en el nombramiento que quien no la tiene no presta servicio en solitario en esa línea o serie.'));
    } else P('Todos los activos tienen las habilitaciones obligatorias.');
    P();
  }
  P(Y('Pendiente: gráfico en vigor y actas de validación (RV-SGS-PE-07-02 y 07-03), HABILITA, nombramiento y formadores homologados.'));
  P();

  P('## 5. Hallazgos propuestos (a confirmar en la visita)');
  P('Codificación del RV-SGS-PG-09 Ed. 6, Anexo V.');
  P();
  if (hallCod.length) {
    T(['Código', 'Ítem', 'Hallazgo', 'Qué lo confirma'], hallCod.map(h => [`**${h.codigo}**`, h.item, h.texto, Y(h.confirma)]));
    P('**Para Conclusiones (1.10):**');
    P();
    hallCod.forEach(h => P(`- ${h.item}. ${h.codigo}: ${h.conclusion} (A confirmar en visita.)`));
    P();
  } else {
    P('Con los datos de GesBase no se propone ningún hallazgo.');
    P();
  }

  P('## 6. Seguimiento de la última auditoría');
  if (ultAud) {
    const nc = titulos(ultAud.no_conformidades), pm = titulos(ultAud.puntos_mejora);
    P(`Auditoría de ${f(ultAud.fecha_visita)} según el análisis de GesBase.`);
    P();
    if (nc.length || pm.length) {
      T(['Tipo', 'Hallazgo', 'Estado'], [
        ...nc.map(t => ['No conformidad', t, Y('Verificar')]),
        ...pm.map(t => ['Mejora', t, Y('Verificar')]),
      ]);
    } else P('Sin hallazgos registrados en el análisis.');
    P(Y('Contrastar con el acta firmada: el análisis automático puede contar los hallazgos de otra forma.'));
  } else P(Y('No hay auditorías anteriores en GesBase.'));
  P();

  P('## 7. Puntos a verificar en la visita');
  const puntos = [
    'Mostrar en PREVER el seguimiento del PAS a mes vencido, acción por acción.',
    `Mostrar en PREVER los PIRSC desde ${ultAud ? f(ultAud.fecha_visita) : 'la última auditoría'}, con la fecha de entrada y la de comienzo de la tramitación.`,
    ...licCad.map(l => `Situación de ${nombreMaq(l.m)} (${l.m.matricula}), con la licencia caducada: ¿en gráfico o de baja?`),
    ...(vencidas.length ? [`De las ${vencidas.length} habilitaciones vigiladas vencidas, ¿cuáles se usan en el nombramiento?`] : []),
    ...(agotados.length ? [`Evidencias de las ${pendAgotados} acciones pendientes de los expedientes RV-SGS-PE-16-03 con el plazo agotado.`] : []),
    ...(altasRecientes.length ? ['Fechas de inicio del plan de los agentes de alta reciente con acciones vencidas.'] : []),
    'Registro PAI: ¿algún suceso requería aplicar el RV-SGS-PE-12-01?',
    'Registro de inactividad de más de 30 días y fichas de aplicación de las reincorporaciones.',
    'Gráfico en vigor, actas de validación de personal y material, HABILITA y formadores homologados.',
    'Acceso a PREVER, Seguriteca Gestión y Normativa, DSN, y asistencia a acciones de cultura de seguridad.',
  ];
  puntos.forEach(p => P(`- ${Y(p)}`));
  P();

  P('## 8. Documentación que se pide a la base');
  P(`Lo que ya da GesBase no hace falta pedirlo: se saca de la pantalla indicada. ${Y('Lo resaltado')} hay que pedirlo a la base.`);
  P();
  const SI = (donde: string) => `Sí. ${donde}`;
  const NO = Y('No. Pedir a la base');
  T(['Documento', 'En GesBase'], [
    ['Relación de reconocimientos y reciclajes', `En parte. Licencias en Maquinistas. ${Y('Reconocimientos y reciclajes: pedir a la base')}`],
    ['Copia del gráfico en vigor', NO],
    ['Actas de validación de gráfico de personal de conducción (RV-SGS-PE-07-02)', NO],
    ['Actas de validación de gráfico de material (RV-SGS-PE-07-03)', NO],
    ['Relación de documentación recibida con fecha de recepción, fecha de entrada en vigor, CR, anomalías, nº de agentes y observaciones', NO],
    ['Relación de entrega, individual o colectiva', `En parte. Lectura por maquinista en Documentación reglamentaria. ${Y('Relación de entrega: pedir a la base')}`],
    ['Relación de registro de PAI', NO],
    ['Relación de PIRSC', NO],
    ['Cumplimiento del Plan de Acción (vale con copia del PREVER)', NO],
    ['Relación de personal con las habilitaciones de vehículos y líneas', SI('Certificaciones → Control por maquinista (Exportar Excel)')],
    ['Aplicación RV-SGS-PE-12-01', SI('PE 12.01')],
    ['Aplicación RV-SGS-PE-16-03', SI('PE 16.03')],
    ['Registro de aplicación del procedimiento de inactividad de más de 30 días', SI('Ficha del maquinista → Inactividad +30 d')],
  ]);
  P(`*Generado por GesBase el ${f(d.hoy)}.*`);
  return L.join('\n');
}
