import { execFile } from "node:child_process";
import type { RunnerConfig, RunnerResult } from "../types.js";
import { redact } from "../redact.js";

export async function runAgent(config: RunnerConfig, cwd: string, prompt: string, sessionId?: string): Promise<RunnerResult> {
  if (config.type === "claude") return runClaude(config, cwd, prompt, sessionId);
  return runStdinRunner(config, cwd, prompt);
}

async function runStdinRunner(config: Extract<RunnerConfig, { type: "shell" | "codex" }>, cwd: string, prompt: string): Promise<RunnerResult> {
  const args = config.args || [];
  const env = { ...process.env, ...(config.env || {}) };
  const output = await execWithInput(config.command, args, cwd, env, prompt, config.timeoutMs);
  return { text: output.trim() || "(no output)" };
}

async function runClaude(config: Extract<RunnerConfig, { type: "claude" }>, cwd: string, prompt: string, sessionId?: string): Promise<RunnerResult> {
  const command = config.command || "claude";
  const args = ["-p", prompt, "--output-format", "json", ...(config.args || [])];
  if (config.model) args.push("--model", config.model);
  if (sessionId) args.push("--resume", sessionId);

  const env = { ...process.env, ...(config.env || {}) };
  const stdout = await execNoInput(command, args, cwd, env, config.timeoutMs);
  try {
    const parsed = JSON.parse(stdout) as { result?: string; session_id?: string; is_error?: boolean };
    if (parsed.is_error) throw new Error(parsed.result || "Claude returned an error.");
    return { text: parsed.result || "(no output)", sessionId: parsed.session_id };
  } catch (error) {
    if (error instanceof SyntaxError) return { text: stdout.trim() || "(no output)", sessionId };
    throw error;
  }
}

function execWithInput(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, input: string, timeoutMs = 900000): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, { cwd, env, timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        error.message = `${error.message}\n${redact(stderr)}`;
        reject(error);
        return;
      }
      resolve(stdout);
    });
    child.stdin?.end(input);
  });
}

function execNoInput(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, timeoutMs = 900000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd, env, timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        error.message = `${error.message}\n${redact(stderr)}`;
        reject(error);
        return;
      }
      resolve(stdout);
    });
  });
}
