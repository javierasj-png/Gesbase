import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  nombreSeguro,
  type AdjuntoReincorporacion,
  type PeriodoInactividad,
  type Reincorporacion,
} from '@/lib/inactividad30';

const BUCKET = 'reincorporaciones';
export const MAX_ADJUNTO = 10 * 1024 * 1024;

export type DatosReincorporacion = Omit<Reincorporacion, 'id' | 'maquinista_id' | 'created_at'>;

// Las tablas nuevas aún no están en los tipos generados de Supabase
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export function useReincorporaciones(maquinistaId?: string) {
  const { toast } = useToast();
  const [fichas, setFichas] = useState<Reincorporacion[]>([]);
  const [adjuntos, setAdjuntos] = useState<AdjuntoReincorporacion[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoInactividad[]>([]);
  const [loading, setLoading] = useState(true);
  const [sinTabla, setSinTabla] = useState(false);

  const cargar = useCallback(async () => {
    if (!maquinistaId) return;
    setLoading(true);
    const [f, a, p] = await Promise.all([
      db.from('maquinista_reincorporaciones').select('*').eq('maquinista_id', maquinistaId)
        .order('fecha_reincorporacion', { ascending: false }),
      db.from('maquinista_reincorporacion_adjuntos').select('*').eq('maquinista_id', maquinistaId)
        .order('created_at'),
      db.from('maquinista_inactividades').select('id, maquinista_id, motivo, fecha_inicio, fecha_fin')
        .eq('maquinista_id', maquinistaId).order('fecha_inicio', { ascending: false }),
    ]);
    // Si la migración no se ha aplicado, la tabla no existe
    setSinTabla(!!f.error && /relation|does not exist|schema cache/i.test(f.error.message || ''));
    setFichas((f.data as Reincorporacion[]) ?? []);
    setAdjuntos((a.data as AdjuntoReincorporacion[]) ?? []);
    setPeriodos((p.data as PeriodoInactividad[]) ?? []);
    setLoading(false);
  }, [maquinistaId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const usuario = async () => (await supabase.auth.getUser()).data.user?.id ?? null;

  const subirAdjuntos = async (fichaId: string, files: File[]): Promise<number> => {
    if (!maquinistaId) return 0;
    const uid = await usuario();
    let ok = 0;
    for (const file of files) {
      if (file.size > MAX_ADJUNTO) {
        toast({ title: 'Archivo demasiado grande', description: `${file.name} supera 10 MB`, variant: 'destructive' });
        continue;
      }
      const ruta = `${maquinistaId}/${fichaId}/${Date.now()}_${nombreSeguro(file.name)}`;
      const { error: eUp } = await supabase.storage.from(BUCKET).upload(ruta, file, {
        contentType: file.type || undefined,
        upsert: false,
      });
      if (eUp) {
        toast({ title: 'No se pudo subir', description: `${file.name}: ${eUp.message}`, variant: 'destructive' });
        continue;
      }
      const { error: eIns } = await db.from('maquinista_reincorporacion_adjuntos').insert({
        reincorporacion_id: fichaId,
        maquinista_id: maquinistaId,
        nombre: file.name,
        ruta,
        tamano: file.size,
        tipo_mime: file.type || null,
        created_by: uid,
      });
      if (eIns) {
        await supabase.storage.from(BUCKET).remove([ruta]);
        toast({ title: 'No se pudo registrar', description: `${file.name}: ${eIns.message}`, variant: 'destructive' });
        continue;
      }
      ok++;
    }
    return ok;
  };

  const guardar = async (datos: DatosReincorporacion, id?: string, files: File[] = []): Promise<boolean> => {
    if (!maquinistaId) return false;
    const uid = await usuario();
    let fichaId = id;
    if (id) {
      const { error } = await db.from('maquinista_reincorporaciones').update({ ...datos, updated_by: uid }).eq('id', id);
      if (error) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
        return false;
      }
    } else {
      const { data, error } = await db.from('maquinista_reincorporaciones')
        .insert({ ...datos, maquinista_id: maquinistaId, created_by: uid })
        .select('id').single();
      if (error || !data) {
        toast({ title: 'Error', description: error?.message || 'No se pudo guardar', variant: 'destructive' });
        return false;
      }
      fichaId = data.id;
    }
    const subidos = files.length && fichaId ? await subirAdjuntos(fichaId, files) : 0;
    toast({
      title: id ? 'Aplicación actualizada' : 'Aplicación registrada',
      description: files.length ? `${subidos} de ${files.length} archivo(s) adjuntados` : undefined,
    });
    await cargar();
    return true;
  };

  const eliminar = async (ficha: Reincorporacion): Promise<boolean> => {
    const rutas = adjuntos.filter(a => a.reincorporacion_id === ficha.id).map(a => a.ruta);
    const { error } = await db.from('maquinista_reincorporaciones').delete().eq('id', ficha.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return false;
    }
    if (rutas.length) await supabase.storage.from(BUCKET).remove(rutas);
    toast({ title: 'Aplicación eliminada' });
    await cargar();
    return true;
  };

  const adjuntar = async (fichaId: string, files: File[]) => {
    const n = await subirAdjuntos(fichaId, files);
    if (n) toast({ title: 'Archivos adjuntados', description: `${n} archivo(s)` });
    await cargar();
  };

  const abrirAdjunto = async (a: AdjuntoReincorporacion) => {
    // Abrir la ventana antes de la espera para que el navegador no la bloquee
    const win = window.open('', '_blank');
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.ruta, 120);
    if (error || !data?.signedUrl) {
      win?.close();
      toast({ title: 'No se pudo abrir', description: error?.message, variant: 'destructive' });
      return;
    }
    if (win) win.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  };

  const borrarAdjunto = async (a: AdjuntoReincorporacion) => {
    const { error } = await db.from('maquinista_reincorporacion_adjuntos').delete().eq('id', a.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return;
    }
    await supabase.storage.from(BUCKET).remove([a.ruta]);
    await cargar();
  };

  return { fichas, adjuntos, periodos, loading, sinTabla, guardar, eliminar, adjuntar, abrirAdjunto, borrarAdjunto };
}
