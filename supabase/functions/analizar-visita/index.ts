import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Buffer } from "node:buffer";
import pdf from "npm:pdf-parse@1.1.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const ANALYSIS_PROMPT = `Eres un auditor experto en Sistemas de Gestión de Seguridad (SGS) ferroviarios en España.

Analiza el documento proporcionado, que corresponde a una visita de seguridad o auditoría realizada en una base de conducción ferroviaria.

PASO 1 - CLASIFICACIÓN DEL DOCUMENTO:
Determina el tipo de documento:
- "visita_seguridad" si se trata de una Visita de Seguridad a la Base (Lista 80 o similar). Suele ser un checklist de verificación de aspectos operativos.
- "auditoria" si se trata de una Auditoría de Base (Lista 122 o similar). Suele ser una revisión más formal y exhaustiva con hallazgos estructurados.

Extrae la fecha de realización del documento (no la fecha de emisión, sino la fecha en que se realizó la visita/auditoría).

PASO 2 - ANÁLISIS:
Genera un ACTA DE AUDITORÍA estructurada con los siguientes apartados:

1. **RESUMEN EJECUTIVO**: Breve resumen de la visita/auditoría (2-3 párrafos). Incluye fecha, tipo de visita, alcance y conclusión general.

2. **PUNTOS FUERTES**: Lista de aspectos positivos detectados. Para cada uno indica:
   - titulo: descripción breve del punto fuerte
   - detalle: explicación más detallada
   - area: área o proceso al que aplica (ej: "Certificaciones", "PE 16.03", "Documentación", "Formación", etc.)

3. **PUNTOS DE MEJORA**: Lista de aspectos mejorables (no son no conformidades). Para cada uno:
   - titulo: descripción breve
   - detalle: explicación y recomendación
   - area: área o proceso
   - prioridad: "alta", "media" o "baja"

4. **NO CONFORMIDADES**: Lista de incumplimientos detectados. Para cada uno:
   - titulo: descripción breve
   - detalle: descripción del incumplimiento
   - norma_referencia: normativa o procedimiento incumplido
   - area: área o proceso
   - severidad: "mayor" o "menor"
   - accion_correctiva: acción correctiva propuesta
   - plazo_dias: plazo propuesto para la corrección (número entero)

RESPONDE EN FORMATO JSON con esta estructura exacta:
{
  "tipo_documento": "visita_seguridad" o "auditoria",
  "fecha_documento": "YYYY-MM-DD" (fecha de realización extraída del documento, o null si no se puede determinar),
  "resumen": "Texto del resumen ejecutivo...",
  "puntos_fuertes": [
    { "titulo": "...", "detalle": "...", "area": "..." }
  ],
  "puntos_mejora": [
    { "titulo": "...", "detalle": "...", "area": "...", "prioridad": "media" }
  ],
  "no_conformidades": [
    { "titulo": "...", "detalle": "...", "norma_referencia": "...", "area": "...", "severidad": "menor", "accion_correctiva": "...", "plazo_dias": 30 }
  ],
  "acta_completa": "Texto completo del acta en formato markdown, incluyendo todos los apartados de forma narrativa y profesional para poder exportar como documento formal."
}

REGLAS:
- Si el documento no tiene información suficiente para algún apartado, indica "No se ha podido determinar a partir del documento proporcionado"
- Sé objetivo y profesional
- Basa tus conclusiones SOLO en lo que aparece en el documento`;

serve(async (req) => {
  let visitaEnCurso: string | null = null;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Authentication check ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const userId = user.id;

    const { visitaId } = await req.json();
    visitaEnCurso = visitaId;
    if (!visitaId) {
      return new Response(
        JSON.stringify({ error: "visitaId es requerido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    if (!OPENAI_API_KEY && !GROQ_API_KEY) {
      throw new Error("No hay OPENAI_API_KEY ni GROQ_API_KEY configurada");
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Get visita record
    const { data: visita, error: visitaError } = await supabaseAdmin
      .from("visitas_base")
      .select("*")
      .eq("id", visitaId)
      .single();

    if (visitaError || !visita) {
      throw new Error("Visita no encontrada");
    }

    // Verify user has access to this base - check admin role or base assignment directly
    // (avoid RPC overload ambiguity with can_access_base)
    const { data: userRoles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    let canAccess = !!userRoles;
    if (!canAccess) {
      const { data: assignment } = await supabaseAdmin
        .from("base_assignments")
        .select("id")
        .eq("user_id", userId)
        .eq("base_nombre", visita.base_nombre)
        .maybeSingle();
      canAccess = !!assignment;
    }

    if (!canAccess) {
      return new Response(
        JSON.stringify({ error: "Sin acceso a esta base" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update status to processing
    await supabaseAdmin
      .from("visitas_base")
      .update({ estado_analisis: "procesando" })
      .eq("id", visitaId);

    // Download the file
    const MAX_FILE_SIZE = 10 * 1024 * 1024;

    const { data: fileData, error: fileError } = await supabaseAdmin
      .storage
      .from("visitas-base")
      .download(visita.archivo_url);

    if (fileError || !fileData) {
      await supabaseAdmin
        .from("visitas_base")
        .update({ estado_analisis: "error" })
        .eq("id", visitaId);
      throw new Error("No se pudo descargar el archivo");
    }

    const arrayBuffer = await fileData.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FILE_SIZE) {
      await supabaseAdmin
        .from("visitas_base")
        .update({ estado_analisis: "error" })
        .eq("id", visitaId);
      return new Response(
        JSON.stringify({ error: "El archivo excede el tamaño máximo permitido (10MB)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const uint8Array = new Uint8Array(arrayBuffer);
    const nombreArchivo = String(visita.archivo_url || "").toLowerCase();
    const cabecera = String.fromCharCode(...uint8Array.slice(0, 5));
    const esPdf = cabecera === "%PDF-" || nombreArchivo.endsWith(".pdf") || fileData.type === "application/pdf";
    let mimeType = fileData.type || "";
    if (esPdf) mimeType = "application/pdf";
    else if (!mimeType.startsWith("image/")) {
      mimeType = nombreArchivo.endsWith(".png") ? "image/png" : "image/jpeg";
    }

    // Base64 por bloques (evita concatenar millones de caracteres uno a uno)
    let binary = "";
    const BLOQUE = 0x8000;
    for (let i = 0; i < uint8Array.length; i += BLOQUE) {
      binary += String.fromCharCode(...uint8Array.subarray(i, i + BLOQUE));
    }
    const base64 = btoa(binary);
    const dataUrl = `data:${mimeType};base64,${base64}`;

    // Los PDF con texto se envían como texto: OpenAI y Groq no aceptan un PDF como image_url
    let textoPdf = "";
    if (esPdf) {
      try {
        const pdfData = await pdf(Buffer.from(uint8Array));
        textoPdf = (pdfData.text || "").trim();
        console.log(`PDF: ${pdfData.numpages} páginas, ${textoPdf.length} caracteres de texto`);
      } catch (pdfError) {
        console.warn("No se pudo extraer texto del PDF:", pdfError);
      }
    }
    const MAX_TEXTO = 120000;
    const pdfConTexto = textoPdf.length > 200;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    type Proveedor = { nombre: string; url: string; key: string; model: string; content: unknown };
    const contenidoTexto = `${ANALYSIS_PROMPT}\n\nCONTENIDO DEL DOCUMENTO (texto extraído del PDF):\n\n${textoPdf.slice(0, MAX_TEXTO)}`;
    const contenidoImagen = [
      { type: "text", text: ANALYSIS_PROMPT },
      { type: "image_url", image_url: { url: dataUrl } },
    ];
    const contenidoPdfOpenAI = [
      { type: "text", text: ANALYSIS_PROMPT },
      { type: "file", file: { filename: nombreArchivo.split("/").pop() || "documento.pdf", file_data: dataUrl } },
    ];

    const proveedores: Proveedor[] = [];
    if (OPENAI_API_KEY) {
      proveedores.push({
        nombre: "OpenAI", url: "https://api.openai.com/v1/chat/completions", key: OPENAI_API_KEY,
        model: "gpt-4o-mini",
        content: pdfConTexto ? contenidoTexto : esPdf ? contenidoPdfOpenAI : contenidoImagen,
      });
    }
    if (GROQ_API_KEY && (pdfConTexto || !esPdf)) {
      proveedores.push({
        nombre: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", key: GROQ_API_KEY,
        model: pdfConTexto ? "llama-3.3-70b-versatile" : "meta-llama/llama-4-scout-17b-16e-instruct",
        content: pdfConTexto ? contenidoTexto.slice(0, 90000) : contenidoImagen,
      });
    }
    if (LOVABLE_API_KEY) {
      // Gemini lee el PDF original, también los escaneados
      proveedores.push({
        nombre: "Lovable AI", url: "https://ai.gateway.lovable.dev/v1/chat/completions", key: LOVABLE_API_KEY,
        model: "google/gemini-2.5-flash",
        content: pdfConTexto ? contenidoTexto : contenidoImagen,
      });
    }

    let analysisData: Record<string, any> | null = null;
    let ultimoEstado = 0;
    const fallos: string[] = [];
    for (const p of proveedores) {
      try {
        console.log(`Analizando con ${p.nombre} (${p.model})...`);
        const response = await fetch(p.url, {
          method: "POST",
          headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: p.model, messages: [{ role: "user", content: p.content }], max_tokens: 8000 }),
        });
        if (!response.ok) {
          ultimoEstado = response.status;
          const errorText = await response.text();
          console.error(`Error de ${p.nombre}:`, response.status, errorText.slice(0, 1000));
          fallos.push(`${p.nombre} ${response.status}`);
          continue;
        }
        const aiResponse = await response.json();
        const content: string = aiResponse.choices?.[0]?.message?.content || "";
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error("No se encontró JSON en la respuesta");
        analysisData = JSON.parse(jsonMatch[0]);
        break;
      } catch (e) {
        console.error(`Fallo con ${p.nombre}:`, e);
        fallos.push(`${p.nombre}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!analysisData) {
      await supabaseAdmin
        .from("visitas_base")
        .update({ estado_analisis: "error" })
        .eq("id", visitaId);

      if (esPdf && !pdfConTexto && !OPENAI_API_KEY && !LOVABLE_API_KEY) {
        return new Response(
          JSON.stringify({ error: "El PDF parece escaneado (sin texto) y no hay un modelo configurado que lea PDF. Súbelo como imagen o en PDF con texto." }),
          { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const status = ultimoEstado === 429 || ultimoEstado === 402 ? ultimoEstado : 500;
      const mensaje = ultimoEstado === 429
        ? "Límite de solicitudes excedido. Inténtalo de nuevo en unos segundos."
        : ultimoEstado === 402 ? "Créditos insuficientes." : "Error al analizar el documento";
      return new Response(
        JSON.stringify({ error: mensaje, detalle: fallos }),
        { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine tipo and fecha from AI detection
    const tipoDetectado = analysisData.tipo_documento === "auditoria" ? "auditoria" : "visita_seguridad";
    const fechaDetectada = analysisData.fecha_documento || visita.fecha_visita;
    
    // Build titulo from detected type and date
    const tipoLabel = tipoDetectado === "auditoria" ? "Auditoría" : "Visita Seguridad";
    let fechaFormateada = "";
    try {
      const d = new Date(fechaDetectada);
      fechaFormateada = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    } catch {
      fechaFormateada = fechaDetectada;
    }

    // Update visita with analysis results + detected type/date
    const { error: updateError } = await supabaseAdmin
      .from("visitas_base")
      .update({
        estado_analisis: "completado",
        tipo: tipoDetectado,
        fecha_visita: fechaDetectada,
        titulo: `${tipoLabel} ${fechaFormateada}`,
        resumen: analysisData.resumen || "",
        puntos_fuertes: analysisData.puntos_fuertes || [],
        puntos_mejora: analysisData.puntos_mejora || [],
        no_conformidades: analysisData.no_conformidades || [],
        acta_completa: analysisData.acta_completa || "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", visitaId);

    if (updateError) {
      console.error("Error actualizando visita:", updateError);
      throw new Error("Error guardando resultados del análisis");
    }

    return new Response(
      JSON.stringify({ success: true, tipo_detectado: tipoDetectado, fecha_detectada: fechaDetectada, ...analysisData }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error en análisis:", error);
    if (visitaEnCurso) {
      // Que no se quede en "procesando" si algo revienta a mitad
      try {
        const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        await admin.from("visitas_base").update({ estado_analisis: "error" }).eq("id", visitaEnCurso).eq("estado_analisis", "procesando");
      } catch { /* sin acción */ }
    }
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Error desconocido",
        success: false,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
