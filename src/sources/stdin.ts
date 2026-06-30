import readline from "node:readline";
import type { BridgeEvent, SourceConfig } from "../types.js";

export function startStdinSource(config: Extract<SourceConfig, { type: "stdin" }>, emit: (event: BridgeEvent) => void): void {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  const agent = config.agent || "dev";
  rl.on("line", line => {
    if (!line.trim()) return;
    emit({
      id: `stdin:${Date.now()}`,
      source: "stdin",
      agent,
      text: line,
      sink: { type: "stdout" }
    });
  });
}
