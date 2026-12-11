<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Login is custom, not Cloud Auth: server functions issue a random session token (stored hashed in `app_sessions`), the browser keeps it in localStorage and sends it with every call. Why: students log in with mobile + password and Sir with an ID + password, which Cloud Auth cannot model.
- All tables are locked (RLS on, no policies, service-role grants only); every read and write goes through `src/lib/classes.functions.ts` → `src/lib/classes.server.ts`, which checks the session role first. Why: the browser must never reach student data directly.
- The admin password exists only as a PBKDF2 hash in `admin_credentials`; never put the plain password in code, migrations or tests. Why: the repo and bundle must not leak it.
- Fee, attendance and marks rules live in `src/lib/classes.ts` (browser-safe) and are covered by `src/test/classes.test.ts`. Why: one source of truth for both dashboards.
- Student photos are resized in the browser to a small square JPEG and stored as a data URL in `students.photo`. Why: avoids a storage bucket for a small class list.
- Server functions return `Result<T>` (`ok` / `error` / `unauthorized`) instead of throwing. Why: error text must reach the user unchanged in production.
- Dashboards refresh from a data-free realtime signal (`use-live-updates`) with slow polling as a fallback. Why: Sir's changes must appear without a refresh, and no student data may travel over the public channel.
- WhatsApp messages are wa.me links opened from Sir's phone (`WhatsAppQueue`); there is no WhatsApp API, webhook or cron. Why: the owner wants no API; a browser can open only one chat per tap.
- App text is written in Roman-script Marathi and used as the translation key; English lives in `src/lib/i18n.ts`, read through `useT()` (or `tr()` under a component that calls `useLang()`). Why: one toggle must switch the whole app.
- Videos are files in the private `videos` bucket, uploaded with a server-issued signed upload URL and played through signed URLs, or plain https links. Why: only logged-in users may watch, and the browser never gets storage rights.
- Installability is manifest-only (no service worker). Why: a service worker would serve stale pages in preview and is not needed for the install prompt.
- Parent calls are `tel:` links opened from Sir's phone (`CallQueue`); no telephony API or TTS-in-call. Why: a browser cannot dial, speak into a call or see call state, and the owner wants only Sir's own number.
