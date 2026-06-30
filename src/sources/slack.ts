import { WebClient } from "@slack/web-api";
import type { BridgeEvent, SourceConfig } from "../types.js";

interface SlackCursorStore {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

export async function startSlackSource(
  config: Extract<SourceConfig, { type: "slack" }>,
  cursors: SlackCursorStore,
  emit: (event: BridgeEvent) => void
): Promise<void> {
  const tokenEnv = config.tokenEnv || "SLACK_BOT_TOKEN";
  const token = process.env[tokenEnv];
  if (!token) throw new Error(`Missing Slack token env var: ${tokenEnv}`);

  const client = new WebClient(token);
  const pattern = config.channelPattern ? new RegExp(config.channelPattern) : null;
  const pollMs = config.pollMs || 10000;

  async function poll(): Promise<void> {
    const channels = await listChannels(client, !!config.includePrivate);
    for (const channel of channels) {
      if (!channel.id || !channel.name) continue;
      if (pattern && !pattern.test(channel.name)) continue;

      const cursorKey = `slack:${channel.id}`;
      const oldest = cursors.get(cursorKey);
      const history = await client.conversations.history({
        channel: channel.id,
        oldest,
        inclusive: false,
        limit: 20
      });
      const messages = [...(history.messages || [])].reverse();
      for (const message of messages) {
        if (!message.ts || !message.text || message.bot_id || message.subtype) continue;
        emit({
          id: `slack:${channel.id}:${message.ts}`,
          source: "slack",
          agent: channel.name,
          text: message.text,
          user: message.user,
          channelId: channel.id,
          threadTs: message.thread_ts || message.ts,
          ts: message.ts,
          raw: message,
          sink: { type: "slack", channelId: channel.id, threadTs: message.thread_ts || message.ts }
        });
        cursors.set(cursorKey, message.ts);
      }
    }
  }

  await poll();
  setInterval(() => {
    poll().catch(error => console.error(`[bridge] slack poll failed: ${error.message}`));
  }, pollMs);
}

async function listChannels(client: WebClient, includePrivate: boolean): Promise<Array<{ id?: string; name?: string }>> {
  const channels: Array<{ id?: string; name?: string }> = [];
  let cursor: string | undefined;
  do {
    const response = await client.conversations.list({
      types: includePrivate ? "public_channel,private_channel" : "public_channel",
      exclude_archived: true,
      limit: 200,
      cursor
    });
    channels.push(...((response.channels || []) as Array<{ id?: string; name?: string }>));
    cursor = response.response_metadata?.next_cursor || undefined;
  } while (cursor);
  return channels;
}
