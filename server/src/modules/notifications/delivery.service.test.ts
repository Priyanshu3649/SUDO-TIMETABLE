import { afterEach, describe, expect, it } from "vitest";

import { sendEmailNotification, type DeliveryResult } from "./delivery.service.js";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("sendEmailNotification", () => {
  it("skips delivery when SMTP_HOST is missing", async () => {
    delete process.env.SMTP_HOST;

    const result = await sendEmailNotification({
      body: "Body",
      subject: "Subject",
      to: "recipient@example.test",
    });

    expect(result.channel).toBe("email");
    expect(result.status).toBe("skipped");
    expect(result.error).toBeTypeOf("string");
  });

  it("skips delivery when the recipient is missing", async () => {
    process.env.SMTP_HOST = "smtp.example.test";

    const result = await sendEmailNotification({
      body: "Body",
      subject: "Subject",
      to: null,
    });

    expect(result).toEqual({
      channel: "email",
      error: expect.any(String),
      status: "skipped",
    });
  });

  it("returns a DeliveryResult-shaped object without performing network calls", async () => {
    delete process.env.SMTP_HOST;

    const result: DeliveryResult = await sendEmailNotification({
      body: "Body",
      subject: "Subject",
      to: "recipient@example.test",
    });

    expect(["sent", "failed", "skipped"]).toContain(result.status);
    expect(result.channel).toBe("email");
  });
});
