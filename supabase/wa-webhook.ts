// שירות בענן (Supabase Edge Function בשם wa-webhook, בלי בדיקת JWT).
// Telnyx שולח לכאן כל הודעת וואטסאפ: הודעה של לקוח, הודעה שבני שלח מהטלפון, ועדכוני מסירה.
// הכתובת שמוגדרת ב-Telnyx: https://<project>.supabase.co/functions/v1/wa-webhook?k=<WA_HOOK_KEY>
// סודות: WA_HOOK_KEY, WA_WORKSPACE_ID, ואם קיים גם TELNYX_PUBLIC_KEY (לבדיקת החתימה של Telnyx).
// על הודעה נכנסת נשלחת גם התראה לטלפון, עם אותם מפתחות של notify-order (VAPID_*).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const ok = (body: unknown = { ok: true }, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const serviceKey = () => {
  try { const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const k = keys.default || Object.values(keys)[0]; if (k) return String(k); } catch { /* המפתח הישן */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
};
const digits = (s: unknown) => String(s || "").replace(/\D/g, "");
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// בדיקת החתימה של Telnyx (Ed25519 על "timestamp|body")
async function signed(req: Request, raw: string) {
  const pub = Deno.env.get("TELNYX_PUBLIC_KEY");
  if (!pub) return true;
  const sig = req.headers.get("telnyx-signature-ed25519");
  const ts = req.headers.get("telnyx-timestamp");
  if (!sig || !ts) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 600) return false;
  try {
    const key = await crypto.subtle.importKey("raw", b64(pub.trim()), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, b64(sig), new TextEncoder().encode(`${ts}|${raw}`));
  } catch { return false; }
}

const MEDIA = ["image", "video", "audio", "document", "sticker"];
function content(body: Record<string, any>) {
  const kind = String(body?.type || "text");
  if (kind === "text") return { kind, body: body.text?.body || "", media: null };
  if (MEDIA.includes(kind)) {
    const m = body[kind] || {};
    return { kind, body: m.caption || m.filename || "", media: { url: m.url || null, id: m.id || null, mime: m.mime_type || null, filename: m.filename || null } };
  }
  if (kind === "location") { const l = body.location || {}; return { kind, body: [l.name, l.address].filter(Boolean).join(" · ") || "מיקום", media: { lat: l.latitude, lng: l.longitude } }; }
  if (kind === "button") return { kind: "text", body: body.button?.text || "", media: null };
  if (kind === "interactive") { const i = body.interactive || {}; return { kind: "text", body: i.button_reply?.title || i.list_reply?.title || "", media: null }; }
  if (kind === "reaction") return { kind, body: body.reaction?.emoji || "", media: null };
  if (kind === "contacts") return { kind, body: (body.contacts || []).map((c: any) => c.name?.formatted_name).filter(Boolean).join(", "), media: null };
  return { kind, body: "", media: null };
}

async function notify(sb: any, ws: string, phone: string, name: string, text: string) {
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return;
  webpush.setVapidDetails("https://benir3111-lgtm.github.io/vi-vilonot-orders", pub, priv);
  const { data: subs } = await sb.from("records").select("id, data").eq("workspace_id", ws).eq("table_name", "push_subs");
  const payload = JSON.stringify({ title: `וואטסאפ · ${name || "+" + phone}`, body: text.slice(0, 120) || "הודעה חדשה", url: `./#/x/chats?p=${phone}`, tag: `wa-${phone}` });
  await Promise.all((subs || []).filter((s: any) => s.data?.endpoint && s.data?.keys).map(async (s: any) => {
    try { await webpush.sendNotification({ endpoint: s.data.endpoint, keys: s.data.keys }, payload, { TTL: 86400 }); }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await sb.from("records").delete().eq("id", s.id); }
  }));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return ok({ ok: true, service: "wa-webhook" });
  const url = new URL(req.url);
  if (!Deno.env.get("WA_HOOK_KEY") || url.searchParams.get("k") !== Deno.env.get("WA_HOOK_KEY")) return ok({ error: "forbidden" }, 403);
  const raw = await req.text();
  if (!(await signed(req, raw))) return ok({ error: "bad signature" }, 401);
  let ev: any; try { ev = JSON.parse(raw); } catch { return ok({ error: "bad json" }, 400); }
  const type = ev?.data?.event_type || "";
  const p = ev?.data?.payload || {};
  const ws = Deno.env.get("WA_WORKSPACE_ID")!;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey());

  // עדכון מסירה להודעה שנשלחה מהאפליקציה
  if (type === "message.sent" || type === "message.finalized" || type === "message.delivered" || type === "message.read") {
    const st = p.to?.[0]?.status || type.split(".")[1];
    if (p.id) await sb.from("wa_messages").update({ status: st }).eq("wa_id", p.id);
    return ok();
  }

  if (type !== "message.received" && type !== "message.echo") return ok({ skip: type });
  if (String(p.type || "").toUpperCase() !== "WHATSAPP" && p.type) return ok({ skip: "not whatsapp" });
  const body = p.body || {};
  const inbound = type === "message.received";

  // לקוח מחק הודעה: מסמנים אותה
  if (body.type === "revoke") {
    const target = body.revoke?.original_message_id || body.revoke?.id;
    if (target) await sb.from("wa_messages").update({ body: "ההודעה נמחקה", kind: "deleted" }).or(`wa_id.eq.${target},media->>foreign_id.eq.${target}`);
    return ok();
  }
  if (body.type === "edit") {
    const e = body.edit || {};
    const target = e.original_message_id || e.id;
    const text = e.text?.body || e.message?.text?.body || e.caption;
    if (target && text) await sb.from("wa_messages").update({ body: text + " (נערכה)" }).eq("media->>foreign_id", target);
    return ok();
  }

  const phone = digits(inbound ? (p.from?.phone_number || body.from) : (Array.isArray(p.to) ? p.to[0]?.phone_number : p.to));
  if (!phone) return ok({ skip: "no phone" });
  const c = content(body);
  const media = { ...(c.media || {}), foreign_id: body.foreign_id || null };
  const name = inbound ? (p.from?.name || body.profile?.name || body.contact?.name || null) : null;
  const row = {
    workspace_id: ws,
    wa_id: p.id || body.id || body.foreign_id,
    phone,
    name,
    direction: inbound ? "in" : "out",
    origin: inbound ? "customer" : "phone_app",
    kind: c.kind,
    body: c.body,
    media,
    status: inbound ? null : "sent",
    seen: !inbound,
    created_at: body.timestamp ? new Date(Number(body.timestamp) * 1000).toISOString() : (ev.data.occurred_at || new Date().toISOString()),
  };
  const { error } = await sb.from("wa_messages").upsert(row, { onConflict: "wa_id", ignoreDuplicates: true });
  if (error) return ok({ error: error.message }, 500);
  if (inbound && c.kind !== "reaction") {
    try { await notify(sb, ws, phone, name || "", c.body || (MEDIA.includes(c.kind) ? "📎 קובץ" : "")); } catch { /* ההתראה לא חובה */ }
  }
  return ok();
});
