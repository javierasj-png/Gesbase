/**
 * Plan de acción anual individual de una base (criterios de vigilancia por maquinista).
 * Mismo cálculo que la columna «Plan Anual» y «Drogas» de Auditoría → Estado de cumplimiento.
 */
export interface ActPlanAnual { maquinista_id: string; tipo: string; red: string | null; km_recorridos: number | string | null }
export interface Act1603Plan { maquinista_id: string; tipo: string; km_recorridos: number | string | null }

export interface ResultadoPlanAnual { cumplen: number; porcentaje: number; coberturaDrogas: number }

export function redesDeBase(redes: string | null | undefined): string[] {
  return redes === 'ambas' ? ['convencional', 'av'] : redes === 'av' ? ['av'] : ['convencional'];
}

export function evaluarPlanAnual(
  maqIds: string[],
  baseRedes: string[],
  planAnualActs: ActPlanAnual[],
  acts1603: Act1603Plan[],
  maqsCon1201Reciente: Set<string>,
): ResultadoPlanAnual {
  const maqsConDrogas = new Set<string>();
  planAnualActs.filter(a => a.tipo === 'drogas').forEach(a => maqsConDrogas.add(a.maquinista_id));
  acts1603.filter(a => a.tipo === 'drogas').forEach(a => maqsConDrogas.add(a.maquinista_id));
  const coberturaDrogas = maqIds.length > 0 ? Math.round((maqsConDrogas.size / maqIds.length) * 100) : 0;

  let cumplen = 0;
  for (const maqId of maqIds) {
    const acompReq = maqsCon1201Reciente.has(maqId) ? 2 : 1;
    const all = [
      ...planAnualActs.filter(a => a.maquinista_id === maqId).map(a => ({ tipo: a.tipo, red: a.red, km: a.km_recorridos ? Number(a.km_recorridos) : 0, src: 'plan' })),
      ...acts1603.filter(a => a.maquinista_id === maqId).map(a => ({ tipo: a.tipo, red: null as string | null, km: a.km_recorridos ? Number(a.km_recorridos) : 0, src: 'pe1603' })),
    ];
    let cumple = true;
    for (const red of baseRedes) {
      const deRed = (tipo: string) => all.filter(a => a.tipo === tipo && (a.red === red || (a.src === 'pe1603' && a.red === null)));
      if (deRed('registro').reduce((s, a) => s + a.km, 0) < 100) cumple = false;
      if (deRed('acompanamiento').length < acompReq) cumple = false;
    }
    if (all.filter(a => a.tipo === 'alcohol').length < 1) cumple = false;
    if (cumple) cumplen++;
  }
  return { cumplen, porcentaje: maqIds.length > 0 ? Math.round((cumplen / maqIds.length) * 100) : 0, coberturaDrogas };
}
