import fs from "node:fs";
import path from "node:path";
import type { BridgeConfig } from "./types.js";

export function loadConfig(configPath = process.env.BRIDGE_CONFIG || "bridge.config.json"): BridgeConfig {
  const absolute = path.resolve(configPath);
  if (!fs.existsSync(absolute)) {
    throw new Error(`Config file not found: ${absolute}. Copy bridge.config.example.json to bridge.config.json first.`);
  }

  const config = JSON.parse(fs.readFileSync(absolute, "utf8")) as BridgeConfig;
  if (!config.agentsDir) config.agentsDir = "agents";
  if (!config.dataDir) config.dataDir = "data";
  if (!config.sources?.length) throw new Error("Config must include at least one source.");
  if (!config.runner?.type) throw new Error("Config must include a runner.");

  return config;
}

export function resolveFromCwd(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
}
