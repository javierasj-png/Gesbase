-- Procedimiento de inactividad de más de 30 días: fichas de aplicación por maquinista y sus adjuntos.

CREATE TABLE IF NOT EXISTS public.maquinista_reincorporaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maquinista_id uuid NOT NULL REFERENCES public.maquinistas(id) ON DELETE CASCADE,
  inactividad_id uuid REFERENCES public.maquinista_inactividades(id) ON DELETE SET NULL,
  fecha_ultimo_servicio date NOT NULL,
  fecha_reincorporacion date NOT NULL,
  motivo text,
  fecha_aplicacion date,
  medidas text[] NOT NULL DEFAULT '{}',
  responsable text,
  observaciones text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reincorporacion_fechas_ok CHECK (fecha_reincorporacion >= fecha_ultimo_servicio)
);

CREATE TABLE IF NOT EXISTS public.maquinista_reincorporacion_adjuntos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reincorporacion_id uuid NOT NULL REFERENCES public.maquinista_reincorporaciones(id) ON DELETE CASCADE,
  maquinista_id uuid NOT NULL REFERENCES public.maquinistas(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  ruta text NOT NULL,
  tamano bigint,
  tipo_mime text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.maquinista_reincorporaciones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maquinista_reincorporacion_adjuntos TO authenticated;
GRANT ALL ON public.maquinista_reincorporaciones TO service_role;
GRANT ALL ON public.maquinista_reincorporacion_adjuntos TO service_role;

ALTER TABLE public.maquinista_reincorporaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maquinista_reincorporacion_adjuntos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reincorporaciones de bases accesibles"
ON public.maquinista_reincorporaciones FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.maquinistas m WHERE m.id = maquinista_id AND public.can_access_base(auth.uid(), m.base)))
WITH CHECK (EXISTS (SELECT 1 FROM public.maquinistas m WHERE m.id = maquinista_id AND public.can_access_base(auth.uid(), m.base)));

CREATE POLICY "Adjuntos de reincorporación de bases accesibles"
ON public.maquinista_reincorporacion_adjuntos FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.maquinistas m WHERE m.id = maquinista_id AND public.can_access_base(auth.uid(), m.base)))
WITH CHECK (EXISTS (SELECT 1 FROM public.maquinistas m WHERE m.id = maquinista_id AND public.can_access_base(auth.uid(), m.base)));

CREATE INDEX IF NOT EXISTS idx_reincorporaciones_maq ON public.maquinista_reincorporaciones(maquinista_id);
CREATE INDEX IF NOT EXISTS idx_reincorporacion_adjuntos_ficha ON public.maquinista_reincorporacion_adjuntos(reincorporacion_id);

CREATE TRIGGER trg_maquinista_reincorporaciones_updated
BEFORE UPDATE ON public.maquinista_reincorporaciones
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Archivos: privados; ruta = <maquinista_id>/<ficha_id>/<archivo>. Solo usuarios con acceso a la base del maquinista.
INSERT INTO storage.buckets (id, name, public)
VALUES ('reincorporaciones', 'reincorporaciones', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Ver adjuntos reincorporación"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'reincorporaciones'
  AND EXISTS (SELECT 1 FROM public.maquinistas m
              WHERE m.id::text = (storage.foldername(name))[1]
                AND public.can_access_base(auth.uid(), m.base))
);

CREATE POLICY "Subir adjuntos reincorporación"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'reincorporaciones'
  AND EXISTS (SELECT 1 FROM public.maquinistas m
              WHERE m.id::text = (storage.foldername(name))[1]
                AND public.can_access_base(auth.uid(), m.base))
);

CREATE POLICY "Borrar adjuntos reincorporación"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'reincorporaciones'
  AND EXISTS (SELECT 1 FROM public.maquinistas m
              WHERE m.id::text = (storage.foldername(name))[1]
                AND public.can_access_base(auth.uid(), m.base))
);
