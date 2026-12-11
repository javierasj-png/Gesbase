import { describe, it, expect } from 'vitest';
import {
  diasAusencia, estadoAplicacion, nombreSeguro,
  type Reincorporacion,
} from '@/lib/inactividad30';

const ficha = (p: Partial<Reincorporacion>): Reincorporacion => ({
  id: 'f', maquinista_id: 'm', fecha_ultimo_servicio: '2026-01-01',
  fecha_reincorporacion: '2026-03-01', motivo: null, fecha_aplicacion: null, medidas: [],
  responsable: null, observaciones: null, created_at: '', ...p,
});
describe('procedimiento inactividad 30 días', () => {
  it('cuenta los días de ausencia', () => {
    expect(diasAusencia('2026-01-01', '2026-01-31')).toBe(30);
    expect(diasAusencia('2026-01-01', '2026-02-01')).toBe(31);
  });

  it('clasifica la aplicación respecto a la reincorporación', () => {
    expect(estadoAplicacion(ficha({}))).toBe('pendiente');
    expect(estadoAplicacion(ficha({ fecha_aplicacion: '2026-03-01' }))).toBe('en_plazo');
    expect(estadoAplicacion(ficha({ fecha_aplicacion: '2026-02-27' }))).toBe('en_plazo');
    expect(estadoAplicacion(ficha({ fecha_aplicacion: '2026-03-02' }))).toBe('tras_reincorporacion');
  });

  it('limpia nombres de archivo', () => {
    expect(nombreSeguro('Ficha aplicación (firmada).pdf')).toBe('Ficha_aplicacion_firmada_.pdf');
  });
});
