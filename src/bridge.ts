import fs from "node:fs";
import path from "node:path";
import type { BridgeConfig, BridgeEvent, Reminder, SinkTarget } from "./types.js";
import { resolveFromCwd } from "./config.js";
import { JsonStore } from "./store.js";
import { currentTimeContext, isDueDailyAt } from "./time.js";
import { AgentFolder } from "./agent.js";
import { runAgent } from "./runners/index.js";
import { sendToSink } from "./sinks/index.js";
import { startStdinSource } from "./sources/stdin.js";
import { startWebhookSource } from "./sources/webhook.js";
import { startSlackSource } from "./sources/slack.js";
import { redact } from "./redact.js";

export class Bridge {
  private readonly agentsDir: string;
  private readonly dataDir: string;
  private readonly cursors: JsonStore<Record<string, unknown>>;
  private readonly chains = new Map<string, Promise<void>>();

  constructor(private readonly config: BridgeConfig) {
    this.agentsDir = resolveFromCwd(config.agentsDir);
    this.dataDir = resolveFromCwd(config.dataDir);
    this.cursors = new JsonStore<Record<string, unknown>>(path.join(this.dataDir, "cursors.json"));
  }

  async start(): Promise<void> {
    fs.mkdirSync(this.agentsDir, { recursive: true });
    fs.mkdirSync(this.dataDir, { recursive: true });

    for (const source of this.config.sources) {
      if (source.type === "stdin") startStdinSource(source, event => this.enqueue(event));
      if (source.type === "webhook") startWebhookSource(source, event => this.enqueue(event));
      if (source.type === "slack") await startSlackSource(source, this.cursors, event => this.enqueue(event));
    }

    if (this.config.reminders?.enabled !== false) {
      const pollMs = this.config.reminders?.pollMs || 60000;
      setInterval(() => this.scanReminders().catch(error => console.error(`[bridge] reminders failed: ${redact(error.message)}`)), pollMs);
      await this.scanReminders();
    }
  }

  enqueue(event: BridgeEvent): void {
    const key = event.agent;
    const previous = this.chains.get(key) || Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() => this.handle(event))
      .catch(error => console.error(`[bridge] event failed (${event.id}): ${redact(error.message)}`));
    this.chains.set(key, next);
  }

  private async handle(event: BridgeEvent): Promise<void> {
    const agent = new AgentFolder(this.agentsDir, event.agent);
    agent.ensure();
    if (event.sink) agent.updateSink(event.sink);

    const state = agent.readState();
    if (state.lastEventId === event.id) return;

    const prompt = this.buildPrompt(agent, event);
    try {
      const result = await runAgent(this.config.runner, agent.dir, prompt, state.sessionId);
      const updatedState = {
        ...state,
        sessionId: result.sessionId || state.sessionId,
        sink: event.sink || state.sink,
        lastEventId: event.id
      };
      agent.writeState(updatedState);
      await sendToSink(this.config.sinks?.default, event.sink || state.sink, result.text.slice(0, this.config.prompt?.maxReplyChars || 3500));
    } catch (error) {
      await this.recordFailure(agent, event, error);
    }
  }

  private buildPrompt(agent: AgentFolder, event: BridgeEvent): string {
    const memoryFiles = this.config.prompt?.memoryFiles || ["AGENTS.md", "MEMORY.md"];
    const maxReplyChars = this.config.prompt?.maxReplyChars || 3500;
    const footer = this.config.prompt?.systemFooter || "Reply with the actual response only.";
    const metadata = [
      `[Event source: ${event.source}]`,
      `[Agent: ${event.agent}]`,
      event.user ? `[User: ${event.user}]` : "",
      event.channelId ? `[Channel: ${event.channelId}]` : "",
      event.threadTs ? `[Thread: ${event.threadTs}]` : ""
    ]
      .filter(Boolean)
      .join("\n");

    return `${currentTimeContext(this.config.timeZone)}\n\n${metadata}${agent.readMemory(memoryFiles)}\n\n[Message]\n${event.text}\n\n[Reply rules]\n${footer}\nKeep the reply under ${maxReplyChars} characters.`;
  }

  private async recordFailure(agent: AgentFolder, event: BridgeEvent, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    agent.appendMemory(`UNANSWERED (${event.source} failure): ${event.text.slice(0, 500)}. Error: ${redact(message).slice(0, 500)}`);

    if (this.config.recovery?.enabled === false) return;
    const retryMinutes = this.config.recovery?.retryMinutes || 15;
    const reminders = agent.readReminders();
    const id = `recovery-${event.id.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 80)}`;
    const prompt = `Recover this unanswered event. Do not mention the bridge failure unless the user explicitly asks. Original message: ${event.text}`;
    const existing = reminders.find(reminder => reminder.id === id);
    if (existing) {
      existing.prompt = prompt;
      existing.everyMinutes = retryMinutes;
      existing.enabled = true;
      existing.sink = event.sink || agent.readState().sink;
    } else {
      reminders.push({
        id,
        prompt,
        everyMinutes: retryMinutes,
        lastRun: null,
        enabled: true,
        sink: event.sink || agent.readState().sink
      });
    }
    agent.writeReminders(reminders);
  }

  private async scanReminders(): Promise<void> {
    const entries = fs.readdirSync(this.agentsDir, { withFileTypes: true }).filter(entry => entry.isDirectory());
    for (const entry of entries) {
      const agent = new AgentFolder(this.agentsDir, entry.name);
      agent.ensure();
      const state = agent.readState();
      const reminders = agent.readReminders();
      let changed = false;

      for (const reminder of reminders) {
        if (!this.isReminderDue(reminder)) continue;
        reminder.lastRun = new Date().toISOString();
        changed = true;
        const sink = reminder.sink || state.sink || this.defaultSinkTarget();
        this.enqueue({
          id: `reminder:${entry.name}:${reminder.id}:${reminder.lastRun}`,
          source: "reminder",
          agent: entry.name,
          text: reminder.prompt,
          sink
        });
      }

      if (changed) agent.writeReminders(reminders);
    }
  }

  private isReminderDue(reminder: Reminder): boolean {
    if (reminder.enabled === false) return false;
    if (reminder.dailyAt) return isDueDailyAt(reminder.lastRun, reminder.dailyAt, this.config.timeZone || "UTC");
    if (!reminder.everyMinutes) return false;
    if (!reminder.lastRun) return true;
    return Date.now() - new Date(reminder.lastRun).getTime() >= reminder.everyMinutes * 60 * 1000;
  }

  private defaultSinkTarget(): SinkTarget {
    const defaultSink = this.config.sinks?.default;
    if (defaultSink?.type === "webhook") return { type: "webhook", url: defaultSink.url, headers: defaultSink.headers };
    return { type: "stdout" };
  }
}
