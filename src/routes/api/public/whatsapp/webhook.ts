import { createFileRoute } from "@tanstack/react-router";
import { WebhookError, verifyWebhookRequest } from "@lovable.dev/webhooks-js";

// Delivery updates from WhatsApp, forwarded and signed by the Lovable connector.
export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) return new Response("WhatsApp is not connected", { status: 503 });
        const deliveryId = request.headers.get("x-lovable-delivery") ?? "";
        const event = request.headers.get("x-lovable-event") ?? "";
        let payload: unknown;
        try {
          ({ payload } = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 }));
        } catch (e) {
          if (e instanceof WebhookError) return new Response("Invalid signature", { status: 401 });
          throw e;
        }
        if (!deliveryId || !event) return new Response("Missing delivery headers", { status: 400 });
        try {
          const { receiveEvent } = await import("@/lib/whatsapp.server");
          await receiveEvent(deliveryId, event, payload);
        } catch (e) {
          console.error(e);
          return new Response("Could not store the event", { status: 500 });
        }
        return new Response("ok");
      },
    },
  },
});
