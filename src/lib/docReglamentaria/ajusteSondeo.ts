import { ajustar, justificacionPara, type Actuacion, type Ajuste, type ResumenDesglose } from './justificaciones';

export type Cuatro4 = [number, number, number, number];

export interface AjusteSondeo {
  /** Incluido, recibido, abierto y leído tal como vienen del archivo */
  original: Cuatro4;
  /** Los mismos recuentos tras restar los «No computa» vigentes */
  final: Cuatro4;
  ajuste: Ajuste | null;
  /** Justificados vigentes que no se pueden restar porque no hay resumen por maquinista ese día */
  justificadosSinResumen: string[];
}

/**
 * Mismo cálculo que la pantalla «Consulta de sondeos guardados» para un sondeo de
 * seguimiento de documentos: resta las asignaciones de los maquinistas con una
 * actuación «No computa» vigente, usando el resumen por maquinista del mismo día.
 * `resumenes` = null cuando ese día y base no hay resumen por maquinista.
 */
export function ajusteAgregado(original: Cuatro4, resumenes: ResumenDesglose[] | null, acts: Actuacion[], fecha: string, bases: string[]): AjusteSondeo {
  if (resumenes) {
    const a = ajustar(original, resumenes, acts, fecha);
    return { original, final: a.excluidos.length ? a.n : original, ajuste: a, justificadosSinResumen: [] };
  }
  const sin = [...new Set(acts
    .filter(a => bases.includes(a.base_nombre) && a.matricula && justificacionPara([a], a.matricula, fecha))
    .map(a => a.matricula!))];
  return { original, final: original, ajuste: null, justificadosSinResumen: sin };
}

export const suma4 = (n: Cuatro4) => n[0] + n[1] + n[2] + n[3];

export interface FilaIndividual { matricula: string; base: string; asignados: number; leidos: number }
export interface AjusteIndividual { asignaciones: number; lecturas: number; restadas: number; excluidos: string[] }

/**
 * Para los datos por maquinista (resumen o detalle): quita a los maquinistas con
 * justificación «No computa» vigente en ese sondeo. Aquí no hace falta desglose:
 * cada fila ya dice a quién pertenece.
 */
export function ajusteIndividual(filas: FilaIndividual[], acts: Actuacion[], fecha: string): AjusteIndividual {
  const excluidos = new Set<string>();
  let asignaciones = 0, lecturas = 0, restadas = 0;
  for (const f of filas) {
    if (justificacionPara(acts, f.matricula, fecha, f.base)) { excluidos.add(f.matricula.trim()); restadas += f.asignados; continue; }
    asignaciones += f.asignados; lecturas += f.leidos;
  }
  return { asignaciones, lecturas, restadas, excluidos: [...excluidos] };
}
