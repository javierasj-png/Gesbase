import { describe, it, expect, vi, beforeEach } from 'vitest';

// Maquinista con dos reincorporaciones registradas (una en plazo con ficha, otra tardía sin ficha)
// y una inactividad de 45 días sin aplicación.
const db: Record<string, Record<string, unknown>[]> = {
  maquinistas: [
    { id: 'm1', nombre: 'Ana', apellidos: 'Ruiz Gil', matricula: '1001', base: 'Olabeaga', activo: true, fecha_licencia: '2020-01-01' },
  ],
  bases_conduccion: [{ id: 'b1', nombre: 'Olabeaga', redes: 'convencional' }],
  maquinista_reincorporaciones: [
    { id: 'r1', maquinista_id: 'm1', inactividad_id: null, fecha_ultimo_servicio: '2026-03-01', fecha_reincorporacion: '2026-05-10', motivo: 'Baja médica', fecha_aplicacion: '2026-05-09', medidas: ['documentacion', 'acompanamiento'], responsable: 'J. Alonso', observaciones: null, created_at: '' },
    { id: 'r2', maquinista_id: 'm1', inactividad_id: null, fecha_ultimo_servicio: '2026-08-01', fecha_reincorporacion: '2026-09-15', motivo: 'Vacaciones y permiso', fecha_aplicacion: '2026-09-20', medidas: ['documentacion'], responsable: 'J. Alonso', observaciones: null, created_at: '' },
  ],
  maquinista_reincorporacion_adjuntos: [
    { id: 'a1', reincorporacion_id: 'r1', maquinista_id: 'm1', nombre: 'Ficha aplicación firmada.pdf' },
  ],
  maquinista_inactividades: [
    { id: 'i1', maquinista_id: 'm1', motivo: 'baja_temporal', fecha_inicio: '2026-10-01', fecha_fin: '2026-11-15' },
  ],
};

function query(table: string) {
  let rows = [...(db[table] || [])];
  let single = false;
  const q: any = {
    select: () => q, order: () => q, limit: () => q, not: () => q, is: () => q, or: () => q, neq: () => q, lte: () => q, gte: () => q, lt: () => q, gt: () => q, ilike: () => q,
    in: (col: string, vals: unknown[]) => { rows = rows.filter(r => vals.includes(r[col])); return q; },
    eq: (col: string, v: unknown) => { rows = rows.filter(r => r[col] === v); return q; },
    range: (a: number, b: number) => { rows = rows.slice(a, b + 1); return q; },
    single: () => { single = true; return q; }, maybeSingle: () => { single = true; return q; },
    then: (res: (v: unknown) => unknown) => res({ data: single ? rows[0] ?? null : rows, error: null, count: rows.length }),
  };
  return q;
}
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (t: string) => query(t), rpc: async () => ({ data: null, error: null }), auth: { getUser: async () => ({ data: { user: null } }) } },
}));

const textos: string[] = (globalThis as any).__textos30 = [];
vi.mock('jspdf', async (importOriginal) => {
  const m: any = await importOriginal();
  class Espia extends m.default {
    constructor(...a: any[]) {
      super(...a);
      const t = this.text.bind(this);
      this.text = (s: any, ...r: any[]) => { (globalThis as any).__textos30.push(...(Array.isArray(s) ? s : [s]).map(String)); return t(s, ...r); };
      this.save = (nombre: string) => {
        const dir = process.env.PDF_OUT;
        if (dir) require('fs').writeFileSync(`${dir}/${nombre}`, Buffer.from(this.output('arraybuffer')));
      };
    }
  }
  return { ...m, default: Espia, jsPDF: Espia };
});
beforeEach(() => { textos.length = 0; });

describe('procedimiento de inactividad en los PDF', () => {
  it('el dosier incluye la sección 7 con estado y adjuntos', async () => {
    const { generateDossierPDF } = await import('@/utils/generateDossierPDF');
    await generateDossierPDF('m1');
    const todo = textos.join(' ').replace(/\s+/g, ' ');
    expect(todo).toContain('7. Procedimiento de inactividad (más de 30 días)');
    expect(todo).toContain('Aplicado antes de reincorporarse');
    expect(todo).toContain('Aplicado tras la reincorporación');
    expect(todo).toContain('Ficha aplicación firmada.pdf');
    expect(todo).toContain('Sin ficha adjunta');
    expect(todo).toContain('Sin aplicación registrada');
  });

  it('la auditoría incluye la sección 8 con el resumen', async () => {
    const { generateAuditoriaPDF } = await import('@/utils/generateAuditoriaPDF');
    await generateAuditoriaPDF({ bases: ['Olabeaga'], baseFilter: 'Olabeaga' });
    const todo = textos.join('\n');
    expect(todo).toContain('8. PROCEDIMIENTO DE INACTIVIDAD (MÁS DE 30 DÍAS)');
    expect(todo).toMatch(/Reincorporaciones tras más de 30 días \(últimos 3 años\): 3\./);
    expect(todo).toMatch(/Aplicado antes de reincorporarse: 1 \(33 %\)/);
    expect(todo).toContain('Aplicaciones sin ficha adjunta: 1');
    expect(todo).toContain('Ruiz Gil, Ana');
  });
});
