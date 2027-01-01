import type {
  DeliveryChannel,
  DeliveryStatus,
  NotificationOutbox,
  Prisma,
  PrismaClient,
} from "@prisma/client";

import { getPrisma } from "../../config/prisma.js";
import { deliveryService, sendEmailNotification, type DeliveryResult } from "./delivery.service.js";

const BATCH_SIZE = 20;
const DEFAULT_INTERVAL_MS = 15_000;
const MAX_RETRY_COUNT = 5;

let timer: NodeJS.Timeout | null = null;
let tickRunning = false;

const toDeliveryChannel = (channel: string): DeliveryChannel => {
  switch (channel.toLowerCase()) {
    case "email":
      return "Email";
    case "whatsapp":
      return "WhatsApp";
    case "webpush":
      return "WebPush";
    default:
      return "InApp";
  }
};

const resolveRecipientEmail = async (
  prisma: PrismaClient,
  recipientId: string,
): Promise<string | null> => {
  const user = await prisma.user.findUnique({
    select: { email: true },
    where: { id: recipientId },
  });

  return user?.email ?? null;
};

const resolveRecipientPhone = async (
  prisma: PrismaClient,
  recipientId: string,
): Promise<string | null> => {
  const teacher = await prisma.teacher.findFirst({
    select: { phone: true, whatsappNumber: true },
    where: { userId: recipientId },
  });

  return teacher?.whatsappNumber ?? teacher?.phone ?? null;
};

const deliver = async (prisma: PrismaClient, row: NotificationOutbox): Promise<DeliveryResult> => {
  const channel = row.channel.toLowerCase();

  if (channel === "email") {
    const to = await resolveRecipientEmail(prisma, row.recipientId);
    const postalAddress = process.env.EMAIL_POSTAL_ADDRESS?.trim();

    return sendEmailNotification({
      body: postalAddress
        ? `${row.body}\n\n—\nSudo Timetable · ${postalAddress}`
        : row.body,
      subject: row.subject ?? "Notification",
      to,
    });
  }

  if (channel === "whatsapp") {
    const to = await resolveRecipientPhone(prisma, row.recipientId);

    return deliveryService.sendWhatsApp({
      parameters: [row.body],
      templateName: row.templateRef ?? "notification_update",
      to,
    });
  }

  return {
    channel: "email",
    status: "skipped",
    error: `Unsupported outbox channel: ${row.channel}`,
  };
};

const insertDeliveryLog = async ({
  failureReason,
  providerResponse,
  retryCount,
  row,
  sentAt,
  status,
}: {
  failureReason: string | null;
  providerResponse: Prisma.InputJsonValue | null;
  retryCount: number;
  row: NotificationOutbox;
  sentAt: Date | null;
  status: DeliveryStatus;
}): Promise<void> => {
  if (!row.schoolId) {
    console.warn(
      `[notification-worker] Skipping delivery log for outbox ${row.id}: schoolId is not set.`,
    );
    return;
  }

  try {
    const prisma = await getPrisma();

    await prisma.notificationDeliveryLog.create({
      data: {
        channel: toDeliveryChannel(row.channel),
        deliveredAt: status === "Sent" ? sentAt : null,
        failureReason,
        providerResponse: providerResponse ?? undefined,
        recipientUserId: row.recipientId,
        retryCount,
        schoolId: row.schoolId,
        sentAt,
        status,
        templateRef: row.templateRef ?? null,
      },
    });
  } catch (error) {
    console.error(`[notification-worker] Failed to write delivery log for outbox ${row.id}`, error);
  }
};

const processRow = async (prisma: PrismaClient, row: NotificationOutbox): Promise<void> => {
  let result: DeliveryResult;

  try {
    result = await deliver(prisma, row);
  } catch (error) {
    result = {
      channel: row.channel.toLowerCase() === "whatsapp" ? "whatsapp" : "email",
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown delivery error",
    };
  }

  const now = new Date();

  if (result.status === "sent") {
    await prisma.notificationOutbox.update({
      data: {
        lastError: null,
        sentAt: now,
        status: "Sent",
      },
      where: { id: row.id },
    });

    await insertDeliveryLog({
      failureReason: null,
      providerResponse: { providerMessageId: result.providerMessageId ?? null },
      retryCount: row.retryCount,
      row,
      sentAt: now,
      status: "Sent",
    });

    return;
  }

  const retryCount = row.retryCount + 1;
  const exhausted = retryCount >= MAX_RETRY_COUNT;
  const lastError = result.error ?? "Delivery failed";

  await prisma.notificationOutbox.update({
    data: {
      lastError,
      retryCount,
      status: exhausted ? "Failed" : "Pending",
    },
    where: { id: row.id },
  });

  await insertDeliveryLog({
    failureReason: lastError,
    providerResponse: null,
    retryCount,
    row,
    sentAt: null,
    status: "Failed",
  });
};

const runTick = async (): Promise<void> => {
  if (tickRunning) {
    return;
  }

  tickRunning = true;

  try {
    const prisma = await getPrisma();
    const rows = await prisma.notificationOutbox.findMany({
      orderBy: { createdAt: "asc" },
      take: BATCH_SIZE,
      where: { status: "Pending" },
    });

    for (const row of rows) {
      try {
        await processRow(prisma, row);
      } catch (error) {
        console.error(`[notification-worker] Failed to process outbox ${row.id}`, error);
      }
    }
  } catch (error) {
    console.error("[notification-worker] Tick failed; is the database available?", error);
  } finally {
    tickRunning = false;
  }
};

export const startNotificationWorker = (): void => {
  if (timer) {
    return;
  }

  const parsedInterval = Number(process.env.NOTIFICATION_WORKER_INTERVAL_MS ?? DEFAULT_INTERVAL_MS);
  const intervalMs =
    Number.isFinite(parsedInterval) && parsedInterval > 0 ? parsedInterval : DEFAULT_INTERVAL_MS;

  timer = setInterval(() => {
    void runTick();
  }, intervalMs);
  timer.unref();

  console.info(`[notification-worker] Started with interval ${intervalMs}ms.`);
  void runTick();
};

export const stopNotificationWorker = (): void => {
  if (!timer) {
    return;
  }

  clearInterval(timer);
  timer = null;
  console.info("[notification-worker] Stopped.");
};
