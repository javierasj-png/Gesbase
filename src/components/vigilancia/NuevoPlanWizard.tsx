import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  useTiposAccionVigilancia,
  type CategoriaPlan,
  type DistribucionPlan,
  type ModoAlcance,
} from '@/hooks/usePlanesVigilancia';
import { Loader2, Search, Shuffle, Users, UserCheck, Megaphone } from 'lucide-react';

interface MaquinistaLite {
  id: string;
  matricula: string;
  nombre: string;
  apellidos: string;
  base: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  bases: string[];
  onCreated: () => void;
  baseInicial?: string;
}

const PASOS = ['Categoría y periodo', 'Acciones', 'Alcance', 'Distribución'];

export function NuevoPlanWizard({ open, onOpenChange, bases, onCreated, baseInicial }: Props) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { tipos } = useTiposAccionVigilancia();

  const [paso, setPaso] = useState(0);
  const [saving, setSaving] = useState(false);

  // Paso 1
  const [categoria, setCategoria] = useState<CategoriaPlan | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [responsable, setResponsable] = useState('');
  const [base, setBase] = useState<string>('');

  // Paso 2
  const [seleccionTipos, setSeleccionTipos] = useState<Record<string, number>>({});
  const [tipoLibre, setTipoLibre] = useState('');

  // Paso 3
  const [modo, setModo] = useState<ModoAlcance>('concretos');
  const [porcentaje, setPorcentaje] = useState(25);
  const [maquinistas, setMaquinistas] = useState<MaquinistaLite[]>([]);
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [maxPorAgente, setMaxPorAgente] = useState(1);
  const [asignacion, setAsignacion] = useState<{ tipo: string; mid: string }[] | null>(null);

  // Paso 4
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [distribucion, setDistribucion] = useState<DistribucionPlan>('uniforme');

  const reset = () => {
    setPaso(0);
    setCategoria(null);
    setNombre('');
    setDescripcion('');
    setResponsable('');
    setBase(baseInicial && bases.includes(baseInicial) ? baseInicial : bases[0] || '');
    setMaxPorAgente(1);
    setSeleccionTipos({});
    setTipoLibre('');
    setModo('concretos');
    setPorcentaje(25);
    setSeleccionados([]);
    setBusqueda('');
    setFechaInicio('');
    setFechaFin('');
    setDistribucion('uniforme');
  };

  useEffect(() => {
    if (open) {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!base) return;
    (async () => {
      const { data } = await supabase
        .from('maquinistas')
        .select('id, matricula, nombre, apellidos, base')
        .eq('base', base)
        .eq('activo', true);
      const list = ((data as MaquinistaLite[]) || []).sort((a, b) =>
        `${a.apellidos} ${a.nombre}`.localeCompare(`${b.apellidos} ${b.nombre}`, 'es')
      );
      setMaquinistas(list);
      setSeleccionados([]);
    })();
  }, [base]);

  // Defaults según categoría
  const elegirCategoria = (c: CategoriaPlan) => {
    setCategoria(c);
    setModo(c === 'especifico' ? 'concretos' : 'porcentaje');
    setSeleccionTipos({});
  };

  const sortear = () => {
    const n = Math.max(1, Math.round((maquinistas.length * porcentaje) / 100));
    const pool = [...maquinistas];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setSeleccionados(pool.slice(0, n).map((m) => m.id));
  };

  useEffect(() => {
    if (modo === 'todos') setSeleccionados(maquinistas.map((m) => m.id));
    if (modo === 'porcentaje' && maquinistas.length) sortear();
    if (modo === 'concretos') setSeleccionados([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, maquinistas]);

  const filtrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    if (!q) return maquinistas;
    return maquinistas.filter((m) =>
      `${m.apellidos} ${m.nombre} ${m.matricula}`.toLowerCase().includes(q)
    );
  }, [maquinistas, busqueda]);

  const tiposDisponibles = useMemo(
    () =>
      tipos.filter(
        (t) => !t.categoria_plan || t.categoria_plan === 'ambos' || t.categoria_plan === categoria
      ),
    [tipos, categoria]
  );

  const tiposElegidos = Object.entries(seleccionTipos).filter(([, n]) => n > 0);
  const totalAcciones = tiposElegidos.reduce((s, [, n]) => s + n, 0);
  const maxNecesario = seleccionados.length ? Math.ceil(totalAcciones / seleccionados.length) : 0;
  const capacidadOk = seleccionados.length > 0 && seleccionados.length * maxPorAgente >= totalAcciones;
  useEffect(() => {
    if (maxNecesario > maxPorAgente) setMaxPorAgente(maxNecesario);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxNecesario]);

  const barajar = <T,>(arr: T[]) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Reparto aleatorio: cada acción se asigna por separado a un maquinista al azar
  // (con menos carga y sin superar el máximo), así acompañamientos y registros
  // pueden recaer en agentes distintos.
  const generarReparto = (agentesIds: string[]) => {
    const carga: Record<string, number> = {};
    agentesIds.forEach((id) => (carga[id] = 0));
    const acciones = barajar(tiposElegidos.flatMap(([tipo, n]) => Array.from({ length: n }, () => tipo)));
    const res: { tipo: string; mid: string }[] = [];
    for (const tipo of acciones) {
      const libres = agentesIds.filter((id) => carga[id] < maxPorAgente);
      const min = Math.min(...libres.map((id) => carga[id]));
      const cand = barajar(libres.filter((id) => carga[id] === min));
      const mid = cand[0];
      carga[mid]++;
      res.push({ tipo, mid });
    }
    return res;
  };

  const asignarAleatorio = () => {
    let ids = seleccionados;
    if (ids.length === 0) {
      const n = Math.min(maquinistas.length, Math.ceil(totalAcciones / maxPorAgente));
      ids = barajar(maquinistas).slice(0, n).map((m) => m.id);
      setSeleccionados(ids);
    }
    if (ids.length * maxPorAgente < totalAcciones) return;
    setAsignacion(generarReparto(ids));
  };

  useEffect(() => {
    setAsignacion((a) => (a && a.every((x) => seleccionados.includes(x.mid)) && a.length === totalAcciones ? a : null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccionados, totalAcciones, maxPorAgente]);

  // Duración del plan en meses (mínimo 1) para la autocalculadora de acciones/mes
  const meses = useMemo(() => {
    if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) return 1;
    const dias = (new Date(fechaFin).getTime() - new Date(fechaInicio).getTime()) / 86400000 + 1;
    return Math.max(1, Math.round((dias / 30.44) * 10) / 10);
  }, [fechaInicio, fechaFin]);

  const puedeAvanzar = () => {
    if (paso === 0) return !!categoria && nombre.trim().length > 0 && !!base && !!fechaInicio && !!fechaFin && fechaFin >= fechaInicio;
    if (paso === 1) return tiposElegidos.length > 0;
    if (paso === 2) return capacidadOk;
    if (paso === 3) return !!fechaInicio && !!fechaFin && fechaFin >= fechaInicio;
    return false;
  };

  const guardarBorrador = async () => {
    if (!puedeAvanzar()) return;
    setSaving(true);
    try {
      const { data: plan, error } = await supabase
        .from('planes_vigilancia')
        .insert({
          categoria: categoria!,
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          responsable: responsable.trim() || null,
          base,
          modo_alcance: modo,
          porcentaje: modo === 'porcentaje' ? porcentaje : null,
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin,
          distribucion,
          estado: 'validado',
          created_by: user?.id ?? null,
          updated_by: user?.id ?? null,
        })
        .select('id')
        .single();
      if (error) throw error;

      // Guardar el alcance y los tipos elegidos como acciones base de la propuesta
      const filas: {
        plan_id: string;
        maquinista_id: string;
        tipo_accion: string;
        tipo_accion_libre: string | null;
        fecha_prevista: string;
        created_by: string | null;
      }[] = [];
      // Acciones definidas a nivel de base: se reparten en rotación entre los
      // maquinistas seleccionados (orden aleatorio), sin superar el máximo por agente.
      const reparto = asignacion ?? generarReparto(seleccionados);
      const span = Math.max(0, Math.round((new Date(fechaFin).getTime() - new Date(fechaInicio).getTime()) / 86400000));
      const fechaDe = (i: number) => {
        const off = distribucion === 'aleatoria'
          ? Math.floor(Math.random() * (span + 1))
          : distribucion === 'uniforme'
          ? Math.round(((i + 0.5) * span) / Math.max(1, reparto.length))
          : 0;
        const d = new Date(fechaInicio);
        d.setDate(d.getDate() + off);
        return d.toISOString().slice(0, 10);
      };
      for (const [i, { tipo, mid }] of reparto.entries()) {
        filas.push({
          plan_id: plan!.id,
          maquinista_id: mid,
          tipo_accion: tipo,
          tipo_accion_libre: tipo === 'otros' ? tipoLibre.trim() || null : null,
          fecha_prevista: fechaDe(i),
          created_by: user?.id ?? null,
        });
      }
      if (filas.length) {
        const { error: accError } = await supabase.from('planes_vigilancia_acciones').insert(filas);
        if (accError) throw accError;
      }

      toast({ title: 'Plan creado', description: `Plan "${nombre}" creado con ${filas.length} acciones previstas.` });
      onOpenChange(false);
      onCreated();
    } catch (e) {
      console.error(e);
      toast({ variant: 'destructive', title: 'Error', description: 'No se pudo guardar el plan.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuevo plan de vigilancia</DialogTitle>
          <DialogDescription>
            Paso {paso + 1} de {PASOS.length} — {PASOS[paso]}
          </DialogDescription>
        </DialogHeader>

        {/* Indicador de pasos */}
        <div className="flex items-center gap-2">
          {PASOS.map((p, i) => (
            <div key={p} className="flex-1">
              <div
                className={cn(
                  'h-1.5 rounded-full',
                  i <= paso ? 'bg-primary' : 'bg-muted'
                )}
              />
              <p className={cn('text-[11px] mt-1', i === paso ? 'text-foreground font-medium' : 'text-muted-foreground')}>
                {p}
              </p>
            </div>
          ))}
        </div>

        {/* Paso 1 */}
        {paso === 0 && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Card
                onClick={() => elegirCategoria('especifico')}
                className={cn(
                  'cursor-pointer transition-colors',
                  categoria === 'especifico' ? 'border-primary ring-1 ring-primary' : 'hover:border-primary/50'
                )}
              >
                <CardContent className="p-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-primary" />
                    <p className="font-medium text-sm">Plan específico de vigilancia</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Nominal e individual: maquinistas concretos (vigilancia reforzada, reincorporaciones, noveles).
                  </p>
                </CardContent>
              </Card>
              <Card
                onClick={() => elegirCategoria('campania')}
                className={cn(
                  'cursor-pointer transition-colors',
                  categoria === 'campania' ? 'border-primary ring-1 ring-primary' : 'hover:border-primary/50'
                )}
              >
                <CardContent className="p-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-primary" />
                    <p className="font-medium text-sm">Campaña de vigilancia / sondeo</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Colectiva y muestral: un % de la base o toda la base (uniformidad, documentación, alcohol y drogas).
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nombre del plan *</Label>
                <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Campaña de uniformidad 2026" />
              </div>
              <div className="space-y-1.5">
                <Label>Base *</Label>
                <Select value={base} onValueChange={setBase}>
                  <SelectTrigger><SelectValue placeholder="Selecciona base" /></SelectTrigger>
                  <SelectContent>
                    {bases.map((b) => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Descripción / motivo</Label>
                <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} />
              </div>
              <div className="space-y-1.5">
                <Label>Responsable</Label>
                <Input value={responsable} onChange={(e) => setResponsable(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Fecha de inicio *</Label>
                <Input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Fecha de fin *</Label>
                <Input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
              </div>
            </div>
            {fechaInicio && fechaFin && fechaFin < fechaInicio && (
              <p className="text-sm text-destructive">La fecha de fin debe ser igual o posterior a la de inicio.</p>
            )}
          </div>
        )}

        {/* Paso 2 */}
        {paso === 1 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Selecciona los tipos de acción e indica cuántas al mes o el total: el otro valor se calcula según el periodo del plan ({meses} {meses === 1 ? 'mes' : 'meses'}).
            </p>
            {tiposDisponibles.map((t) => {
              const val = seleccionTipos[t.id] || 0;
              return (
                <div key={t.id} className="flex items-center gap-3 border rounded-lg px-3 py-2">
                  <Checkbox
                    checked={val > 0}
                    onCheckedChange={(c) =>
                      setSeleccionTipos((s) => ({ ...s, [t.id]: c ? 1 : 0 }))
                    }
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{t.nombre}</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min={0.1}
                      step={0.5}
                      className="w-20 h-8"
                      title="Acciones al mes"
                      value={val ? Math.round((val / meses) * 10) / 10 : ''}
                      disabled={val === 0}
                      onChange={(e) => {
                        const pm = parseFloat(e.target.value || '0');
                        setSeleccionTipos((s) => ({ ...s, [t.id]: Math.max(1, Math.ceil(pm * meses)) }));
                      }}
                    />
                    <span className="text-xs text-muted-foreground w-10">/mes</span>
                    <span className="text-xs text-muted-foreground">=</span>
                    <Input
                      type="number"
                      min={1}
                      className="w-20 h-8"
                      title="Total de acciones en el periodo"
                      value={val || ''}
                      disabled={val === 0}
                      onChange={(e) =>
                        setSeleccionTipos((s) => ({ ...s, [t.id]: Math.max(1, parseInt(e.target.value || '1', 10)) }))
                      }
                    />
                    <span className="text-xs text-muted-foreground">total</span>
                  </div>
                </div>
              );
            })}
            {(seleccionTipos['otros'] || 0) > 0 && (
              <div className="space-y-1.5 pt-1">
                <Label>Descripción de «Otro»</Label>
                <Input value={tipoLibre} onChange={(e) => setTipoLibre(e.target.value)} placeholder="Ej. uniformidad" />
              </div>
            )}
          </div>
        )}

        {/* Paso 3 */}
        {paso === 2 && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {([
                { v: 'concretos', l: 'Maquinistas concretos' },
                { v: 'porcentaje', l: '% de la base' },
                { v: 'todos', l: 'Todos' },
              ] as { v: ModoAlcance; l: string }[]).map((o) => (
                <Button
                  key={o.v}
                  size="sm"
                  variant={modo === o.v ? 'default' : 'outline'}
                  onClick={() => setModo(o.v)}
                >
                  {o.l}
                </Button>
              ))}
            </div>

            {modo === 'porcentaje' && (
              <div className="flex items-end gap-2">
                <div className="space-y-1.5">
                  <Label>Porcentaje de la base</Label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    className="w-28"
                    value={porcentaje}
                    onChange={(e) => setPorcentaje(Math.min(100, Math.max(1, parseInt(e.target.value || '1', 10))))}
                  />
                </div>
                <Button variant="outline" size="sm" onClick={sortear}>
                  <Shuffle className="w-4 h-4 mr-1" /> Regenerar sorteo
                </Button>
              </div>
            )}

            {modo !== 'todos' && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Buscar maquinista..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>
            )}

            <div className="max-h-64 overflow-y-auto border rounded-lg divide-y">
              {filtrados.map((m) => (
                <label key={m.id} className="flex items-center gap-3 px-3 py-1.5 text-sm cursor-pointer">
                  <Checkbox
                    checked={seleccionados.includes(m.id)}
                    onCheckedChange={(c) =>
                      setSeleccionados((s) => (c ? [...s, m.id] : s.filter((x) => x !== m.id)))
                    }
                  />
                  <span className="flex-1">{m.apellidos}, {m.nombre}</span>
                  <span className="text-xs text-muted-foreground">{m.matricula}</span>
                </label>
              ))}
              {filtrados.length === 0 && (
                <p className="text-sm text-muted-foreground px-3 py-4">Sin maquinistas.</p>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Users className="w-4 h-4 text-muted-foreground" />
              <strong>{totalAcciones}</strong> acciones de la base repartidas entre <strong>{seleccionados.length}</strong> maquinistas
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label>Máximo de acciones por maquinista</Label>
                <Input
                  type="number"
                  min={1}
                  className="w-28"
                  value={maxPorAgente}
                  onChange={(e) => setMaxPorAgente(Math.max(1, parseInt(e.target.value || '1', 10)))}
                />
              </div>
              <Button variant="outline" size="sm" className="mb-0.5" onClick={asignarAleatorio} disabled={totalAcciones === 0 || maquinistas.length === 0}>
                <Shuffle className="w-4 h-4 mr-1" /> Asignar aleatoriamente las {totalAcciones} acciones
              </Button>
              {seleccionados.length > 0 && !capacidadOk && (
                <p className="text-sm text-destructive pb-2">
                  Con {seleccionados.length} maquinistas y máximo {maxPorAgente} no se cubren {totalAcciones} acciones. Añade maquinistas o sube el máximo.
                </p>
              )}
            </div>
            {asignacion && (
              <div className="border rounded-lg divide-y max-h-48 overflow-y-auto text-sm">
                {asignacion.map((a, i) => {
                  const m = maquinistas.find((x) => x.id === a.mid);
                  return (
                    <div key={i} className="flex justify-between px-3 py-1">
                      <span>{tipos.find((t) => t.id === a.tipo)?.nombre ?? a.tipo}</span>
                      <span className="text-muted-foreground">{m ? `${m.apellidos}, ${m.nombre}` : '—'}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Paso 4 */}
        {paso === 3 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Distribución de las acciones</Label>
              <Select value={distribucion} onValueChange={(v) => setDistribucion(v as DistribucionPlan)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="uniforme">Uniforme por meses</SelectItem>
                  <SelectItem value="aleatoria">Aleatoria dentro del periodo</SelectItem>
                  <SelectItem value="manual">Manual (fechas ajustables en el plan)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border p-3 text-sm space-y-1 bg-muted/40">
              <p className="font-medium">Resumen</p>
              <p className="text-muted-foreground">
                {categoria === 'especifico' ? 'Plan específico' : 'Campaña / sondeo'} · {base}
              </p>
              <div className="flex flex-wrap gap-1 pt-1">
                {tiposElegidos.map(([id, n]) => (
                  <Badge key={id} variant="secondary">
                    {tipos.find((t) => t.id === id)?.nombre} ×{n}
                  </Badge>
                ))}
              </div>
              <p className="text-muted-foreground">
                {totalAcciones} acciones de la base · {seleccionados.length} maquinistas · máx. {maxPorAgente} por agente
              </p>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => (paso === 0 ? onOpenChange(false) : setPaso(paso - 1))}>
            {paso === 0 ? 'Cancelar' : 'Atrás'}
          </Button>
          {paso < PASOS.length - 1 ? (
            <Button disabled={!puedeAvanzar()} onClick={() => setPaso(paso + 1)}>
              Siguiente
            </Button>
          ) : (
            <Button disabled={!puedeAvanzar() || saving} onClick={guardarBorrador}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Crear plan
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
