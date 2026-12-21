// שירות בענן (Supabase Edge Function בשם wa-send, עם בדיקת JWT).
// האפליקציה שולחת לכאן תשובה ללקוח, והשירות שולח אותה בוואטסאפ דרך Telnyx מהמספר העסקי.
// סודות: TELNYX_API_KEY, WA_FROM (המספר העסקי, למשל +9725...), WA_PROFILE_ID (פרופיל ההודעות ב-Telnyx), WA_WORKSPACE_ID.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const serviceKey = () => {
  try { const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const k = keys.default || Object.values(keys)[0]; if (k) return String(k); } catch { /* המפתח הישן */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
};
const anonKey = () => {
  try { const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"); const k = keys.default || Object.values(keys)[0]; if (k) return String(k); } catch { /* המפתח הישן */ }
  return Deno.env.get("SUPABASE_ANON_KEY")!;
};
const digits = (s: unknown) => String(s || "").replace(/\D/g, "");
const intl = (s: unknown) => { let d = digits(s); if (d.startsWith("972")) return d; if (d.startsWith("0")) d = d.slice(1); return "972" + d; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const ws = Deno.env.get("WA_WORKSPACE_ID")!;
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  // בודקים שמי ששולח מחובר וחבר בצוות של העסק
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, anonKey(), { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: u } = await asUser.auth.getUser(token);
  if (!u?.user?.email || u.user.is_anonymous) return json({ error: "not signed in" }, 401);
  const { data: role } = await asUser.rpc("my_role", { ws });
  if (!role) return json({ error: "not in team" }, 403);

  const body = await req.json().catch(() => ({}));
  if (body.status) {
    const ready = Boolean(Deno.env.get("TELNYX_API_KEY") && Deno.env.get("WA_FROM"));
    return json({ ready, from: Deno.env.get("WA_FROM") || null });
  }
  const text = String(body.text || "").trim();
  const phone = intl(body.to);
  if (!text || phone.length < 11) return json({ error: "missing text or phone" }, 400);
  if (new TextEncoder().encode(text).length > 4096) return json({ error: "too long" }, 400);
  const key = Deno.env.get("TELNYX_API_KEY"), from = Deno.env.get("WA_FROM");
  if (!key || !from) return json({ error: "not connected" }, 503);

  const msg: Record<string, unknown> = { from, to: "+" + phone, whatsapp_message: { type: "text", text: { body: text, preview_url: true } } };
  const profile = Deno.env.get("WA_PROFILE_ID");
  if (profile) msg.messaging_profile_id = profile;
  const r = await fetch("https://api.telnyx.com/v2/messages/whatsapp", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(msg),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = out?.errors?.[0] || {};
    return json({ error: e.detail || e.title || `telnyx ${r.status}`, code: e.code || null }, 502);
  }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey());
  const row = {
    workspace_id: ws, wa_id: out?.data?.id || null, phone, direction: "out", origin: "app",
    kind: "text", body: text, status: out?.data?.to?.[0]?.status || "queued", sent_by: u.user.email, seen: true,
  };
  const { data: saved } = await sb.from("wa_messages").insert(row).select().maybeSingle();
  return json({ ok: true, message: saved || row });
});
