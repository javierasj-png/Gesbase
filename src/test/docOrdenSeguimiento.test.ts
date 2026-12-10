import { describe, it, expect } from 'vitest';
import { ordenarSeguimiento, type FilaMaquinista } from '@/lib/docReglamentaria/maquinistas';

const fila = (matricula: string, nombre: string, asig: number, leid: number, discrepancia = false): FilaMaquinista => ({
  matricula, nombreArchivo: nombre, baseSondeo: 'Irún', maestro: null,
  resumen: { asignaciones: asig, lecturas: leid }, detalle: null, pendientesDetalle: [], discrepancia,
});
const filas = [fila('6087605', 'MEDEL PASTOR', 183, 140), fila('6077440', 'RETAMAL MARTINEZ', 183, 174), fila('6111041', 'SEXTO GRAJERA', 183, 183), fila('600', 'ÁLVAREZ', 10, 5, true)];
const mats = (f: FilaMaquinista[]) => f.map(x => x.matricula);

describe('ordenar seguimiento por maquinista', () => {
  it('por nombre, ignorando tildes', () => {
    expect(mats(ordenarSeguimiento(filas, 'nombre', 'asc'))).toEqual(['600', '6087605', '6077440', '6111041']);
  });
  it('por % de lectura, de menor a mayor y al revés; discrepancias al final', () => {
    expect(mats(ordenarSeguimiento(filas, 'lectura', 'asc'))).toEqual(['6087605', '6077440', '6111041', '600']);
    expect(mats(ordenarSeguimiento(filas, 'lectura', 'desc'))).toEqual(['6111041', '6077440', '6087605', '600']);
  });
  it('por pendientes', () => {
    expect(mats(ordenarSeguimiento(filas, 'pendientes', 'desc'))[0]).toBe('6087605');
  });
  it('por matrícula', () => {
    expect(mats(ordenarSeguimiento(filas, 'matricula', 'asc'))).toEqual(['600', '6077440', '6087605', '6111041']);
  });
});
