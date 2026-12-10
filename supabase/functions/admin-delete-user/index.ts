// Borra un usuario por completo: bases, roles, perfil y la cuenta de acceso (auth).
// Sin borrar la cuenta de acceso, el email queda ocupado y no se puede volver a registrar.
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
    let userId: string | null = typeof body.user_id === "string" ? body.user_id : null;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    // Buscar por email (cuentas que ya no tienen perfil en la app)
    if (!userId && email) {
      for (let page = 1; page <= 50 && !userId; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (error) return json({ error: error.message });
        const found = data.users.find((u) => (u.email || "").toLowerCase() === email);
        if (found) userId = found.id;
        if (data.users.length < 200) break;
      }
      if (!userId) {
        // Puede quedar un perfil suelto sin cuenta: se limpia igualmente
        const { data: perfiles } = await admin.from("profiles").select("user_id").ilike("email", email);
        for (const p of perfiles || []) {
          await admin.from("base_assignments").delete().eq("user_id", p.user_id);
          await admin.from("user_roles").delete().eq("user_id", p.user_id);
          await admin.from("profiles").delete().eq("user_id", p.user_id);
        }
        return json({ ok: true, cuenta: false, mensaje: "No existe cuenta de acceso con ese email; ya se puede registrar." });
      }
    }
    if (!userId) return json({ error: "Indica user_id o email" });
    if (userId === user.id) return json({ error: "No puedes borrar tu propia cuenta" });

    await admin.from("base_assignments").delete().eq("user_id", userId);
    await admin.from("user_roles").delete().eq("user_id", userId);
    await admin.from("profiles").delete().eq("user_id", userId);

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error && !/not found/i.test(error.message)) {
      // Si hay registros que apuntan al usuario (planes, sondeos, visitas...), la base de datos impide borrarlo.
      // Se conserva el historial: se bloquea la cuenta y se cambia su email para dejar libre el original.
      console.warn("deleteUser falló, se bloquea la cuenta:", error.message);
      const { error: e2 } = await admin.auth.admin.updateUserById(userId, {
        email: `borrado-${userId}@gesbase.invalid`,
        email_confirm: true,
        ban_duration: "876000h",
      });
      if (e2) return json({ error: `${error.message}; tampoco se pudo bloquear: ${e2.message}` });
      return json({ ok: true, cuenta: true, bloqueada: true });
    }
    return json({ ok: true, cuenta: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
