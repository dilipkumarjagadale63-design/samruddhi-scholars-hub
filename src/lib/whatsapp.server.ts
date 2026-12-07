// Server-only: WhatsApp Business messages through the Lovable connector gateway.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import {
  attendanceMessage,
  feeReminderMessage,
  feeSummary,
  messageDate,
  monthNameIST,
  todayIST,
  type SendResult,
  type WhatsappMessage,
  type WhatsappSettings,
  type WhatsappStatus,
} from "@/lib/classes";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/whatsapp";
const LANGUAGE = "en";

/** Approved-template wording is built from the same functions as the app's own text. */
export const TEMPLATES = {
  present: {
    name: "samruddhi_present",
    text: attendanceMessage("{{1}}", "{{2}}", true),
    example: ["Rahul Patil", "07 Dec 2026"],
  },
  absent: {
    name: "samruddhi_absent",
    text: attendanceMessage("{{1}}", "{{2}}", false),
    example: ["Rahul Patil", "07 Dec 2026"],
  },
  fee: {
    name: "samruddhi_fee_reminder",
    text: feeReminderMessage("{{1}}", "{{2}}", "{{3}}"),
    example: ["Rahul Patil", "December", "4000"],
  },
} as const;
export type TemplateKey = keyof typeof TEMPLATES;

function keys() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const wa = process.env["WHATSAPP_API_KEY"];
  return lovable && wa ? { lovable, wa } : null;
}

export const whatsappConnected = () => keys() !== null;

async function gateway(path: string, init?: { method?: string; body?: unknown }) {
  const k = keys();
  if (!k) throw new Error("WhatsApp ajun connect kele nahi.");
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${k.lovable}`,
      "X-Connection-Api-Key": k.wa,
      "Content-Type": "application/json",
    },
    ...(init?.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`WhatsApp request failed [${response.status}]: ${text}`);
    throw new Error(`WhatsApp [${response.status}]: ${text.slice(0, 400)}`);
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// ---------- settings ----------
const DEFAULT_SETTINGS: WhatsappSettings = { attendance: true, feeReminder: true };

export async function getSettings(): Promise<WhatsappSettings> {
  const r = await db.from("app_settings").select("value").eq("key", "whatsapp").maybeSingle();
  if (r.error) throw r.error;
  const v = (r.data?.value ?? {}) as Partial<WhatsappSettings>;
  return {
    attendance: v.attendance ?? DEFAULT_SETTINGS.attendance,
    feeReminder: v.feeReminder ?? DEFAULT_SETTINGS.feeReminder,
  };
}

export async function saveSettings(value: WhatsappSettings) {
  const r = await db
    .from("app_settings")
    .upsert({ key: "whatsapp", value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (r.error) throw r.error;
}

// ---------- sending ----------
export type Outgoing = {
  refKey: string;
  studentId: string | null;
  studentName: string;
  /** 10-digit Indian mobile */
  mobile: string;
  template: TemplateKey;
  params: string[];
  body: string;
};

async function sendTemplate(to: string, template: TemplateKey, params: string[]) {
  const json = await gateway("/messages", {
    method: "POST",
    body: {
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: TEMPLATES[template].name,
        language: { code: LANGUAGE },
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
      },
    },
  });
  const id = (json["messages"] as { id?: string }[] | undefined)?.[0]?.id;
  if (!id) throw new Error("WhatsApp ne message id dila nahi.");
  return id;
}

/** Records each message once (by refKey), sends the new ones and stores the outcome. */
export async function queueAndSend(items: Outgoing[]): Promise<SendResult> {
  const result: SendResult = { whatsapp: "sent", sent: 0, failed: 0, error: null };
  if (items.length === 0) return result;
  const inserted = await db
    .from("whatsapp_messages")
    .upsert(
      items.map((m) => ({
        ref_key: m.refKey,
        student_id: m.studentId,
        student_name: m.studentName,
        to_mobile: `91${m.mobile}`,
        kind: m.template,
        body: m.body,
      })),
      { onConflict: "ref_key", ignoreDuplicates: true },
    )
    .select("id, ref_key");
  if (inserted.error) throw inserted.error;
  const byKey = new Map(items.map((m) => [m.refKey, m]));
  const rows = inserted.data ?? [];

  async function sendOne(row: { id: string; ref_key: string }) {
    const m = byKey.get(row.ref_key);
    if (!m) return;
    let update: { wa_message_id?: string; status: string; error?: string; failed_at?: string };
    try {
      update = { wa_message_id: await sendTemplate(`91${m.mobile}`, m.template, m.params), status: "accepted" };
      result.sent++;
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      update = { status: "failed", error, failed_at: new Date().toISOString() };
      result.failed++;
      result.error ??= error;
    }
    const saved = await db.from("whatsapp_messages").update(update).eq("id", row.id);
    if (saved.error) console.error(saved.error);
  }

  for (let i = 0; i < rows.length; i += 8) {
    await Promise.all(rows.slice(i, i + 8).map(sendOne));
  }
  // Delivery updates that arrived before the ids above were saved can now be matched.
  if (result.sent > 0) await processPendingEvents(20).catch((e) => console.error(e));
  return result;
}

/** Monthly fee reminder to every student with fee still remaining. */
export async function runFeeReminders(now: Date = new Date()) {
  if (!whatsappConnected()) return { whatsapp: "off" as const, sent: 0, failed: 0 };
  if (!(await getSettings()).feeReminder) return { whatsapp: "paused" as const, sent: 0, failed: 0 };
  const [st, rc] = await Promise.all([
    db.from("students").select("id, name, mobile, parent_mobile").eq("active", true).is("deleted_at", null),
    db.from("fee_receipts").select("student_id, tappa").is("cancelled_at", null),
  ]);
  if (st.error) throw st.error;
  if (rc.error) throw rc.error;
  const month = monthNameIST(now);
  const ym = todayIST(now).slice(0, 7);
  const items: Outgoing[] = [];
  for (const s of st.data ?? []) {
    const paid = (rc.data ?? []).filter((r) => r.student_id === s.id).map((r) => r.tappa);
    const remaining = feeSummary(paid).remaining;
    if (remaining <= 0) continue;
    items.push({
      refKey: `fee:${s.id}:${ym}`,
      studentId: s.id,
      studentName: s.name,
      mobile: s.parent_mobile ?? s.mobile,
      template: "fee",
      params: [s.name, month, String(remaining)],
      body: feeReminderMessage(s.name, month, remaining),
    });
  }
  const r = await queueAndSend(items);
  return { whatsapp: "sent" as const, sent: r.sent, failed: r.failed };
}

export function sendTest(mobile: string) {
  const date = messageDate(todayIST());
  return queueAndSend([
    {
      refKey: `test:${Date.now()}`,
      studentId: null,
      studentName: "Test",
      mobile,
      template: "present",
      params: ["Test Student", date],
      body: attendanceMessage("Test Student", date, true),
    },
  ]);
}

// ---------- templates + status ----------
async function templateStatuses() {
  const json = await gateway("/message_templates?fields=name,status,language&limit=200");
  const list = (json["data"] as { name: string; status: string }[] | undefined) ?? [];
  return Object.values(TEMPLATES).map((t) => ({
    name: t.name,
    status: list.find((x) => x.name === t.name)?.status ?? "MISSING",
  }));
}

/** Submits the three message templates to Meta for approval (skips ones that already exist). */
export async function createTemplates() {
  const current = await templateStatuses();
  const errors: string[] = [];
  for (const t of Object.values(TEMPLATES)) {
    if (current.find((c) => c.name === t.name)?.status !== "MISSING") continue;
    try {
      await gateway("/message_templates", {
        method: "POST",
        body: {
          name: t.name,
          language: LANGUAGE,
          category: "UTILITY",
          components: [{ type: "BODY", text: t.text, example: { body_text: [t.example] } }],
        },
      });
    } catch (e) {
      errors.push(`${t.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (errors.length) throw new Error(errors.join(" | "));
}

export async function whatsappStatus(): Promise<WhatsappStatus> {
  const settings = await getSettings();
  const log = await db
    .from("whatsapp_messages")
    .select("id, student_name, to_mobile, kind, body, status, error, created_at")
    .order("created_at", { ascending: false })
    .limit(30);
  if (log.error) throw log.error;
  const messages = (log.data ?? []).map(
    (m): WhatsappMessage => ({
      id: m.id,
      studentName: m.student_name,
      toMobile: m.to_mobile,
      kind: m.kind,
      body: m.body,
      status: m.status,
      error: m.error,
      createdAt: m.created_at,
    }),
  );
  const missing = Object.values(TEMPLATES).map((t) => ({ name: t.name, status: "MISSING" }));
  if (!whatsappConnected()) {
    return { connected: false, number: null, error: null, templates: missing, settings, messages };
  }
  try {
    const [phone, templates] = await Promise.all([
      gateway("/phone_number?fields=display_phone_number"),
      templateStatuses(),
    ]);
    return {
      connected: true,
      number: (phone["display_phone_number"] as string | undefined) ?? null,
      error: null,
      templates,
      settings,
      messages,
    };
  } catch (e) {
    return {
      connected: true,
      number: null,
      error: e instanceof Error ? e.message : String(e),
      templates: missing,
      settings,
      messages,
    };
  }
}

// ---------- delivery callbacks ----------
type StatusUpdate = { id?: string; status?: string; timestamp?: string; errors?: unknown };
const ORDER: Record<string, number> = { queued: 0, accepted: 1, sent: 2, delivered: 3, read: 4 };
const TIME_COL = { sent: "sent_at", delivered: "delivered_at", read: "read_at", failed: "failed_at" } as const;

/** Applies one delivery status to our message. False when the message is not saved yet. */
async function applyStatus(s: StatusUpdate): Promise<boolean> {
  if (!s.id || !s.status) return true;
  const found = await db
    .from("whatsapp_messages")
    .select("id, status, sent_at, delivered_at, read_at, failed_at")
    .eq("wa_message_id", s.id)
    .maybeSingle();
  if (found.error) throw found.error;
  const row = found.data;
  if (!row) return false;
  const update: { status?: string; error?: string; sent_at?: string; delivered_at?: string; read_at?: string; failed_at?: string } = {};
  const col = TIME_COL[s.status as keyof typeof TIME_COL];
  // keep the first provider time for each state; a replay must not move it
  if (col && !row[col]) {
    const at = Number(s.timestamp) ? new Date(Number(s.timestamp) * 1000) : new Date();
    update[col] = at.toISOString();
  }
  if (s.status === "failed") {
    // a late "failed" never hides a message that already reached the phone
    if ((ORDER[row.status] ?? 0) < (ORDER["delivered"] ?? 3)) update.status = "failed";
    update.error = JSON.stringify(s.errors ?? []).slice(0, 1000);
  } else if (s.status in ORDER && (row.status === "failed" || (ORDER[s.status] ?? 0) > (ORDER[row.status] ?? 0))) {
    update.status = s.status;
  }
  if (Object.keys(update).length) {
    const saved = await db.from("whatsapp_messages").update(update).eq("id", row.id);
    if (saved.error) throw saved.error;
  }
  return true;
}

type EventRow = { id: number; event: string; payload: unknown; attempts: number; received_at: string };
const GIVE_UP_MS = 3 * 24 * 3600 * 1000;

/** Processes one stored callback. Statuses for messages not saved yet stay pending for a later try. */
export async function processEvent(row: EventRow) {
  const now = new Date().toISOString();
  let done = true;
  if (row.event === "whatsapp.status") {
    const payload = row.payload as { entry?: { changes?: { value?: { statuses?: StatusUpdate[] } }[] }[] };
    const statuses = payload.entry?.[0]?.changes?.[0]?.value?.statuses ?? [];
    for (const s of statuses) {
      if (!(await applyStatus(s))) done = false;
    }
  }
  const expired = Date.now() - new Date(row.received_at).getTime() > GIVE_UP_MS;
  const saved = await db
    .from("whatsapp_webhook_events")
    .update(
      done
        ? { processed_at: now, processing_error: null, attempts: row.attempts + 1, last_tried_at: now }
        : expired
          ? { processed_at: now, processing_error: "no matching message", attempts: row.attempts + 1, last_tried_at: now }
          : { attempts: row.attempts + 1, last_tried_at: now },
    )
    .eq("id", row.id);
  if (saved.error) throw saved.error;
}

/** Recovery: retries unfinished callbacks, least recently tried first so none starve. */
export async function processPendingEvents(limit: number) {
  const pending = await db
    .from("whatsapp_webhook_events")
    .select("id, event, payload, attempts, received_at")
    .is("processed_at", null)
    .order("last_tried_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (pending.error) throw pending.error;
  for (const row of pending.data ?? []) {
    try {
      await processEvent(row);
    } catch (e) {
      console.error(e);
      await db
        .from("whatsapp_webhook_events")
        .update({
          processing_error: e instanceof Error ? e.message : String(e),
          attempts: row.attempts + 1,
          last_tried_at: new Date().toISOString(),
        })
        .eq("id", row.id);
    }
  }
}

/** Stores a verified callback (once per delivery id) and processes it. */
export async function receiveEvent(deliveryId: string, event: string, payload: unknown) {
  const stored = await db
    .from("whatsapp_webhook_events")
    .upsert({ delivery_id: deliveryId, event, payload: payload as never }, { onConflict: "delivery_id", ignoreDuplicates: true });
  if (stored.error) throw stored.error;
  const row = await db
    .from("whatsapp_webhook_events")
    .select("id, event, payload, attempts, received_at, processed_at")
    .eq("delivery_id", deliveryId)
    .single();
  if (row.error) throw row.error;
  if (!row.data.processed_at) await processEvent(row.data);
  await processPendingEvents(10).catch((e) => console.error(e));
}
