import { describe, it, expect } from 'vitest';
import {
  diasAusencia, estadoAplicacion, periodosSinFicha, periodosAbiertosLargos, nombreSeguro,
  type Reincorporacion, type PeriodoInactividad,
} from '@/lib/inactividad30';

const ficha = (p: Partial<Reincorporacion>): Reincorporacion => ({
  id: 'f', maquinista_id: 'm', inactividad_id: null, fecha_ultimo_servicio: '2026-01-01',
  fecha_reincorporacion: '2026-03-01', motivo: null, fecha_aplicacion: null, medidas: [],
  responsable: null, observaciones: null, created_at: '', ...p,
});
const periodo = (p: Partial<PeriodoInactividad>): PeriodoInactividad => ({
  id: 'p', maquinista_id: 'm', motivo: 'baja_temporal', fecha_inicio: '2026-01-01', fecha_fin: '2026-03-01', ...p,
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

  it('detecta inactividades de más de 30 días sin ficha', () => {
    const largo = periodo({ id: 'a' });
    const corto = periodo({ id: 'b', fecha_fin: '2026-01-20' });
    const abierto = periodo({ id: 'c', fecha_fin: null });
    expect(periodosSinFicha([largo, corto, abierto], []).map(p => p.id)).toEqual(['a']);
    expect(periodosSinFicha([largo], [ficha({ inactividad_id: 'a' })])).toEqual([]);
    expect(periodosSinFicha([largo], [ficha({ fecha_reincorporacion: '2026-03-01' })])).toEqual([]);
  });

  it('avisa de inactividades abiertas que ya pasan de 30 días', () => {
    const abierto = periodo({ id: 'c', fecha_fin: null, fecha_inicio: '2026-01-01' });
    expect(periodosAbiertosLargos([abierto], new Date('2026-01-25'))).toEqual([]);
    expect(periodosAbiertosLargos([abierto], new Date('2026-02-15')).map(p => p.id)).toEqual(['c']);
  });

  it('limpia nombres de archivo', () => {
    expect(nombreSeguro('Ficha aplicación (firmada).pdf')).toBe('Ficha_aplicacion_firmada_.pdf');
  });
});
