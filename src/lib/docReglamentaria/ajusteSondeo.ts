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
