#!/usr/bin/env node
import { Bridge } from "./bridge.js";
import { loadConfig } from "./config.js";
import { redact } from "./redact.js";

async function main(): Promise<void> {
  const config = loadConfig(process.argv[2]);
  const bridge = new Bridge(config);
  await bridge.start();
  console.log("[bridge] started");
}

main().catch(error => {
  console.error(`[bridge] fatal: ${redact(error instanceof Error ? error.message : String(error))}`);
  process.exit(1);
});
