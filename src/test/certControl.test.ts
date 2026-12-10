import { describe, it, expect } from 'vitest';
import { construirControl, filtrarControl, FILTROS_INICIALES } from '@/lib/certificaciones/control';

const hoy = new Date('2026-12-09');
const maqs = [{ id: 'm1', nombre: 'Ana', apellidos: 'Ruiz', matricula: '01' }, { id: 'm2', nombre: 'Luis', apellidos: 'Gil', matricula: '02' }];
const configs = [
  { certificacion_id: 'c12', certificacion_nombre: 'S-447', certificacion_tipo: 'vehiculo', obligatoria: true, vigilar_vencimiento: true, periodo_inactividad_meses: 12, aviso_dias: 30 },
  { certificacion_id: 'c6', certificacion_nombre: 'Línea Irún', certificacion_tipo: 'linea', obligatoria: false, vigilar_vencimiento: true, periodo_inactividad_meses: 6, aviso_dias: 30 },
];
const asig = [
  { maquinista_id: 'm1', certificacion_id: 'c12', obtenida: true, fecha_ultimo_servicio: '2026-03-01', tipo_renovacion: 'servicio', referencia_renovacion: 'T-123' },
  { maquinista_id: 'm2', certificacion_id: 'c12', obtenida: true, fecha_ultimo_servicio: '2025-11-01', tipo_renovacion: 'asesoramiento', referencia_renovacion: null },
  { maquinista_id: 'm1', certificacion_id: 'c6', obtenida: true, fecha_ultimo_servicio: '2026-11-20', tipo_renovacion: 'servicio', referencia_renovacion: null },
];
const filas = construirControl(maqs, configs, asig, hoy);

describe('control de certificaciones', () => {
  it('calcula estado y vencimiento', () => {
    expect(filas.find(f => f.maquinistaId === 'm2' && f.certificacionId === 'c12')).toMatchObject({ estado: 'Vencida', vencimiento: '2026-11-01' });
    expect(filas.find(f => f.maquinistaId === 'm1' && f.certificacionId === 'c12')).toMatchObject({ estado: 'Vigente', vencimiento: '2027-03-01' });
    expect(filas.find(f => f.maquinistaId === 'm2' && f.certificacionId === 'c6')?.estado).toBe('Sin obtener');
  });
  it('filtra las vigiladas a 12 meses', () => {
    expect(filtrarControl(filas, { ...FILTROS_INICIALES, periodo: '12' }, hoy).map(f => f.matricula).sort()).toEqual(['01', '02']);
  });
  it('filtra por renovación por servicio o formación', () => {
    expect(filtrarControl(filas, { ...FILTROS_INICIALES, renovacion: 'asesoramiento' }, hoy).map(f => f.matricula)).toEqual(['02']);
    expect(filtrarControl(filas, { ...FILTROS_INICIALES, renovacion: 'servicio' }, hoy)).toHaveLength(2);
  });
  it('filtra por renovadas en los últimos 12 meses y por año', () => {
    expect(filtrarControl(filas, { ...FILTROS_INICIALES, renovadaEn: '12m' }, hoy)).toHaveLength(2);
    expect(filtrarControl(filas, { ...FILTROS_INICIALES, renovadaEn: '2025' }, hoy).map(f => f.matricula)).toEqual(['02']);
  });
  it('por defecto oculta las no obtenidas', () => {
    expect(filtrarControl(filas, FILTROS_INICIALES, hoy).some(f => f.estado === 'Sin obtener')).toBe(false);
  });
});

describe('ordenar el control de certificaciones', async () => {
  const { ordenarControl } = await import('@/lib/certificaciones/control');
  const obtenidas = filtrarControl(filas, FILTROS_INICIALES, hoy);
  it('por maquinista', () => {
    expect(ordenarControl(obtenidas, 'maquinista', 'asc').map(f => f.nombre)).toEqual(['Gil, Luis', 'Ruiz, Ana', 'Ruiz, Ana']);
  });
  it('por días que faltan, de más a menos', () => {
    const d = ordenarControl(obtenidas, 'dias', 'desc').map(f => f.dias);
    expect(d).toEqual([...d].sort((a, b) => (b ?? 0) - (a ?? 0)));
  });
  it('por estado: vencidas primero', () => {
    expect(ordenarControl(obtenidas, 'estado', 'asc')[0].estado).toBe('Vencida');
  });
  it('las celdas vacías van al final', () => {
    expect(ordenarControl(construirControl(maqs, configs, asig, hoy), 'ultimaRenovacion', 'desc').at(-1)?.ultimaRenovacion).toBeNull();
  });
});
