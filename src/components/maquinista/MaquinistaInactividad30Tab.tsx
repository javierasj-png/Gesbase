import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  CalendarClock, Plus, Loader2, Pencil, Trash2, Paperclip, Upload, FileText, AlertTriangle, Info, CheckCircle2, Clock,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useReincorporaciones, type DatosReincorporacion } from '@/hooks/useReincorporaciones';
import { MOTIVO_LABEL, type MotivoInactividad } from '@/hooks/useInactividades';
import {
  MEDIDAS, UMBRAL_DIAS, ESTADO_LABEL, diasAusencia, estadoAplicacion, medidaCorta,
  periodosAbiertosLargos, periodosSinFicha, type PeriodoInactividad, type Reincorporacion,
} from '@/lib/inactividad30';

interface Props {
  maquinistaId: string;
  maquinistaNombre: string;
}

const fmt = (d: string | null) => (d ? format(parseISO(d), 'dd/MM/yyyy') : '—');
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx';

const VACIO: DatosReincorporacion = {
  inactividad_id: null,
  fecha_ultimo_servicio: '',
  fecha_reincorporacion: '',
  motivo: '',
  fecha_aplicacion: '',
  medidas: [],
  responsable: '',
  observaciones: '',
};

const tamano = (b: number | null) =>
  b == null ? '' : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

export function MaquinistaInactividad30Tab({ maquinistaId, maquinistaNombre }: Props) {
  const { fichas, adjuntos, periodos, loading, sinTabla, guardar, eliminar, adjuntar, abrirAdjunto, borrarAdjunto } =
    useReincorporaciones(maquinistaId);

  const [abierto, setAbierto] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [form, setForm] = useState<DatosReincorporacion>(VACIO);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [aBorrar, setABorrar] = useState<Reincorporacion | null>(null);
  const [subiendoEn, setSubiendoEn] = useState<string | null>(null);
  const inputAdjuntar = useRef<HTMLInputElement>(null);
  const fichaAdjuntar = useRef<string | null>(null);

  const pendientes = periodosSinFicha(periodos, fichas);
  const abiertosLargos = periodosAbiertosLargos(periodos);

  const nueva = (p?: PeriodoInactividad) => {
    setEditId(undefined);
    setForm(
      p
        ? {
            ...VACIO,
            inactividad_id: p.id,
            fecha_ultimo_servicio: p.fecha_inicio,
            fecha_reincorporacion: p.fecha_fin ?? '',
            motivo: MOTIVO_LABEL[p.motivo as MotivoInactividad] ?? p.motivo,
          }
        : VACIO,
    );
    setArchivos([]);
    setAbierto(true);
  };

  const editar = (f: Reincorporacion) => {
    setEditId(f.id);
    setForm({
      inactividad_id: f.inactividad_id,
      fecha_ultimo_servicio: f.fecha_ultimo_servicio,
      fecha_reincorporacion: f.fecha_reincorporacion,
      motivo: f.motivo ?? '',
      fecha_aplicacion: f.fecha_aplicacion ?? '',
      medidas: f.medidas ?? [],
      responsable: f.responsable ?? '',
      observaciones: f.observaciones ?? '',
    });
    setArchivos([]);
    setAbierto(true);
  };

  const dias = form.fecha_ultimo_servicio && form.fecha_reincorporacion
    ? diasAusencia(form.fecha_ultimo_servicio, form.fecha_reincorporacion)
    : null;
  const fechasMal = !!form.fecha_ultimo_servicio && !!form.fecha_reincorporacion
    && form.fecha_reincorporacion < form.fecha_ultimo_servicio;

  const onGuardar = async () => {
    if (!form.fecha_ultimo_servicio || !form.fecha_reincorporacion || fechasMal) return;
    setGuardando(true);
    const ok = await guardar(
      {
        ...form,
        motivo: form.motivo?.trim() || null,
        fecha_aplicacion: form.fecha_aplicacion || null,
        responsable: form.responsable?.trim() || null,
        observaciones: form.observaciones?.trim() || null,
      },
      editId,
      archivos,
    );
    setGuardando(false);
    if (ok) setAbierto(false);
  };

  const toggleMedida = (id: string, on: boolean) =>
    setForm(f => ({ ...f, medidas: on ? [...f.medidas, id] : f.medidas.filter(m => m !== id) }));

  const pedirArchivos = (fichaId: string) => {
    fichaAdjuntar.current = fichaId;
    inputAdjuntar.current?.click();
  };

  const onArchivosFicha = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const id = fichaAdjuntar.current;
    if (!id || !files.length) return;
    setSubiendoEn(id);
    await adjuntar(id, files);
    setSubiendoEn(null);
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  if (sinTabla) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Falta crear las tablas de este módulo en la base de datos. Pide en Lovable que aplique la migración
          <code className="mx-1">20261211100000_inactividad_30_dias.sql</code>.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <input ref={inputAdjuntar} type="file" multiple accept={ACCEPT} className="hidden" onChange={onArchivosFicha} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-primary" />
            Procedimiento de inactividad (más de {UMBRAL_DIAS} días)
          </h2>
          <p className="text-sm text-muted-foreground">
            Registro de cada aplicación del procedimiento a {maquinistaNombre} al reincorporarse tras más de {UMBRAL_DIAS} días sin conducir, con la ficha de aplicación adjunta.
          </p>
        </div>
        <Button onClick={() => nueva()} className="gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Registrar aplicación
        </Button>
      </div>

      {pendientes.map(p => (
        <Card key={p.id} className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <span>
                Inactividad del {fmt(p.fecha_inicio)} al {fmt(p.fecha_fin)} ({diasAusencia(p.fecha_inicio, p.fecha_fin!)} días) sin aplicación registrada.
              </span>
            </div>
            <Button size="sm" variant="outline" onClick={() => nueva(p)}>Registrar</Button>
          </CardContent>
        </Card>
      ))}

      {abiertosLargos.map(p => (
        <Card key={p.id} className="border-blue-200 bg-blue-50 dark:bg-blue-950/20">
          <CardContent className="py-3 flex items-start gap-2 text-sm">
            <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <span>
              Inactivo desde el {fmt(p.fecha_inicio)}: ya supera los {UMBRAL_DIAS} días. Al reincorporarse habrá que aplicar el procedimiento.
            </span>
          </CardContent>
        </Card>
      ))}

      {fichas.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No hay aplicaciones registradas.
          </CardContent>
        </Card>
      ) : (
        fichas.map(f => {
          const estado = estadoAplicacion(f);
          const docs = adjuntos.filter(a => a.reincorporacion_id === f.id);
          return (
            <Card key={f.id}>
              <CardContent className="py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      Ausencia del {fmt(f.fecha_ultimo_servicio)} al {fmt(f.fecha_reincorporacion)}
                      <span className="text-muted-foreground font-normal"> · {diasAusencia(f.fecha_ultimo_servicio, f.fecha_reincorporacion)} días</span>
                    </p>
                    {f.motivo && <p className="text-sm text-muted-foreground">{f.motivo}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge
                      className={
                        estado === 'en_plazo' ? 'bg-emerald-600 text-white'
                          : estado === 'tras_reincorporacion' ? 'bg-amber-500 text-white'
                          : 'bg-muted text-foreground'
                      }
                    >
                      {estado === 'en_plazo' ? <CheckCircle2 className="w-3 h-3 mr-1" /> : <Clock className="w-3 h-3 mr-1" />}
                      {ESTADO_LABEL[estado]}
                    </Badge>
                    <Button variant="ghost" size="icon" title="Editar" onClick={() => editar(f)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Eliminar" onClick={() => setABorrar(f)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-1 text-sm sm:grid-cols-2">
                  <p><span className="text-muted-foreground">Aplicado el:</span> {fmt(f.fecha_aplicacion)}</p>
                  <p><span className="text-muted-foreground">Responsable:</span> {f.responsable || '—'}</p>
                </div>

                {f.medidas?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {f.medidas.map(m => <Badge key={m} variant="secondary">{medidaCorta(m)}</Badge>)}
                  </div>
                )}

                {f.observaciones && <p className="text-sm whitespace-pre-wrap">{f.observaciones}</p>}

                <div className="border-t pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium flex items-center gap-1">
                      <Paperclip className="w-4 h-4" /> Ficha de aplicación y adjuntos ({docs.length})
                    </p>
                    <Button
                      size="sm" variant="outline" className="gap-1"
                      onClick={() => pedirArchivos(f.id)} disabled={subiendoEn === f.id}
                    >
                      {subiendoEn === f.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                      Adjuntar
                    </Button>
                  </div>
                  {docs.length === 0 ? (
                    <p className="text-xs text-amber-700">Sin ficha adjunta.</p>
                  ) : (
                    <ul className="space-y-1">
                      {docs.map(d => (
                        <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                          <button
                            type="button" onClick={() => abrirAdjunto(d)}
                            className="flex items-center gap-2 text-primary hover:underline text-left truncate"
                            title="Abrir"
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            <span className="truncate">{d.nombre}</span>
                            <span className="text-xs text-muted-foreground shrink-0">{tamano(d.tamano)}</span>
                          </button>
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7" title="Quitar adjunto"
                            onClick={() => { if (window.confirm(`¿Quitar ${d.nombre}?`)) borrarAdjunto(d); }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })
      )}

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? 'Editar aplicación' : 'Registrar aplicación del procedimiento'}</DialogTitle>
            <DialogDescription>{maquinistaNombre}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="r-desde">Último servicio</Label>
                <Input id="r-desde" type="date" value={form.fecha_ultimo_servicio}
                  onChange={e => setForm({ ...form, fecha_ultimo_servicio: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="r-hasta">Reincorporación</Label>
                <Input id="r-hasta" type="date" value={form.fecha_reincorporacion}
                  onChange={e => setForm({ ...form, fecha_reincorporacion: e.target.value })} />
              </div>
            </div>
            {dias != null && (
              <p className={`text-xs ${fechasMal ? 'text-destructive' : dias > UMBRAL_DIAS ? 'text-foreground' : 'text-amber-700'}`}>
                {fechasMal
                  ? 'La reincorporación no puede ser anterior al último servicio.'
                  : `${dias} días sin conducir${dias <= UMBRAL_DIAS ? ` (no supera los ${UMBRAL_DIAS} días)` : ''}.`}
              </p>
            )}

            <div className="space-y-1">
              <Label htmlFor="r-motivo">Motivo de la ausencia</Label>
              <Input id="r-motivo" value={form.motivo ?? ''} placeholder="Baja, vacaciones, comisión de servicio…"
                onChange={e => setForm({ ...form, motivo: e.target.value })} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="r-aplic">Fecha de aplicación</Label>
                <Input id="r-aplic" type="date" value={form.fecha_aplicacion ?? ''}
                  onChange={e => setForm({ ...form, fecha_aplicacion: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="r-resp">Responsable</Label>
                <Input id="r-resp" value={form.responsable ?? ''} placeholder="Mando que lo aplica"
                  onChange={e => setForm({ ...form, responsable: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Medidas aplicadas</Label>
              {MEDIDAS.map(m => (
                <label key={m.id} className="flex items-start gap-2 text-sm cursor-pointer">
                  <Checkbox checked={form.medidas.includes(m.id)} onCheckedChange={v => toggleMedida(m.id, v === true)} />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-1">
              <Label htmlFor="r-obs">Observaciones</Label>
              <Textarea id="r-obs" rows={3} value={form.observaciones ?? ''}
                onChange={e => setForm({ ...form, observaciones: e.target.value })} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="r-files">{editId ? 'Añadir archivos' : 'Ficha de aplicación y otros adjuntos'}</Label>
              <Input id="r-files" type="file" multiple accept={ACCEPT}
                onChange={e => setArchivos(Array.from(e.target.files ?? []))} />
              <p className="text-xs text-muted-foreground">PDF, imagen, Word o Excel. Máximo 10 MB por archivo.</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
            <Button
              onClick={onGuardar}
              disabled={guardando || !form.fecha_ultimo_servicio || !form.fecha_reincorporacion || fechasMal}
            >
              {guardando && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!aBorrar} onOpenChange={o => !o && setABorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta aplicación?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará el registro y sus archivos adjuntos. No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => { if (aBorrar) await eliminar(aBorrar); setABorrar(null); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
