import { describe, it, expect, vi, beforeEach } from 'vitest';

// Base de datos falsa: un sondeo de Olabeaga con seguimiento de documentos y resumen por maquinista,
// y una actuación «No computa» registrada después de subir el sondeo (caso real del usuario).
const F = '2026-11-30';
const db: Record<string, Record<string, unknown>[]> = {
  doc_sondeos: [
    { id: 'agr', fecha_sondeo: F, base_nombre: 'Olabeaga', modo: 'agregado', nombre_archivo: 'docs.xlsx' },
    { id: 'res', fecha_sondeo: F, base_nombre: 'Olabeaga', modo: 'resumen_maquinista', nombre_archivo: 'maq.xlsx' },
  ],
  doc_registros_agregados: [
    { sondeo_id: 'agr', referencia: 'D1', titulo: 'Doc 1', incluidos: 10, recibidos: 5, abiertos: 5, leidos: 30 },
    { sondeo_id: 'agr', referencia: 'D2', titulo: 'Doc 2', incluidos: 0, recibidos: 0, abiertos: 0, leidos: 50 },
  ],
  doc_resumenes_maquinista: [
    { sondeo_id: 'res', matricula: '01', nombre: 'Justificado', incluidos: 10, recibidos: 5, abiertos: 5, leidos: 0, asignados: 20, leidos_total: 0 },
    { sondeo_id: 'res', matricula: '02', nombre: 'Al día', incluidos: 0, recibidos: 0, abiertos: 0, leidos: 80, asignados: 80, leidos_total: 80 },
  ],
  doc_detalle_agente: [],
  doc_actuaciones: [
    { id: 'a1', base_nombre: 'Olabeaga', matricula: '01', nombre: 'Justificado', referencia: null, responsable: 'J', fecha_actuacion: '2026-12-05', fecha_comunicacion: null, canal: null, estado: 'Exclusión del cómputo validada', vigencia_hasta: null, comentario: null, no_computa: true, periodo: F, created_at: '2026-12-05T10:00', updated_at: '', created_by: null, updated_by: null },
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

// jsPDF real, pero guardando los textos escritos y sin descargar el archivo
const textos: string[] = (globalThis as any).__textos = [];
vi.mock('jspdf', async (importOriginal) => {
  const m: any = await importOriginal();
  class Espia extends m.default {
    constructor(...a: any[]) {
      super(...a);
      const t = this.text.bind(this);
      this.text = (s: any, ...r: any[]) => { (globalThis as any).__textos.push(...(Array.isArray(s) ? s : [s]).map(String)); return t(s, ...r); };
      this.save = () => undefined;
    }
  }
  return { ...m, default: Espia, jsPDF: Espia };
});
beforeEach(() => { textos.length = 0; });

describe('informes PDF con «No computa»', () => {
  it('el informe del sondeo resta el justificado: 80 de 80 (100 %)', async () => {
    const { generateSondeoPDF } = await import('@/utils/generateSondeoPDF');
    await generateSondeoPDF({ sondeos: db.doc_sondeos as any, base: 'Olabeaga', fecha: F });
    const todo = textos.join('\n');
    expect(todo).toContain('100,0 %');
    expect(todo).toContain('80 de 80 asignaciones');
    expect(todo).toContain('Justificaciones «No computa»');
    expect(todo).not.toContain('80 de 100 asignaciones');
  });

  it('la auditoría usa los cuatro estados y el mismo ajuste', async () => {
    const { generateAuditoriaPDF } = await import('@/utils/generateAuditoriaPDF');
    await generateAuditoriaPDF({ bases: ['Olabeaga'], baseFilter: 'Olabeaga' });
    const todo = textos.join('\n');
    // Las dos filas del mismo día (seguimiento de documentos y resumen por maquinista) restan al justificado
    expect(todo.match(/100\.0%/g)?.length).toBe(2);
    expect(todo.match(/-20 \(1 maq\.\)/g)?.length).toBe(2);
  });
});

describe('ajusteIndividual', () => {
  it('quita al justificado vigente y deja al resto', async () => {
    const { ajusteIndividual } = await import('@/lib/docReglamentaria/ajusteSondeo');
    const r = ajusteIndividual([
      { matricula: '01', base: 'Olabeaga', asignados: 20, leidos: 0 },
      { matricula: '02', base: 'Olabeaga', asignados: 80, leidos: 72 },
    ], db.doc_actuaciones as any, F);
    expect(r).toEqual({ asignaciones: 80, lecturas: 72, restadas: 20, excluidos: ['01'] });
  });
});
