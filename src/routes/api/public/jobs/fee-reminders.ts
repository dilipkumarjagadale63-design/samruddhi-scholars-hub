import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Runs on the 1st of every month at 9:00 AM India time.
export const Route = createFileRoute("/api/public/jobs/fee-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        try {
          const { runFeeReminders } = await import("@/lib/whatsapp.server");
          return Response.json(await runFeeReminders());
        } catch (e) {
          console.error(e);
          return new Response("Fee reminders failed", { status: 500 });
        }
      },
    },
  },
});
