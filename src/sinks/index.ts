import { WebClient } from "@slack/web-api";
import type { SinkConfig, SinkTarget } from "../types.js";

export async function sendToSink(defaultSink: SinkConfig | undefined, target: SinkTarget | undefined, text: string): Promise<void> {
  const resolved = target || defaultSink || { type: "stdout" as const };

  if (resolved.type === "stdout") {
    process.stdout.write(`${text}\n`);
    return;
  }

  if (resolved.type === "slack") {
    if (!("channelId" in resolved)) throw new Error("Slack sink target requires channelId.");
    const tokenEnv = defaultSink?.type === "slack" ? defaultSink.tokenEnv || "SLACK_BOT_TOKEN" : "SLACK_BOT_TOKEN";
    const token = process.env[tokenEnv];
    if (!token) throw new Error(`Missing Slack token env var: ${tokenEnv}`);
    const client = new WebClient(token);
    await client.chat.postMessage({
      channel: resolved.channelId,
      thread_ts: resolved.threadTs,
      text
    });
    return;
  }

  if (resolved.type === "webhook") {
    const response = await fetch(resolved.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(resolved.headers || {})
      },
      body: JSON.stringify({ text })
    });
    if (!response.ok) throw new Error(`Webhook sink failed: ${response.status} ${await response.text()}`);
  }
}
