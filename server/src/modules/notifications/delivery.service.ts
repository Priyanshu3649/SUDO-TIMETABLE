import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

export type DeliveryChannel = "whatsapp" | "email";

export interface DeliveryResult {
  channel: DeliveryChannel;
  status: "sent" | "failed" | "skipped";
  providerMessageId?: string;
  error?: string;
}

export const deliveryService = {
  sendWhatsApp: async ({
    to,
    templateName,
    parameters,
  }: {
    to: string | null | undefined;
    templateName: string;
    parameters: string[];
  }): Promise<DeliveryResult> => {
    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!to || !token || !phoneNumberId) {
      return {
        channel: "whatsapp",
        status: "skipped",
        error: "WhatsApp recipient or provider credentials not configured.",
      };
    }

    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to,
            type: "template",
            template: {
              name: templateName,
              language: { code: "en" },
              components: [
                {
                  type: "body",
                  parameters: parameters.map((text) => ({ type: "text", text })),
                },
              ],
            },
          }),
        },
      );

      if (!response.ok) {
        return {
          channel: "whatsapp",
          status: "failed",
          error: `WhatsApp API HTTP ${response.status}`,
        };
      }

      const data = (await response.json()) as { messages?: Array<{ id?: string }> };
      return {
        channel: "whatsapp",
        status: "sent",
        providerMessageId: data.messages?.[0]?.id,
      };
    } catch (error) {
      return {
        channel: "whatsapp",
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown WhatsApp error",
      };
    }
  },
};

let cachedTransport: Transporter | null = null;
let cachedTransportKey: string | null = null;

const getEmailTransport = (host: string): Transporter => {
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const key = `${host}:${port}:${user ?? ""}:${pass ? "set" : ""}`;

  if (cachedTransport && cachedTransportKey === key) {
    return cachedTransport;
  }

  cachedTransport = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: port === 465,
    auth: user && pass ? { pass, user } : undefined,
  });
  cachedTransportKey = key;

  return cachedTransport;
};

export const sendEmailNotification = async ({
  to,
  subject,
  body,
  listUnsubscribe,
}: {
  to: string | null | undefined;
  subject: string;
  body: string;
  /** RFC 2369/8058 one-click unsubscribe URL — set for marketing email only. */
  listUnsubscribe?: string;
}): Promise<DeliveryResult> => {
  const smtpHost = process.env.SMTP_HOST;
  if (!to || !smtpHost) {
    return {
      channel: "email",
      status: "skipped",
      error: "Email recipient or SMTP_HOST not configured.",
    };
  }

  try {
    const transport = getEmailTransport(smtpHost);
    const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "no-reply@localhost";
    const info: { messageId?: string } = await transport.sendMail({
      from,
      headers: listUnsubscribe
        ? {
            "List-Unsubscribe": `<${listUnsubscribe}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          }
        : undefined,
      html: body,
      subject,
      text: body,
      to,
    });

    return {
      channel: "email",
      status: "sent",
      providerMessageId: info.messageId,
    };
  } catch (error) {
    return {
      channel: "email",
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown email error",
    };
  }
};
