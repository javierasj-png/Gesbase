// Crea (o recupera) un usuario desde Administración sin pasar por el registro público:
// cuenta de acceso confirmada, contraseña inicial y perfil pendiente de activar.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";

    // Validar el token del usuario con la clave de servicio (no depende de SUPABASE_ANON_KEY)
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "No autenticado: falta la sesión. Cierra sesión y vuelve a entrar." });
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: uErr } = await admin.auth.getUser(token);
    if (uErr || !user) {
      console.error("getUser:", uErr?.message);
      return json({ error: `No autenticado: ${uErr?.message || "sesión no válida"}. Cierra sesión y vuelve a entrar.` });
    }

    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin");
    if (!roles || roles.length === 0) return json({ error: "Solo administradores" });

    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const apellidos = typeof body.apellidos === "string" ? body.apellidos.trim() : "";
    if (!email.includes("@")) return json({ error: "Email no válido" });
    if (password.length < 8) return json({ error: "La contraseña debe tener al menos 8 caracteres" });

    // ¿Existe ya la cuenta de acceso?
    let userId: string | null = null;
    for (let page = 1; page <= 50 && !userId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) return json({ error: error.message });
      const found = data.users.find((u) => (u.email || "").toLowerCase() === email);
      if (found) userId = found.id;
      if (data.users.length < 200) break;
    }

    const metadata = { nombre: nombre || null, apellidos: apellidos || null };
    let recuperado = false;
    if (userId) {
      const { error } = await admin.auth.admin.updateUserById(userId, {
        password, email_confirm: true, user_metadata: metadata, ban_duration: "none",
      });
      if (error) return json({ error: error.message });
      recuperado = true;
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: metadata,
      });
      if (error || !data.user) return json({ error: error?.message || "No se pudo crear la cuenta" });
      userId = data.user.id;
    }

    // Perfil: el trigger puede haberlo creado ya; si no, se crea aquí
    const { data: perfil } = await admin.from("profiles").select("user_id").eq("user_id", userId).maybeSingle();
    if (perfil) {
      const cambios: Record<string, unknown> = { email };
      if (nombre) cambios.nombre = nombre;
      if (apellidos) cambios.apellidos = apellidos;
      await admin.from("profiles").update(cambios).eq("user_id", userId);
    } else {
      const { error } = await admin.from("profiles").insert({
        user_id: userId, email, nombre: nombre || email.split("@")[0], apellidos: apellidos || null,
      });
      if (error) return json({ error: `Cuenta creada, pero falló el perfil: ${error.message}` });
    }

    return json({ ok: true, user_id: userId, recuperado });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
