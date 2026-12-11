import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format, parseISO, addMonths, differenceInDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { getCumplimientoRGB } from '@/lib/cumplimientoUmbral';
import {
  diasAusencia, estadoAplicacion, medidaCorta, periodosSinFicha, ESTADO_LABEL, UMBRAL_DIAS,
  type Reincorporacion, type PeriodoInactividad,
} from '@/lib/inactividad30';
import { ajusteAgregado, ajusteIndividual, suma4, type Cuatro4 } from '@/lib/docReglamentaria/ajusteSondeo';
import type { Actuacion, ResumenDesglose } from '@/lib/docReglamentaria/justificaciones';

// Supabase devuelve como máximo 1000 filas por consulta: se pide por páginas.
async function todasFilas<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await q(i, i + 999);
    if (error || !data) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
const porLotes = async <T,>(ids: string[], q: (lote: string[], from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> => {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 100) { const lote = ids.slice(i, i + 100); out.push(...await todasFilas<T>((a, b) => q(lote, a, b))); }
  return out;
};

// ── Renfe colors ──
const MAGENTA: [number, number, number] = [130, 0, 94];
const COOL_GRAY: [number, number, number] = [152, 153, 155];
const WHITE: [number, number, number] = [255, 255, 255];
const DARK: [number, number, number] = [30, 41, 59];
const CARD_BG: [number, number, number] = [248, 250, 252];
const GREEN: [number, number, number] = [34, 197, 94];
const YELLOW: [number, number, number] = [234, 179, 8];
const RED: [number, number, number] = [239, 68, 68];

const MARGIN = 14;
const PAGE_HEADER_H = 16;

const tipoLabels1603: Record<string, string> = {
  acompanamiento: 'Acompañamiento',
  registro: 'Registro',
  alcohol: 'Alcohol',
  drogas: 'Drogas',
};

function calcEstadoCert(
  obtenida: boolean,
  fechaUltimoServicio: string | null,
  vigilar: boolean,
  periodoMeses: number,
  avisoDias: number
): { estado: string; diasRestantes: number | null } {
  if (!obtenida) return { estado: 'Pendiente', diasRestantes: null };
  if (!vigilar) return { estado: 'Obtenida', diasRestantes: null };
  if (!fechaUltimoServicio) return { estado: 'Vencida', diasRestantes: null };
  const venc = addMonths(new Date(fechaUltimoServicio), periodoMeses);
  const dias = differenceInDays(venc, new Date());
  if (dias < 0) return { estado: 'Vencida', diasRestantes: dias };
  if (dias <= avisoDias) return { estado: 'Próxima a vencer', diasRestantes: dias };
  return { estado: 'Vigente', diasRestantes: dias };
}

function addPageHeader(doc: jsPDF, text: string) {
  const pw = doc.internal.pageSize.getWidth();
  doc.setFillColor(...MAGENTA);
  doc.rect(0, 0, pw, PAGE_HEADER_H, 'F');
  doc.setTextColor(...WHITE);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(text, pw / 2, 11, { align: 'center' });
  doc.setTextColor(0, 0, 0);
}

function addFooters(doc: jsPDF, title: string) {
  const pageCount = doc.internal.pages.length - 1;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(...COOL_GRAY);
    doc.text(`${title} — Página ${i} de ${pageCount}`, pw / 2, ph - 8, { align: 'center' });
    doc.text(`Generado: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pw - MARGIN, ph - 8, { align: 'right' });
  }
}

/** Returns the finalY after last autoTable, or the fallback */
function tableEndY(doc: jsPDF, fallback: number): number {
  return (doc as any).lastAutoTable?.finalY ?? fallback;
}

/** Ensures enough vertical space; if not, adds a new page and returns starting Y after header */
function needSpace(doc: jsPDF, currentY: number, needed: number, headerLabel: string): number {
  const ph = doc.internal.pageSize.getHeight();
  if (currentY + needed > ph - 20) {
    doc.addPage();
    addPageHeader(doc, headerLabel);
    return PAGE_HEADER_H + 6;
  }
  return currentY;
}

/** Draws a section title (e.g. "1. CONTROL DE CERTIFICACIONES") */
function sectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...MAGENTA);
  doc.text(title, MARGIN, y);
  return y + 8;
}

/** Draws a base sub-header */
function baseSubHeader(doc: jsPDF, baseNombre: string, y: number): number {
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK);
  doc.text(`Base: ${baseNombre}`, MARGIN, y);
  return y + 5;
}

function emptyNote(doc: jsPDF, text: string, y: number): number {
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(...COOL_GRAY);
  doc.text(text, MARGIN, y + 2);
  return y + 8;
}

interface AuditoriaPDFOptions {
  bases: string[];
  baseFilter: string;
}

export async function generateAuditoriaPDF(options: AuditoriaPDFOptions) {
  const { bases, baseFilter } = options;
  const basesToReport = baseFilter === 'all' ? bases : [baseFilter];

  if (basesToReport.length === 0) throw new Error('No hay bases para reportar');

  // ── Fetch data ──
  const { data: basesConduccion } = await supabase
    .from('bases_conduccion')
    .select('id, nombre, redes')
    .in('nombre', basesToReport);

  const baseIds = (basesConduccion || []).map(b => b.id);

  const { data: baseCertsConfig } = baseIds.length > 0
    ? await supabase.from('base_certificaciones').select('*').in('base_id', baseIds)
    : { data: [] as any[] };

  const { data: allMaquinistas } = await supabase
    .from('maquinistas')
    .select('*')
    .in('base', basesToReport)
    .eq('activo', true)
    .order('base')
    .order('apellidos');

  const maqs = allMaquinistas || [];
  const maqIds = maqs.map(m => m.id);

  const [
    { data: allMaqCerts },
    { data: allExps1603 },
    { data: allExps1201 },
  ] = await Promise.all([
    maqIds.length > 0
      ? supabase.from('maquinista_certificaciones').select('*').in('maquinista_id', maqIds)
      : Promise.resolve({ data: [] as any[] }),
    maqIds.length > 0
      ? supabase.from('expedientes_1603').select('*').in('maquinista_id', maqIds).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    maqIds.length > 0
      ? supabase.from('expedientes_1201').select('*').in('maquinista_id', maqIds).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const exp1603Ids = (allExps1603 || []).map(e => e.id);
  const exp1201Ids = (allExps1201 || []).map(e => e.id);

  const currentYear = new Date().getFullYear();
  const yearStartISO = `${currentYear}-01-01`;
  const yearEndISO = `${currentYear}-12-31`;
  const threeYearsAgoISO = `${currentYear - 3}-01-01`;

  const [
    { data: plans1603 },
    { data: acts1603 },
    { data: plans1201 },
    { data: acts1201 },
    { data: actsPlanAnual },
  ] = await Promise.all([
    exp1603Ids.length > 0
      ? supabase.from('plan_1603').select('*').in('expediente_id', exp1603Ids).order('tipo').order('mes')
      : Promise.resolve({ data: [] as any[] }),
    exp1603Ids.length > 0
      ? supabase.from('actuaciones_1603').select('*').in('expediente_id', exp1603Ids).order('fecha_real')
      : Promise.resolve({ data: [] as any[] }),
    exp1201Ids.length > 0
      ? supabase.from('plan_1201').select('*').in('expediente_id', exp1201Ids).order('dia_desde_origen')
      : Promise.resolve({ data: [] as any[] }),
    exp1201Ids.length > 0
      ? supabase.from('actuaciones_1201').select('*').in('expediente_id', exp1201Ids).order('fecha_real')
      : Promise.resolve({ data: [] as any[] }),
    maqIds.length > 0
      ? supabase.from('actuaciones_plan_anual').select('*').in('maquinista_id', maqIds).eq('anio', currentYear)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  // ── Build PDF ──
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  const baseLabel = baseFilter === 'all' ? 'Todas las bases' : baseFilter;

  // ── PORTADA ──
  doc.setFillColor(...MAGENTA);
  doc.rect(0, 0, pw, 44, 'F');
  doc.setTextColor(...WHITE);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('INFORME DE AUDITORÍA SGS', pw / 2, 16, { align: 'center' });
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Base: ${baseLabel}`, pw / 2, 27, { align: 'center' });
  doc.setFontSize(9);
  doc.text(`Emitido: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: es })}`, pw / 2, 37, { align: 'center' });

  // ══════════════════════════════════════════
  // SECCIÓN 1: CONTROL DE CERTIFICACIONES
  // ══════════════════════════════════════════
  let y = sectionTitle(doc, '1. CONTROL DE CERTIFICACIONES', 56);

  for (const baseNombre of basesToReport) {
    const baseMaqs = maqs.filter(m => m.base === baseNombre);
    if (baseMaqs.length === 0) continue;

    const baseRecord = (basesConduccion || []).find(b => b.nombre === baseNombre);
    const baseCerts = (baseCertsConfig || []).filter((bc: any) => bc.base_id === baseRecord?.id);

    y = needSpace(doc, y, 30, 'Informe Auditoría — Certificaciones');
    y = baseSubHeader(doc, baseNombre, y);

    const certRows = baseMaqs.map(maq => {
      const maqCerts = (allMaqCerts || []).filter((mc: any) => mc.maquinista_id === maq.id);
      let vigentes = 0, proximas = 0, vencidas = 0, pendientes = 0, obtenidas = 0;

      baseCerts.forEach((bc: any) => {
        const asignada = maqCerts.find((mc: any) => mc.certificacion_id === bc.certificacion_id);
        const { estado } = calcEstadoCert(
          asignada?.obtenida ?? false,
          asignada?.fecha_ultimo_servicio || null,
          bc.vigilar_vencimiento ?? false,
          bc.periodo_inactividad_meses ?? 12,
          bc.aviso_dias ?? 90
        );
        if (estado === 'Vigente') vigentes++;
        else if (estado === 'Próxima a vencer') proximas++;
        else if (estado === 'Vencida') vencidas++;
        else if (estado === 'Pendiente') pendientes++;
        else if (estado === 'Obtenida') obtenidas++;
      });

      return [
        `${maq.apellidos}, ${maq.nombre}`,
        maq.matricula,
        String(baseCerts.length),
        String(vigentes + obtenidas),
        String(proximas),
        String(vencidas),
        String(pendientes),
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [['Maquinista', 'Matrícula', 'Total', 'Vigentes', 'Próximas', 'Vencidas', 'Pendientes']],
      body: certRows,
      theme: 'grid',
      headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold', fontSize: 8 },
      styles: { fontSize: 7.5, cellPadding: 2.5, lineColor: COOL_GRAY, lineWidth: 0.5 },
      bodyStyles: { textColor: DARK },
      columnStyles: { 0: { cellWidth: 50 } },
      didParseCell: (data: any) => {
        if (data.section === 'body') {
          if (data.column.index === 5 && Number(data.cell.raw) > 0) {
            data.cell.styles.textColor = RED;
            data.cell.styles.fontStyle = 'bold';
          }
          if (data.column.index === 4 && Number(data.cell.raw) > 0) {
            data.cell.styles.textColor = YELLOW;
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });
    y = tableEndY(doc, y) + 6;
  }

  // ══════════════════════════════════════════
  // SECCIÓN 2: SEGUIMIENTO INDIVIDUAL — PLAN DE ACCIÓN ANUAL
  // (criterios de vigilancia por maquinista, año en curso)
  // ══════════════════════════════════════════
  doc.addPage();
  addPageHeader(doc, `Informe Auditoría — Plan Acción Anual ${currentYear}`);
  y = sectionTitle(doc, `2. SEGUIMIENTO INDIVIDUAL — PLAN DE ACCIÓN ANUAL ${currentYear}`, PAGE_HEADER_H + 8);

  // Pre-calcula maquinistas con PE 12.01 reciente (últimos 3 años) — afecta a nº acompañamientos
  const maqsCon1201Reciente = new Set<string>();
  (allExps1201 || []).forEach((e: any) => {
    if (e.fecha_primer_servicio && e.fecha_primer_servicio >= threeYearsAgoISO) {
      maqsCon1201Reciente.add(e.maquinista_id);
    }
  });

  // PE 16.03 actuaciones del año en curso, indexadas por maquinista
  const acts1603Year = (acts1603 || []).filter((a: any) =>
    a.fecha_real && a.fecha_real >= yearStartISO && a.fecha_real <= yearEndISO
  );
  const exp1603ToMaq = new Map<string, string>();
  (allExps1603 || []).forEach((e: any) => exp1603ToMaq.set(e.id, e.maquinista_id));

  for (const baseNombre of basesToReport) {
    const baseMaqs = maqs.filter(m => m.base === baseNombre);
    if (baseMaqs.length === 0) continue;

    const baseRecord = (basesConduccion || []).find((b: any) => b.nombre === baseNombre);
    const redesBase: ('convencional' | 'av')[] = baseRecord?.redes === 'ambas'
      ? ['convencional', 'av']
      : baseRecord?.redes === 'av' ? ['av'] : ['convencional'];

    y = needSpace(doc, y, 30, `Informe Auditoría — Plan Acción Anual ${currentYear}`);
    y = baseSubHeader(doc, `${baseNombre}  ·  Redes: ${redesBase.map(r => r === 'av' ? 'AV' : 'Convencional').join(' + ')}`, y);

    // Cabecera dinámica según redes
    const head: string[] = ['Maquinista', 'Matrícula'];
    redesBase.forEach(r => {
      const lbl = r === 'av' ? 'AV' : 'Conv.';
      head.push(`Reg. ${lbl}\n(km/100)`);
      head.push(`Acomp. ${lbl}\n(real/req)`);
    });
    head.push('Alcohol\n(≥1)');
    head.push('Drogas\n(nº)');
    head.push('Estado');

    const rows: any[] = [];
    let baseTotalActivos = 0;
    let baseConDrogas = 0;
    let baseCumplen = 0;
    let baseNoCumplen = 0;

    for (const maq of baseMaqs) {
      baseTotalActivos++;
      const actsPlan = (actsPlanAnual || []).filter((a: any) => a.maquinista_id === maq.id);
      const acts1603Maq = acts1603Year.filter((a: any) => exp1603ToMaq.get(a.expediente_id) === maq.id);
      const allActs = [
        ...actsPlan.map((a: any) => ({ ...a, _source: 'plan' as const })),
        ...acts1603Maq.map((a: any) => ({ ...a, red: null, _source: 'pe1603' as const })),
      ];

      const acompReq = maqsCon1201Reciente.has(maq.id) ? 2 : 1;
      const row: any[] = [`${maq.apellidos}, ${maq.nombre}`, maq.matricula];
      let cumpleAll = true;

      for (const red of redesBase) {
        // Registro: km acumulados ≥100 por red (PE 16.03 sin red asignada cuenta para la red)
        const regs = allActs.filter(a => a.tipo === 'registro' && (a.red === red || a._source === 'pe1603'));
        const kmRed = regs.reduce((s, a) => s + (Number(a.km_recorridos) || 0), 0);
        const okReg = kmRed >= 100;
        row.push(`${Math.round(kmRed)}/100`);
        if (!okReg) cumpleAll = false;

        // Acompañamiento
        const acomps = allActs.filter(a => a.tipo === 'acompanamiento' && (a.red === red || a._source === 'pe1603'));
        const okAcomp = acomps.length >= acompReq;
        row.push(`${acomps.length}/${acompReq}`);
        if (!okAcomp) cumpleAll = false;
      }

      // Alcohol (anual, ≥1)
      const alcohols = allActs.filter(a => a.tipo === 'alcohol');
      const okAlc = alcohols.length >= 1;
      row.push(okAlc ? `SÍ (${alcohols.length})` : 'NO (0)');
      if (!okAlc) cumpleAll = false;

      // Drogas (individual; contribuye al 25% base)
      const drogas = allActs.filter(a => a.tipo === 'drogas');
      if (drogas.length > 0) baseConDrogas++;
      row.push(String(drogas.length));

      row.push(cumpleAll ? 'CUMPLE' : 'NO CUMPLE');
      if (cumpleAll) baseCumplen++; else baseNoCumplen++;
      rows.push(row);
    }

    if (rows.length === 0) {
      doc.setFontSize(9);
      doc.setTextColor(...COOL_GRAY);
      doc.text('Sin maquinistas activos en esta base.', MARGIN + 4, y + 4);
      doc.setTextColor(0, 0, 0);
      y += 10;
      continue;
    }

    const colCount = head.length;
    const colStyles: any = { 0: { cellWidth: 42 } };
    for (let i = 2; i < colCount; i++) colStyles[i] = { halign: 'center' };
    colStyles[colCount - 1] = { halign: 'center', fontStyle: 'bold' };

    autoTable(doc, {
      startY: y,
      head: [head],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold', fontSize: 7, halign: 'center' },
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: COOL_GRAY, lineWidth: 0.5 },
      bodyStyles: { textColor: DARK },
      columnStyles: colStyles,
      didParseCell: (data: any) => {
        if (data.section !== 'body') return;
        const raw = String(data.cell.raw ?? '');
        const idx = data.column.index;
        // Estado global
        if (idx === colCount - 1) {
          if (raw === 'CUMPLE') data.cell.styles.textColor = GREEN;
          else if (raw === 'NO CUMPLE') data.cell.styles.textColor = RED;
          return;
        }
        // Alcohol column (penúltima - 1 = colCount - 3) → "NO (0)" en rojo
        if (idx === colCount - 3 && raw.startsWith('NO')) {
          data.cell.styles.textColor = RED;
          data.cell.styles.fontStyle = 'bold';
          return;
        }
        // Registro "X/100" y Acompañamiento "X/Y" → rojo si no cumple
        const m = raw.match(/^(\d+)\/(\d+)$/);
        if (m && idx >= 2 && idx < colCount - 3) {
          if (Number(m[1]) < Number(m[2])) {
            data.cell.styles.textColor = RED;
            data.cell.styles.fontStyle = 'bold';
          } else {
            data.cell.styles.textColor = GREEN;
          }
        }
      },
    });
    y = tableEndY(doc, y) + 4;

    // Resumen de cumplimiento individual a nivel base (igual al Cuadro de Mando)
    const pctCumplen = baseTotalActivos > 0 ? Math.round((baseCumplen / baseTotalActivos) * 100) : 0;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(pctCumplen >= 80 ? GREEN : RED));
    doc.text(
      `Maquinistas que cumplen todos los criterios: ${baseCumplen}/${baseTotalActivos} (${pctCumplen}%)  ·  No cumplen: ${baseNoCumplen}`,
      MARGIN, y
    );
    y += 5;

    // Resumen de cobertura de drogas a nivel base (≥25%)
    const pctDrogas = baseTotalActivos > 0 ? Math.round((baseConDrogas / baseTotalActivos) * 100) : 0;
    const okDrogas = pctDrogas >= 25;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(okDrogas ? GREEN : RED));
    doc.text(
      `Cobertura Control Drogas en la base: ${baseConDrogas}/${baseTotalActivos} (${pctDrogas}%)  ->  ${okDrogas ? 'CUMPLE (>=25%)' : 'NO CUMPLE (req. >=25%)'}`,
      MARGIN, y
    );
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COOL_GRAY);
    doc.setFontSize(7);
    y += 5;
    doc.text(
      `Criterios: Registro >=100 km/red | Acompanamiento 1/ano (2 si PE 12.01 ultimos 3 anos) | Alcohol >=1/ano | Drogas: cobertura base >=25%.`,
      MARGIN, y
    );
    doc.setTextColor(0, 0, 0);
    y += 8;
  }

  // ══════════════════════════════════════════
  // SECCIÓN 3: FICHAS PE 16.03
  // ══════════════════════════════════════════
  doc.addPage();
  addPageHeader(doc, 'Informe Auditoría — PE 16.03');
  y = sectionTitle(doc, '3. FICHAS DE SEGUIMIENTO PE 16.03', PAGE_HEADER_H + 8);


  const exps1603ByBase = basesToReport.map(baseNombre => {
    const baseMaqs = maqs.filter(m => m.base === baseNombre);
    const baseMaqIds = baseMaqs.map(m => m.id);
    const exps = (allExps1603 || []).filter((e: any) => baseMaqIds.includes(e.maquinista_id));
    return { baseNombre, exps, baseMaqs };
  }).filter(b => b.exps.length > 0);

  if (exps1603ByBase.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COOL_GRAY);
    doc.text('No hay expedientes PE 16.03 en las bases seleccionadas.', 20, y + 4);
  }

  for (const { baseNombre, exps, baseMaqs } of exps1603ByBase) {
    y = needSpace(doc, y, 30, 'Informe Auditoría — PE 16.03');
    y = baseSubHeader(doc, baseNombre, y);

    for (const exp of exps) {
      const maq = baseMaqs.find(m => m.id === exp.maquinista_id);
      if (!maq) continue;

      y = needSpace(doc, y, 55, 'Informe Auditoría — PE 16.03');

      // Expediente card
      doc.setFillColor(...CARD_BG);
      doc.roundedRect(MARGIN, y, pw - MARGIN * 2, 18, 2, 2, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...MAGENTA);
      doc.text(`${maq.apellidos}, ${maq.nombre} — Matrícula: ${maq.matricula}`, MARGIN + 4, y + 7);

      const estadoExp = exp.estado === 'abierto' ? 'Abierto' : 'Cerrado';
      doc.setFillColor(...(exp.estado === 'abierto' ? GREEN : COOL_GRAY));
      doc.roundedRect(pw - MARGIN - 34, y + 3, 30, 6, 2, 2, 'F');
      doc.setTextColor(...WHITE);
      doc.setFontSize(7);
      doc.text(estadoExp, pw - MARGIN - 19, y + 7.5, { align: 'center' });

      doc.setTextColor(...DARK);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      const fechaIni = format(parseISO(exp.fecha_inicio), 'dd/MM/yyyy');
      const fechaFin = exp.fecha_fin_prevista ? format(parseISO(exp.fecha_fin_prevista), 'dd/MM/yyyy') : 'N/A';
      doc.text(`Período: ${fechaIni} — ${fechaFin}  |  Tipo: ${exp.tipo === 'nuevo_acceso' ? 'Nuevo Acceso' : 'Reincorporación'}`, MARGIN + 4, y + 14);
      y += 22;

      const expPlan = (plans1603 || []).filter((p: any) => p.expediente_id === exp.id);
      const expActs = (acts1603 || []).filter((a: any) => a.expediente_id === exp.id);

      if (expPlan.length > 0) {
        const cumplidas = expPlan.filter((p: any) => p.actuacion_id).length;
        const pct = Math.round((cumplidas / expPlan.length) * 100);
        const color = getCumplimientoRGB(pct);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...color);
        doc.text(`Cumplimiento: ${pct}% (${cumplidas}/${expPlan.length})`, MARGIN + 4, y);
        y += 4;

        const planRows = expPlan.map((b: any) => {
          const act = expActs.find((a: any) => a.id === b.actuacion_id);
          return [
            tipoLabels1603[b.tipo] || b.tipo,
            b.etiqueta || `Mes ${b.mes}`,
            b.inicio_ventana && b.fin_ventana
              ? `${format(parseISO(b.inicio_ventana), 'dd/MM/yy')} — ${format(parseISO(b.fin_ventana), 'dd/MM/yy')}`
              : '-',
            b.actuacion_id ? 'Cumplida' : 'Pendiente',
            act?.fecha_real ? format(parseISO(act.fecha_real), 'dd/MM/yyyy') : '-',
          ];
        });

        autoTable(doc, {
          startY: y,
          head: [['Tipo', 'Bloque', 'Ventana', 'Estado', 'Fecha Real']],
          body: planRows,
          theme: 'grid',
          headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold', fontSize: 7.5 },
          styles: { fontSize: 7, cellPadding: 2.5, lineColor: COOL_GRAY, lineWidth: 0.5 },
          bodyStyles: { textColor: DARK },
          columnStyles: { 2: { cellWidth: 40 } },
          didParseCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 3) {
              data.cell.styles.textColor = data.cell.raw === 'Cumplida' ? GREEN : RED;
            }
          },
        });
        y = tableEndY(doc, y) + 8;
      } else {
        y += 4;
      }
    }
  }

  // ══════════════════════════════════════════
  // SECCIÓN 4: FICHAS PE 12.01
  // ══════════════════════════════════════════
  doc.addPage();
  addPageHeader(doc, 'Informe Auditoría — PE 12.01');
  y = sectionTitle(doc, '4. FICHAS DE SEGUIMIENTO PE 12.01', PAGE_HEADER_H + 8);

  const exps1201ByBase = basesToReport.map(baseNombre => {
    const baseMaqs = maqs.filter(m => m.base === baseNombre);
    const baseMaqIds = baseMaqs.map(m => m.id);
    const exps = (allExps1201 || []).filter((e: any) => baseMaqIds.includes(e.maquinista_id));
    return { baseNombre, exps, baseMaqs };
  }).filter(b => b.exps.length > 0);

  if (exps1201ByBase.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COOL_GRAY);
    doc.text('No hay expedientes PE 12.01 en las bases seleccionadas.', 20, y + 4);
  }

  for (const { baseNombre, exps, baseMaqs } of exps1201ByBase) {
    y = needSpace(doc, y, 30, 'Informe Auditoría — PE 12.01');
    y = baseSubHeader(doc, baseNombre, y);

    for (const exp of exps) {
      const maq = baseMaqs.find(m => m.id === exp.maquinista_id);
      if (!maq) continue;

      y = needSpace(doc, y, 55, 'Informe Auditoría — PE 12.01');

      // Expediente card
      const cardH = exp.descripcion_suceso ? 22 : 18;
      doc.setFillColor(...CARD_BG);
      doc.roundedRect(MARGIN, y, pw - MARGIN * 2, cardH, 2, 2, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...MAGENTA);
      doc.text(`${maq.apellidos}, ${maq.nombre} — Suceso: ${exp.id_suceso}`, MARGIN + 4, y + 7);

      const estadoExp = exp.estado === 'abierto' ? 'Abierto' : 'Cerrado';
      doc.setFillColor(...(exp.estado === 'abierto' ? GREEN : COOL_GRAY));
      doc.roundedRect(pw - MARGIN - 34, y + 3, 30, 6, 2, 2, 'F');
      doc.setTextColor(...WHITE);
      doc.setFontSize(7);
      doc.text(estadoExp, pw - MARGIN - 19, y + 7.5, { align: 'center' });

      doc.setTextColor(...DARK);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      const primerServ = format(parseISO(exp.fecha_primer_servicio), 'dd/MM/yyyy');
      const finPrev = exp.fecha_fin_prevista ? format(parseISO(exp.fecha_fin_prevista), 'dd/MM/yyyy') : 'N/A';
      doc.text(`Primer servicio: ${primerServ}  |  Fin previsto: ${finPrev}`, MARGIN + 4, y + 14);
      if (exp.descripcion_suceso) {
        doc.text(`Descripción: ${exp.descripcion_suceso.substring(0, 90)}`, MARGIN + 4, y + 19);
      }
      y += cardH + 4;

      const expPlan = (plans1201 || []).filter((p: any) => p.expediente_id === exp.id);
      const expActs = (acts1201 || []).filter((a: any) => a.expediente_id === exp.id);

      if (expPlan.length > 0) {
        const bloquesQueProceden = expPlan.filter((p: any) => p.estado !== 'no_procede').length;
        const realizados = expPlan.filter((p: any) => p.actuacion_id && p.estado !== 'no_procede').length;
        const pct = bloquesQueProceden > 0 ? Math.round((realizados / bloquesQueProceden) * 100) : 0;
        const color = getCumplimientoRGB(pct);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...color);
        doc.text(`Cumplimiento: ${pct}% (${realizados}/${bloquesQueProceden})`, MARGIN + 4, y);
        y += 4;

        const planRows = expPlan.map((b: any) => {
          const act = expActs.find((a: any) => a.id === b.actuacion_id);
          let estado = b.estado as string;
          if (estado === 'no_procede') estado = 'No planificar';
          else if (b.actuacion_id) estado = 'Realizado';
          else estado = 'Pendiente';

          return [
            b.tipo === 'acompanamiento' ? 'Acompañamiento' : 'Registro',
            b.etiqueta,
            b.fecha_objetivo ? format(parseISO(b.fecha_objetivo), 'dd/MM/yyyy') : '-',
            estado,
            act?.fecha_real ? format(parseISO(act.fecha_real), 'dd/MM/yyyy') : '-',
            act?.resultado || '-',
          ];
        });

        autoTable(doc, {
          startY: y,
          head: [['Tipo', 'Hito', 'Fecha Objetivo', 'Estado', 'Fecha Real', 'Resultado']],
          body: planRows,
          theme: 'grid',
          headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold', fontSize: 7.5 },
          styles: { fontSize: 7, cellPadding: 2.5, lineColor: COOL_GRAY, lineWidth: 0.5 },
          bodyStyles: { textColor: DARK },
          didParseCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 3) {
              const val = data.cell.raw as string;
              if (val === 'Realizado') data.cell.styles.textColor = GREEN;
              else if (val === 'Pendiente') data.cell.styles.textColor = RED;
              else data.cell.styles.textColor = COOL_GRAY;
            }
          },
        });
        y = tableEndY(doc, y) + 8;
      } else {
        y += 4;
      }
    }
  }

  const fmt = (d?: string | null) => (d ? format(parseISO(d), 'dd/MM/yy') : '-');
  const tableStyle = {
    theme: 'grid' as const,
    headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold' as const, fontSize: 7.5 },
    styles: { fontSize: 6.8, cellPadding: 2, lineColor: COOL_GRAY, lineWidth: 0.4 },
    bodyStyles: { textColor: DARK },
  };
  const maqMapVig = new Map(maqs.map((m: any) => [m.id, m]));

  // ── SECCIÓN 5: SEGUIMIENTOS ESPECIALES ──
  const maqIdsAll = maqs.map((m: any) => m.id);
  const { data: segs } = maqIdsAll.length
    ? await supabase.from('seguimientos_especiales').select('*').in('maquinista_id', maqIdsAll)
        .gte('fecha_inicio', threeYearsAgoISO).order('fecha_inicio', { ascending: false })
    : { data: [] as any[] };
  const segList = (segs as any[]) || [];
  const segIds = segList.map((s) => s.id);
  const { data: segPlan } = segIds.length
    ? await supabase.from('plan_seguimiento_especial').select('*').in('seguimiento_id', segIds)
    : { data: [] as any[] };
  const segPlanList = (segPlan as any[]) || [];

  doc.addPage();
  addPageHeader(doc, 'Informe de Auditoría SGS');
  y = sectionTitle(doc, '5. SEGUIMIENTOS ESPECIALES', PAGE_HEADER_H + 8);
  if (segList.length === 0) y = emptyNote(doc, 'Sin seguimientos especiales registrados en el periodo.', y);
  for (const baseNombre of basesToReport) {
    const lista = segList.filter((s) => (maqMapVig.get(s.maquinista_id) as any)?.base === baseNombre);
    if (lista.length === 0) continue;
    y = needSpace(doc, y, 22, 'Informe de Auditoría SGS');
    y = baseSubHeader(doc, baseNombre, y) + 1;
    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [['Maquinista', 'Motivo', 'Inicio', 'Fin', 'PREVER', 'Estado', 'Acciones', 'Email']],
      body: lista.map((s) => {
        const m: any = maqMapVig.get(s.maquinista_id);
        const acc = segPlanList.filter((p) => p.seguimiento_id === s.id);
        const real = acc.filter((p) => p.fecha_real || p.estado === 'realizada').length;
        return [
          m ? `${m.apellidos}, ${m.nombre}` : '-',
          s.motivo,
          fmt(s.fecha_inicio),
          fmt(s.fecha_fin),
          s.indice_prever != null ? String(s.indice_prever) : '-',
          s.estado,
          `${real}/${acc.length}`,
          s.email_enviado_at ? fmt(s.email_enviado_at.slice(0, 10)) : '-',
        ];
      }),
    });
    y = tableEndY(doc, y) + 6;
  }

  // ── SECCIÓN 6: DOCUMENTACIÓN REGLAMENTARIA (SONDEOS Y CONTROL DOCUMENTAL) ──
  const { data: sondeos } = await supabase.from('doc_sondeos').select('*')
    .in('base_nombre', basesToReport).order('fecha_sondeo', { ascending: false });
  const sondeoList = (sondeos as any[]) || [];
  const sIds = sondeoList.map((s) => s.id);
  const [agrList, resList, detList, actList] = await Promise.all([
    porLotes<any>(sIds, (l, a, b) => supabase.from('doc_registros_agregados').select('sondeo_id, incluidos, recibidos, abiertos, leidos').in('sondeo_id', l).range(a, b)),
    porLotes<any>(sIds, (l, a, b) => supabase.from('doc_resumenes_maquinista').select('sondeo_id, matricula, nombre, asignados, leidos_total, incluidos, recibidos, abiertos, leidos').in('sondeo_id', l).range(a, b)),
    porLotes<any>(sIds, (l, a, b) => supabase.from('doc_detalle_agente').select('sondeo_id, matricula, estado').in('sondeo_id', l).range(a, b)),
    todasFilas<Actuacion>((a, b) => (supabase.from('doc_actuaciones') as any).select('*').in('base_nombre', basesToReport).order('fecha_actuacion', { ascending: false }).range(a, b)),
  ]);
  const agrDe = new Map<string, any[]>(); for (const x of agrList) (agrDe.get(x.sondeo_id) || agrDe.set(x.sondeo_id, []).get(x.sondeo_id)!).push(x);
  const resDe = new Map<string, any[]>(); for (const x of resList) (resDe.get(x.sondeo_id) || resDe.set(x.sondeo_id, []).get(x.sondeo_id)!).push(x);
  const detDe = new Map<string, any[]>(); for (const x of detList) (detDe.get(x.sondeo_id) || detDe.set(x.sondeo_id, []).get(x.sondeo_id)!).push(x);
  /** [leídas, asignaciones, nota «No computa»]. Mismo cálculo que la pantalla de consulta de sondeos. */
  const ratio = (s: any): [number, number, string] => {
    if (s.modo === 'agregado') {
      const r = agrDe.get(s.id) || [];
      const orig = r.reduce<Cuatro4>((t, x) => [t[0] + (x.incluidos || 0), t[1] + (x.recibidos || 0), t[2] + (x.abiertos || 0), t[3] + (x.leidos || 0)], [0, 0, 0, 0]);
      const resumen = sondeoList.find((o) => o.modo === 'resumen_maquinista' && o.base_nombre === s.base_nombre && o.fecha_sondeo === s.fecha_sondeo);
      const desglose: ResumenDesglose[] | null = resumen ? (resDe.get(resumen.id) || []).map((x) => ({ ...x, base: s.base_nombre })) : null;
      const aj = ajusteAgregado(orig, desglose, actList, s.fecha_sondeo, [s.base_nombre]);
      const ex = aj.ajuste?.excluidos.length || 0;
      const notaNC = ex ? `-${aj.ajuste!.asignacionesRestadas} (${ex} maq.)` : aj.justificadosSinResumen.length ? 'Sin resumen: no se resta' : '-';
      return [aj.final[3], suma4(aj.final), notaNC];
    }
    // Datos por maquinista: se quitan los justificados vigentes, igual que en la pantalla
    const filas = s.modo === 'resumen_maquinista'
      ? (resDe.get(s.id) || []).map((x) => ({ matricula: x.matricula, base: s.base_nombre, asignados: x.asignados || 0, leidos: x.leidos_total || 0 }))
      : (detDe.get(s.id) || []).map((x) => ({ matricula: x.matricula, base: s.base_nombre, asignados: 1, leidos: x.estado === 'leido' ? 1 : 0 }));
    const aj = ajusteIndividual(filas, actList, s.fecha_sondeo);
    return [aj.lecturas, aj.asignaciones, aj.excluidos.length ? `-${aj.restadas} (${aj.excluidos.length} maq.)` : '-'];
  };
  const modoLabel: Record<string, string> = { agregado: 'Seguimiento docs', resumen_maquinista: 'Resumen maquinistas', detalle_agente: 'Detalle por agente' };

  doc.addPage();
  addPageHeader(doc, 'Informe de Auditoría SGS');
  y = sectionTitle(doc, '6. DOCUMENTACIÓN REGLAMENTARIA — SONDEOS Y CONTROL DOCUMENTAL', PAGE_HEADER_H + 8);
  if (sondeoList.length === 0 && actList.length === 0) y = emptyNote(doc, 'Sin sondeos ni actuaciones de control documental registrados.', y);
  for (const baseNombre of basesToReport) {
    const sb = sondeoList.filter((s) => s.base_nombre === baseNombre);
    const ab = actList.filter((a) => a.base_nombre === baseNombre);
    if (sb.length === 0 && ab.length === 0) continue;
    y = needSpace(doc, y, 22, 'Informe de Auditoría SGS');
    y = baseSubHeader(doc, baseNombre, y) + 1;
    if (sb.length) {
      autoTable(doc, {
        ...tableStyle,
        startY: y,
        head: [['Fecha sondeo', 'Tipo de datos', 'Asignaciones', 'Leídas', 'Pendientes', '% lectura', 'No computa', 'Archivo']],
        body: sb.map((s) => {
          const [l, t, nc] = ratio(s);
          return [fmt(s.fecha_sondeo), modoLabel[s.modo] || s.modo, t ? String(t) : 'Sin datos', t ? String(l) : '-',
            t ? String(t - l) : '-', t ? `${((l / t) * 100).toFixed(1)}%` : 'Sin datos', nc, s.nombre_archivo || '-'];
        }),
      });
      y = tableEndY(doc, y) + 5;
    }
    y = needSpace(doc, y, 16, 'Informe de Auditoría SGS');
    doc.setFontSize(8.5); doc.setFont('helvetica', 'bold'); doc.setTextColor(...DARK);
    doc.text('Control documental — actuaciones y justificaciones', MARGIN, y);
    y += 2;
    if (ab.length === 0) { y = emptyNote(doc, 'Sin actuaciones registradas.', y + 3); continue; }
    autoTable(doc, {
      ...tableStyle,
      startY: y + 1,
      head: [['Fecha', 'Maquinista', 'Documento', 'Responsable', 'Estado', 'Comunicación', 'No computa']],
      body: ab.map((a) => [
        fmt(a.fecha_actuacion),
        [a.matricula, a.nombre].filter(Boolean).join(' · ') || '-',
        a.referencia || '-',
        a.responsable,
        a.estado,
        a.fecha_comunicacion ? `${fmt(a.fecha_comunicacion)} · ${a.canal || ''}` : '-',
        a.no_computa ? `Sí${a.vigencia_hasta ? ` (hasta ${fmt(a.vigencia_hasta)})` : ''}` : 'No',
      ]),
    });
    y = tableEndY(doc, y) + 6;
  }

  // ── SECCIÓN 7: PLANES ESPECÍFICOS DE VIGILANCIA Y CAMPAÑAS ──
  const [{ data: planesVig }, { data: tiposVig }] = await Promise.all([
    supabase
      .from('planes_vigilancia')
      .select('*')
      .in('base', basesToReport)
      .lte('fecha_inicio', yearEndISO)
      .gte('fecha_fin', threeYearsAgoISO)
      .order('fecha_inicio', { ascending: false }),
    supabase.from('tipos_accion_vigilancia').select('id, nombre'),
  ]);

  const planesList = (planesVig as any[]) || [];
  const planIds = planesList.map((p) => p.id);
  const { data: accionesVig } = planIds.length
    ? await supabase.from('planes_vigilancia_acciones').select('*').in('plan_id', planIds).order('fecha_prevista')
    : { data: [] as any[] };
  const accionesList = (accionesVig as any[]) || [];
  const tipoVigMap = new Map(((tiposVig as any[]) || []).map((t) => [t.id, t.nombre]));

  doc.addPage();
  addPageHeader(doc, 'Informe de Auditoría SGS');
  y = sectionTitle(doc, '7. PLANES ESPECÍFICOS DE VIGILANCIA Y CAMPAÑAS', PAGE_HEADER_H + 8);
  if (planesList.length === 0) {
    y = emptyNote(doc, 'Sin planes específicos ni campañas registrados en el periodo.', y);
  }
  if (planesList.length > 0) {

    for (const baseNombre of basesToReport) {
      const planesBase = planesList.filter((p) => p.base === baseNombre);
      if (planesBase.length === 0) continue;

      y = needSpace(doc, y, 22, 'Informe de Auditoría SGS');
      y = baseSubHeader(doc, baseNombre, y) + 1;

      // Resumen de planes de la base
      const resumenRows = planesBase.map((p) => {
        const accs = accionesList.filter((a) => a.plan_id === p.id);
        const realizadas = accs.filter((a) => a.estado === 'realizada').length;
        const noRealizadas = accs.filter((a) => a.estado === 'no_realizada').length;
        const noConformes = accs.filter((a) => a.resultado === 'no_conforme').length;
        const comunicadas = accs.filter((a) => a.resultado === 'no_conforme' && a.comunicada).length;
        const pct = accs.length > 0 ? Math.round((realizadas / accs.length) * 100) : 0;
        return [
          p.nombre,
          p.categoria === 'especifico' ? 'Específico' : 'Campaña',
          `${format(parseISO(p.fecha_inicio), 'dd/MM/yy')}–${format(parseISO(p.fecha_fin), 'dd/MM/yy')}`,
          p.estado,
          `${realizadas}/${accs.length} (${pct}%)`,
          String(noRealizadas),
          `${noConformes} (${comunicadas} com.)`,
        ];
      });

      autoTable(doc, {
        startY: y,
        head: [['Plan', 'Tipo', 'Periodo', 'Estado', 'Cumplimiento', 'No realizadas', 'No conformidades']],
        body: resumenRows,
        theme: 'grid',
        headStyles: { fillColor: MAGENTA, textColor: WHITE, fontStyle: 'bold', fontSize: 7.5 },
        styles: { fontSize: 7, cellPadding: 2.2, lineColor: COOL_GRAY, lineWidth: 0.5 },
        bodyStyles: { textColor: DARK },
      });
      y = tableEndY(doc, y) + 6;

      // Detalle de seguimiento por plan
      for (const p of planesBase) {
        const accs = accionesList.filter((a) => a.plan_id === p.id);
        if (accs.length === 0) continue;

        y = needSpace(doc, y, 26, 'Informe de Auditoría SGS');
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...DARK);
        doc.text(`${p.nombre} — seguimiento`, MARGIN, y);
        y += 3;

        const detalleRows = accs.map((a) => {
          const m: any = maqMapVig.get(a.maquinista_id);
          return [
            m ? `${m.apellidos}, ${m.nombre}` : '-',
            a.tipo_accion_libre || tipoVigMap.get(a.tipo_accion) || a.tipo_accion,
            format(parseISO(a.fecha_prevista), 'dd/MM/yy'),
            a.fecha_real ? format(parseISO(a.fecha_real), 'dd/MM/yy') : '-',
            a.estado === 'realizada' ? 'Realizada' : a.estado === 'no_realizada' ? 'No realizada' : 'Pendiente',
            a.resultado === 'conforme' ? 'Conforme' : a.resultado === 'no_conforme' ? 'No conforme' : '-',
            a.resultado === 'no_conforme' ? (a.comunicada ? 'Sí' : 'No') : '-',
          ];
        });

        autoTable(doc, {
          startY: y + 2,
          head: [['Maquinista', 'Acción', 'Prevista', 'Real', 'Estado', 'Resultado', 'Comunicada']],
          body: detalleRows,
          theme: 'grid',
          headStyles: { fillColor: COOL_GRAY, textColor: WHITE, fontStyle: 'bold', fontSize: 7 },
          styles: { fontSize: 6.8, cellPadding: 2, lineColor: COOL_GRAY, lineWidth: 0.4 },
          bodyStyles: { textColor: DARK },
          didParseCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 4) {
              const v = data.cell.raw as string;
              if (v === 'Realizada') data.cell.styles.textColor = GREEN;
              else if (v === 'No realizada') data.cell.styles.textColor = RED;
              else data.cell.styles.textColor = YELLOW;
            }
            if (data.section === 'body' && data.column.index === 5) {
              const v = data.cell.raw as string;
              if (v === 'Conforme') data.cell.styles.textColor = GREEN;
              else if (v === 'No conforme') data.cell.styles.textColor = RED;
            }
          },
        });
        y = tableEndY(doc, y) + 6;
      }
    }
  }

  // ── SECCIÓN 8: PROCEDIMIENTO DE INACTIVIDAD (> 30 DÍAS) ──
  {
    const sb = supabase as any;
    const lotes = (ids: string[], n = 200) => Array.from({ length: Math.ceil(ids.length / n) }, (_, i) => ids.slice(i * n, i * n + n));
    const fichas: Reincorporacion[] = [];
    const adjs: { reincorporacion_id: string }[] = [];
    const periodos: PeriodoInactividad[] = [];
    for (const ids of lotes(maqIdsAll)) {
      const [{ data: fr }, { data: ar }, { data: pr }] = await Promise.all([
        sb.from('maquinista_reincorporaciones').select('*').in('maquinista_id', ids).gte('fecha_reincorporacion', threeYearsAgoISO),
        sb.from('maquinista_reincorporacion_adjuntos').select('reincorporacion_id').in('maquinista_id', ids),
        sb.from('maquinista_inactividades').select('id, maquinista_id, motivo, fecha_inicio, fecha_fin').in('maquinista_id', ids).gte('fecha_inicio', threeYearsAgoISO),
      ]);
      fichas.push(...((fr || []) as Reincorporacion[]));
      adjs.push(...((ar || []) as { reincorporacion_id: string }[]));
      periodos.push(...((pr || []) as PeriodoInactividad[]));
    }
    const nAdj = new Map<string, number>();
    for (const a of adjs) nAdj.set(a.reincorporacion_id, (nAdj.get(a.reincorporacion_id) || 0) + 1);
    const sinFicha = periodosSinFicha(periodos, fichas);

    const LABEL = 'Informe de Auditoría SGS';
    doc.addPage();
    addPageHeader(doc, LABEL);
    y = sectionTitle(doc, `8. PROCEDIMIENTO DE INACTIVIDAD (MÁS DE ${UMBRAL_DIAS} DÍAS)`, PAGE_HEADER_H + 8);

    const enPlazo = fichas.filter(f => estadoAplicacion(f) === 'en_plazo').length;
    const tarde = fichas.filter(f => estadoAplicacion(f) === 'tras_reincorporacion').length;
    const sinAplicar = fichas.filter(f => estadoAplicacion(f) === 'pendiente').length + sinFicha.length;
    const sinAdjunto = fichas.filter(f => !nAdj.get(f.id)).length;
    const total = fichas.length + sinFicha.length;
    doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...DARK);
    const resumen = total
      ? `Reincorporaciones tras más de ${UMBRAL_DIAS} días (últimos 3 años): ${total}. Aplicado antes de reincorporarse: ${enPlazo} (${Math.round((enPlazo / total) * 100)} %). ` +
        `Tras la reincorporación: ${tarde}. Sin aplicar: ${sinAplicar}. Aplicaciones sin ficha adjunta: ${sinAdjunto}.`
      : '';
    if (resumen) {
      const lineas = doc.splitTextToSize(resumen, doc.internal.pageSize.getWidth() - MARGIN * 2);
      doc.text(lineas, MARGIN, y);
      y += lineas.length * 4 + 3;
    } else {
      y = emptyNote(doc, 'Sin reincorporaciones tras inactividad de más de 30 días en el periodo.', y);
    }

    for (const baseNombre of basesToReport) {
      const deBase = (id: string) => (maqMapVig.get(id) as any)?.base === baseNombre;
      const fb = fichas.filter(f => deBase(f.maquinista_id));
      const pb = sinFicha.filter(p => deBase(p.maquinista_id));
      if (!fb.length && !pb.length) continue;
      y = needSpace(doc, y, 22, LABEL);
      y = baseSubHeader(doc, baseNombre, y) + 1;
      const nombre = (id: string) => { const m: any = maqMapVig.get(id); return m ? `${m.apellidos}, ${m.nombre}` : '-'; };
      const filas = [
        ...fb.map(r => [
          nombre(r.maquinista_id),
          `${fmt(r.fecha_ultimo_servicio)} - ${fmt(r.fecha_reincorporacion)}`,
          String(diasAusencia(r.fecha_ultimo_servicio, r.fecha_reincorporacion)),
          fmt(r.fecha_aplicacion),
          ESTADO_LABEL[estadoAplicacion(r)],
          (r.medidas || []).map(medidaCorta).join(', ') || '-',
          r.responsable || '-',
          nAdj.get(r.id) ? `Sí (${nAdj.get(r.id)})` : 'No',
        ]),
        ...pb.map(p => [
          nombre(p.maquinista_id),
          `${fmt(p.fecha_inicio)} - ${fmt(p.fecha_fin)}`,
          String(diasAusencia(p.fecha_inicio, p.fecha_fin!)),
          '-',
          'Sin aplicación registrada',
          '-', '-', 'No',
        ]),
      ].sort((a, b) => a[0].localeCompare(b[0], 'es'));
      autoTable(doc, {
        ...tableStyle,
        startY: y,
        head: [['Maquinista', 'Ausencia', 'Días', 'Aplicación', 'Estado', 'Medidas', 'Responsable', 'Ficha']],
        body: filas,
        bodyStyles: { textColor: DARK },
        columnStyles: { 2: { halign: 'center' }, 7: { halign: 'center' } },
        didParseCell: (data: any) => {
          if (data.section !== 'body') return;
          const v = String(data.cell.raw);
          if (data.column.index === 4) {
            data.cell.styles.textColor = v === ESTADO_LABEL.en_plazo ? GREEN : v === ESTADO_LABEL.tras_reincorporacion ? YELLOW : RED;
          }
          if (data.column.index === 7 && v === 'No') data.cell.styles.textColor = RED;
        },
      });
      y = tableEndY(doc, y) + 6;
    }
  }

  // ── Footers ──
  addFooters(doc, 'Informe Auditoría SGS');

  // ── Save ──
  const filename = `Auditoria_SGS_${baseFilter === 'all' ? 'Global' : baseFilter}_${format(new Date(), 'yyyyMMdd')}.pdf`;
  doc.save(filename);
}
