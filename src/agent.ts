import fs from "node:fs";
import path from "node:path";
import type { Reminder, SinkTarget, AgentState } from "./types.js";

export function safeName(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "default";
}

export class AgentFolder {
  readonly dir: string;
  private readonly statePath: string;

  constructor(root: string, agent: string) {
    this.dir = path.join(root, safeName(agent));
    this.statePath = path.join(this.dir, ".bridge", "state.json");
  }

  ensure(): void {
    fs.mkdirSync(path.join(this.dir, ".bridge"), { recursive: true });
    fs.mkdirSync(path.join(this.dir, "attachments"), { recursive: true });
    fs.mkdirSync(path.join(this.dir, "archives"), { recursive: true });
    this.ensureFile("AGENTS.md", "# Agent Instructions\n\nYou are a helpful local agent. Use MEMORY.md when relevant and keep responses concise.\n");
    this.ensureFile("MEMORY.md", "# Memory\n\n- Add durable facts and decisions here.\n");
    this.ensureFile("reminders.json", "[]\n");
  }

  private ensureFile(name: string, contents: string): void {
    const file = path.join(this.dir, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, contents);
  }

  readState(): AgentState {
    try {
      return JSON.parse(fs.readFileSync(this.statePath, "utf8")) as AgentState;
    } catch {
      return {};
    }
  }

  writeState(state: AgentState): void {
    fs.mkdirSync(path.dirname(this.statePath), { recursive: true });
    fs.writeFileSync(this.statePath, JSON.stringify({ ...state, updatedAt: new Date().toISOString() }, null, 2));
  }

  updateSink(sink: SinkTarget): void {
    const state = this.readState();
    this.writeState({ ...state, sink });
  }

  appendMemory(line: string): void {
    fs.appendFileSync(path.join(this.dir, "MEMORY.md"), `\n- [${new Date().toISOString()}] ${line}\n`);
  }

  readMemory(files: string[]): string {
    return files
      .map(file => {
        const fullPath = path.join(this.dir, file);
        if (!fs.existsSync(fullPath)) return "";
        return `\n\n[${file}]\n${fs.readFileSync(fullPath, "utf8").trim()}`;
      })
      .filter(Boolean)
      .join("");
  }

  readReminders(): Reminder[] {
    try {
      const reminders = JSON.parse(fs.readFileSync(path.join(this.dir, "reminders.json"), "utf8")) as Reminder[];
      return Array.isArray(reminders) ? reminders : [];
    } catch {
      return [];
    }
  }

  writeReminders(reminders: Reminder[]): void {
    fs.writeFileSync(path.join(this.dir, "reminders.json"), JSON.stringify(reminders, null, 2) + "\n");
  }
}
