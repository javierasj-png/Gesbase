import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, Loader2, RotateCcw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { BaseCertificacionDB, BaseConduccionDB } from '@/hooks/useBaseCertificaciones';
import {
  construirControl, filtrarControl, FILTROS_INICIALES, RENOVACION_LABEL,
  type AsignacionCert, type EstadoControl, type FilaControl, type FiltrosControl, type MaqControl,
} from '@/lib/certificaciones/control';

const fechaEs = (f: string | null) => (f ? f.split('-').reverse().join('/') : '—');
const ESTADO_CLASE: Record<EstadoControl, string> = {
  'Vencida': 'bg-destructive text-destructive-foreground',
  'Próxima a vencer': 'bg-amber-500 text-white',
  'Vigente': 'bg-emerald-600 text-white',
  'Sin vigilancia': 'bg-muted text-muted-foreground',
  'Sin obtener': 'bg-muted text-muted-foreground',
};

interface Props {
  bases: BaseConduccionDB[];
  certificacionesPorBase: { base: BaseConduccionDB; certificaciones: BaseCertificacionDB[] }[];
  baseNombre: string;
  onBaseChange: (nombre: string) => void;
}

/** Control de certificaciones por base: quién tiene cada una, cuándo se renovó, cómo y cuándo vence. */
export function ControlCertificaciones({ bases, certificacionesPorBase, baseNombre, onBaseChange }: Props) {
  const [filtros, setFiltros] = useState<FiltrosControl>(FILTROS_INICIALES);
  const [filas, setFilas] = useState<FilaControl[] | null>(null);
  const set = (p: Partial<FiltrosControl>) => setFiltros(f => ({ ...f, ...p }));

  const configs = useMemo(
    () => certificacionesPorBase.find(c => c.base.nombre === baseNombre)?.certificaciones ?? [],
    [certificacionesPorBase, baseNombre],
  );
  const periodos = useMemo(
    () => [...new Set(configs.filter(c => c.vigilar_vencimiento).map(c => c.periodo_inactividad_meses))].sort((a, b) => a - b),
    [configs],
  );

  useEffect(() => { setFiltros(FILTROS_INICIALES); }, [baseNombre]);

  useEffect(() => {
    if (baseNombre === 'all' || !configs.length) { setFilas(null); return; }
    let cancel = false;
    setFilas(null);
    (async () => {
      const { data: maqs } = await supabase.from('maquinistas').select('id, nombre, apellidos, matricula')
        .eq('base', baseNombre).eq('activo', true);
      const ids = (maqs || []).map(m => m.id);
      const asig: AsignacionCert[] = [];
      // Por lotes de maquinistas y por páginas: Supabase devuelve como máximo 1000 filas por consulta
      for (let i = 0; i < ids.length; i += 200) {
        const lote = ids.slice(i, i + 200);
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from('maquinista_certificaciones')
            .select('maquinista_id, certificacion_id, obtenida, fecha_ultimo_servicio, tipo_renovacion, referencia_renovacion')
            .in('maquinista_id', lote).order('id').range(from, from + 999);
          if (error || !data) break;
          asig.push(...(data as AsignacionCert[]));
          if (data.length < 1000) break;
        }
      }
      if (!cancel) setFilas(construirControl((maqs || []) as MaqControl[], configs, asig));
    })();
    return () => { cancel = true; };
  }, [baseNombre, configs]);

  const visibles = useMemo(() => (filas ? filtrarControl(filas, filtros) : []), [filas, filtros]);
  const anios = useMemo(
    () => [...new Set((filas || []).map(f => f.ultimaRenovacion?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse(),
    [filas],
  );
  const cuenta = (e: EstadoControl) => visibles.filter(v => v.estado === e).length;
  const porTipo = (t: 'servicio' | 'asesoramiento') => visibles.filter(v => v.tipoRenovacion === t).length;

  const exportar = () => {
    const hoja = XLSX.utils.json_to_sheet(visibles.map(v => ({
      Maquinista: v.nombre, Matrícula: v.matricula, Certificación: v.certificacion,
      Tipo: v.tipo === 'vehiculo' ? 'Vehículo' : 'Línea', Obligatoria: v.obligatoria ? 'Sí' : 'No',
      'Vigilancia (meses)': v.periodoMeses ?? 'Sin vigilancia', 'Última renovación': fechaEs(v.ultimaRenovacion),
      'Renovación por': v.tipoRenovacion ? RENOVACION_LABEL[v.tipoRenovacion] : '—', Referencia: v.referencia ?? '',
      Vencimiento: fechaEs(v.vencimiento), Días: v.dias ?? '', Estado: v.estado,
    })));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Certificaciones');
    XLSX.writeFile(libro, `control_certificaciones_${baseNombre.replace(/\s+/g, '_')}_${format(new Date(), 'yyyyMMdd')}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Control de certificaciones por maquinista</CardTitle>
          <CardDescription>Elige una base y filtra por periodo de vigilancia, forma de renovación (servicio o formación) y fecha de renovación.</CardDescription>
        </div>
        <Button variant="outline" className="gap-2" onClick={exportar} disabled={!visibles.length}><Download className="w-4 h-4" />Exportar Excel</Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div><label className="text-xs text-muted-foreground">Base</label>
            <Select value={baseNombre} onValueChange={onBaseChange}>
              <SelectTrigger className={baseNombre === 'all' ? 'border-primary' : ''}><SelectValue placeholder="Elige una base" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Elige una base…</SelectItem>
                {bases.map(b => <SelectItem key={b.id} value={b.nombre}>{b.nombre}</SelectItem>)}
              </SelectContent>
            </Select></div>
          <div><label className="text-xs text-muted-foreground">Certificación</label>
            <Select value={filtros.certificacion} onValueChange={v => set({ certificacion: v })} disabled={!configs.length}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {configs.map(c => <SelectItem key={c.certificacion_id} value={c.certificacion_id}>{c.certificacion_nombre}</SelectItem>)}
              </SelectContent>
            </Select></div>
          <div><label className="text-xs text-muted-foreground">Vigilancia</label>
            <Select value={filtros.periodo} onValueChange={v => set({ periodo: v })} disabled={!configs.length}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {periodos.map(p => <SelectItem key={p} value={String(p)}>Vigiladas a {p === 12 ? '1 año (12 meses)' : `${p} meses`}</SelectItem>)}
                <SelectItem value="sin">Sin vigilancia</SelectItem>
              </SelectContent>
            </Select></div>
          <div><label className="text-xs text-muted-foreground">Renovación por</label>
            <Select value={filtros.renovacion} onValueChange={v => set({ renovacion: v as FiltrosControl['renovacion'] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Servicio y formación</SelectItem>
                <SelectItem value="servicio">Servicio</SelectItem>
                <SelectItem value="asesoramiento">Formación (asesoramiento)</SelectItem>
                <SelectItem value="sin">Sin registrar</SelectItem>
              </SelectContent>
            </Select></div>
          <div><label className="text-xs text-muted-foreground">Renovada en</label>
            <Select value={filtros.renovadaEn} onValueChange={v => set({ renovadaEn: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cualquier fecha</SelectItem>
                <SelectItem value="12m">Últimos 12 meses</SelectItem>
                {anios.map(a => <SelectItem key={a} value={a}>Año {a}</SelectItem>)}
              </SelectContent>
            </Select></div>
          <div><label className="text-xs text-muted-foreground">Estado</label>
            <Select value={filtros.estado} onValueChange={v => set({ estado: v as FiltrosControl['estado'] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="obtenidas">Obtenidas</SelectItem>
                <SelectItem value="Vencida">Vencidas</SelectItem>
                <SelectItem value="Próxima a vencer">Próximas a vencer</SelectItem>
                <SelectItem value="Vigente">Vigentes</SelectItem>
                <SelectItem value="Sin vigilancia">Sin vigilancia</SelectItem>
                <SelectItem value="Sin obtener">Sin obtener</SelectItem>
                <SelectItem value="all">Todas</SelectItem>
              </SelectContent>
            </Select></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Input className="max-w-xs" placeholder="Buscar maquinista, matrícula o certificación…" value={filtros.texto} onChange={e => set({ texto: e.target.value })} />
          <Button variant="ghost" size="sm" className="gap-1" onClick={() => setFiltros(FILTROS_INICIALES)}><RotateCcw className="w-4 h-4" />Quitar filtros</Button>
        </div>

        {baseNombre === 'all' ? (
          <p className="text-sm text-muted-foreground text-center py-8">Elige una base para ver el control de sus certificaciones.</p>
        ) : !configs.length ? (
          <p className="text-sm text-muted-foreground text-center py-8">Esta base no tiene certificaciones asignadas (Administración → Asignación por Base).</p>
        ) : !filas ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="outline">{visibles.length} resultado(s)</Badge>
              <Badge className={ESTADO_CLASE['Vencida']}>{cuenta('Vencida')} vencidas</Badge>
              <Badge className={ESTADO_CLASE['Próxima a vencer']}>{cuenta('Próxima a vencer')} próximas a vencer</Badge>
              <Badge className={ESTADO_CLASE['Vigente']}>{cuenta('Vigente')} vigentes</Badge>
              <Badge variant="secondary">{porTipo('servicio')} renovadas por servicio</Badge>
              <Badge variant="secondary">{porTipo('asesoramiento')} por formación</Badge>
            </div>
            <div className="border rounded-md max-h-[560px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-muted">
                  <TableRow>
                    <TableHead>Maquinista</TableHead><TableHead>Matrícula</TableHead><TableHead>Certificación</TableHead>
                    <TableHead className="text-center">Vigilancia</TableHead><TableHead className="text-center">Última renovación</TableHead>
                    <TableHead className="text-center">Renovación por</TableHead><TableHead>Referencia</TableHead>
                    <TableHead className="text-center">Vence</TableHead><TableHead className="text-center">Días</TableHead><TableHead className="text-center">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibles.length === 0 ? (
                    <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground py-6">Ningún resultado con estos filtros.</TableCell></TableRow>
                  ) : visibles.map(v => (
                    <TableRow key={`${v.maquinistaId}-${v.certificacionId}`}>
                      <TableCell>{v.nombre}</TableCell>
                      <TableCell className="font-mono">{v.matricula}</TableCell>
                      <TableCell>{v.certificacion}{v.obligatoria && <Badge variant="outline" className="ml-2 text-[10px]">Obligatoria</Badge>}</TableCell>
                      <TableCell className="text-center">{v.periodoMeses ? `${v.periodoMeses} meses` : '—'}</TableCell>
                      <TableCell className="text-center">{fechaEs(v.ultimaRenovacion)}</TableCell>
                      <TableCell className="text-center">{v.tipoRenovacion ? RENOVACION_LABEL[v.tipoRenovacion] : '—'}</TableCell>
                      <TableCell>{v.referencia || '—'}</TableCell>
                      <TableCell className="text-center">{fechaEs(v.vencimiento)}</TableCell>
                      <TableCell className="text-center">{v.dias ?? '—'}</TableCell>
                      <TableCell className="text-center"><Badge className={ESTADO_CLASE[v.estado]}>{v.estado}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
