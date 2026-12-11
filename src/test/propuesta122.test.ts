import { describe, it, expect } from 'vitest';
import { construirPropuesta122, nivelPlan, type DatosPropuesta } from '@/lib/auditoria/propuesta122';
import { evaluarPlanAnual } from '@/lib/auditoria/planAnual';
import { markdownToHtml } from '@/utils/exportMarkdownToDoc';

const HOY = new Date('2026-12-11T10:00:00');

function datos(): DatosPropuesta {
  const maq = (id: string, ap: string, activo = true, lic: string | null = '2020-01-01') =>
    ({ id, nombre: 'N', apellidos: ap, matricula: id.toUpperCase(), activo, fecha_licencia_conduccion: lic });
  // e1: plan agotado con 2 de 4 hechas; e2: en curso, 1 de 1 exigible hecha; e3: abierto hace 5 días con 1 vencida
  const bloque = (exp: string, fin: string, hecho: boolean) =>
    ({ expediente_id: exp, actuacion_id: hecho ? 'x' : null, fin_ventana: fin, justificado_traslado: false });
  return {
    base: 'Olabeaga', hoy: HOY,
    maquinistas: [maq('m1', 'Uno'), maq('m2', 'Dos', true, '2016-01-01'), maq('m3', 'Tres'), maq('m4', 'Cuatro', false)],
    certConfigs: [
      { certificacion_id: 'c1', certificacion_nombre: 'Línea 726', certificacion_tipo: 'linea', obligatoria: false, vigilar_vencimiento: true, periodo_inactividad_meses: 12, aviso_dias: 30 },
      { certificacion_id: 'c2', certificacion_nombre: 'Serie 446', certificacion_tipo: 'serie', obligatoria: true, vigilar_vencimiento: false, periodo_inactividad_meses: 12, aviso_dias: 30 },
    ],
    certAsignaciones: [
      { maquinista_id: 'm1', certificacion_id: 'c1', obtenida: true, fecha_ultimo_servicio: '2015-01-01', tipo_renovacion: 'servicio', referencia_renovacion: null },
      { maquinista_id: 'm2', certificacion_id: 'c1', obtenida: true, fecha_ultimo_servicio: '2026-06-01', tipo_renovacion: 'servicio', referencia_renovacion: null },
      { maquinista_id: 'm1', certificacion_id: 'c2', obtenida: true, fecha_ultimo_servicio: null, tipo_renovacion: null, referencia_renovacion: null },
      { maquinista_id: 'm2', certificacion_id: 'c2', obtenida: true, fecha_ultimo_servicio: null, tipo_renovacion: null, referencia_renovacion: null },
    ],
    exp1603: [
      { id: 'e1', maquinista_id: 'm1', fecha_inicio: '2025-01-01' },
      { id: 'e2', maquinista_id: 'm2', fecha_inicio: '2026-06-01' },
      { id: 'e3', maquinista_id: 'm3', fecha_inicio: '2026-12-06' },
    ],
    plan1603: [
      bloque('e1', '2026-01-01', true), bloque('e1', '2026-03-01', true), bloque('e1', '2026-06-01', false), bloque('e1', '2026-10-01', false),
      bloque('e2', '2026-09-01', true), bloque('e2', '2027-05-01', false),
      bloque('e3', '2026-12-08', false), bloque('e3', '2027-06-01', false),
    ],
    exp1201Abiertos: 0, plan1201: [],
    segEspecialesAbiertos: 0,
    planAnual: { porcentaje: 33, cumplen: 1, coberturaDrogas: 10 },
    visitas: [
      { tipo: 'auditoria', fecha_visita: '2025-06-18', titulo: null, resumen: null, no_conformidades: [{ titulo: 'Controles anuales PE 16-03' }], puntos_mejora: [] },
      { tipo: 'visita_seguridad', fecha_visita: '2026-07-20', titulo: null, resumen: null, no_conformidades: [], puntos_mejora: [{ titulo: 'Control mensual DSN' }] },
      { tipo: 'visita_seguridad', fecha_visita: '2025-01-10', titulo: null, resumen: null, no_conformidades: [], puntos_mejora: [] },
    ],
    planesVigilancia: [],
    partesAnio: 5,
    sondeo: { fecha: '2026-12-09', modalidad: 'resumen por maquinista', asignaciones: 1000, lecturas: 908, maquinistasConPendientes: 5, excluidosNoComputa: 1, actuacionesRegistradas: 7 },
    reincorporacionesRegistradas: 0,
  };
}

describe('propuesta de auditoría (lista 122)', () => {
  const md = construirPropuesta122(datos());

  it('calcula el PE 16.03 como el cuadro de cumplimiento', () => {
    // Exigibles: 4 de e1 + 1 de e2 + 1 de e3 = 6; hechas 3 → 50 %
    expect(md).toContain('se han realizado 3 de las 6 acciones exigibles (50 %, Mejorable)');
    expect(md).toContain('| N Uno | 01/10/2026 | 2 de 4 | 2 |');
  });

  it('propone los hallazgos con su código y su ítem', () => {
    expect(md).toContain('| **NC-me1** | 1.8.7 | 1 expediente(s) RV-SGS-PE-16-03 con el plazo agotado y 2 acciones sin realizar.');
    expect(md).toContain('| **PM1** | 1.8.7 | Cumplimiento RV-SGS-PE-16-03 a fecha del 50 %');
    expect(md).toContain('| **NC-me2** | 1.6.4 | 1 agente(s) activo(s) con la licencia caducada');
    expect(md).toContain('| **PM2** | 1.6.6 | 1 habilitaciones vigiladas vencidas en 1 agentes (1 sin servicio desde hace más de 4 años).');
    expect(md).toContain('| **PM3** | 1.6.14 |');
    expect(md).not.toMatch(/1\.7\.7 \| Lectura/);
  });

  it('cuenta solo las visitas desde la última auditoría y su resultado', () => {
    expect(md).toContain('| 20/07/2026 | 1 mejora(s): Control mensual DSN |');
    expect(md).not.toContain('10/01/2025');
    expect(md).toContain('Última auditoría el 18/06/2025: 541 días. Supera los 12 meses.');
  });

  it('avisa del expediente recién abierto con acciones vencidas', () => {
    expect(md).toContain('1 expediente(s) abiertos en los últimos 30 días ya tienen acciones vencidas (Tres)');
  });

  it('marca en amarillo lo que GesBase no comprueba y lo pinta así en el .doc', () => {
    expect(md).toContain('==[PENDIENTE]==');
    const html = markdownToHtml(md);
    expect(html).toContain('<span style="background:#FFFF00;mso-highlight:yellow">[PENDIENTE]</span>');
    expect(html).not.toContain('==');
    expect(html).toContain('<table');
  });

  it('escapa el texto que viene de la base de datos', () => {
    const d = datos();
    d.visitas[1].puntos_mejora = [{ titulo: '<img src=x onerror=alert(1)>' }];
    expect(markdownToHtml(construirPropuesta122(d))).not.toContain('<img');
  });

  it('documentación: sin «Circular» y con lo que da GesBase', () => {
    expect(md).not.toContain('Circular');
    expect(md).toContain('| Aplicación RV-SGS-PE-16-03 | Sí. PE 16.03 |');
    expect(md).toContain('| Relación de PIRSC | ==No. Pedir a la base== |');
  });

  it('umbrales del plan', () => {
    expect([nivelPlan(81), nivelPlan(80), nivelPlan(65), nivelPlan(64.9), nivelPlan(50), nivelPlan(49)])
      .toEqual(['Satisfactorio', 'Aceptable', 'Aceptable', 'Mejorable', 'Mejorable', 'Insuficiente']);
  });
});

describe('plan anual individual', () => {
  it('cuenta cobertura de drogas y cumplimiento como la pantalla de auditoría', () => {
    const r = evaluarPlanAnual(['a', 'b'], ['convencional'],
      [
        { maquinista_id: 'a', tipo: 'registro', red: 'convencional', km_recorridos: 120 },
        { maquinista_id: 'a', tipo: 'acompanamiento', red: 'convencional', km_recorridos: null },
        { maquinista_id: 'a', tipo: 'alcohol', red: null, km_recorridos: null },
        { maquinista_id: 'b', tipo: 'drogas', red: null, km_recorridos: null },
      ], [], new Set());
    expect(r).toEqual({ cumplen: 1, porcentaje: 50, coberturaDrogas: 50 });
  });
});
