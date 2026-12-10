// Registro público de usuarios sin depender del correo de confirmación.
// La cuenta nace con el perfil en estado "pending": no accede a nada hasta que un administrador la activa.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const limpiar = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const email = limpiar(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const nombre = limpiar(body.nombre, 80);
    const apellidos = limpiar(body.apellidos, 120);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Email no válido" });
    if (password.length < 8 || password.length > 72) return json({ error: "La contraseña debe tener entre 8 y 72 caracteres" });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre: nombre || null, apellidos: apellidos || null },
    });
    if (error || !data.user) {
      const msg = error?.message || "";
      if (/already|registered|exists/i.test(msg)) {
        return json({ error: "Ese email ya tiene cuenta. Inicia sesión o pide a un administrador que la recupere." });
      }
      console.error("createUser:", msg);
      return json({ error: msg || "No se pudo crear la cuenta" });
    }

    // Perfil pendiente (el trigger puede haberlo creado ya)
    const userId = data.user.id;
    const { data: perfil } = await admin.from("profiles").select("user_id").eq("user_id", userId).maybeSingle();
    if (perfil) {
      await admin.from("profiles").update({ email, nombre: nombre || null, apellidos: apellidos || null }).eq("user_id", userId);
    } else {
      await admin.from("profiles").insert({
        user_id: userId, email, nombre: nombre || email.split("@")[0], apellidos: apellidos || null,
      });
    }

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
