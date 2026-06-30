import http from "node:http";
import type { BridgeEvent, SourceConfig } from "../types.js";

export function startWebhookSource(config: Extract<SourceConfig, { type: "webhook" }>, emit: (event: BridgeEvent) => void): void {
  const port = config.port || 8787;
  const route = config.path || "/event";
  const agentField = config.agentField || "agent";

  const server = http.createServer((req, res) => {
    if (req.method !== "POST" || new URL(req.url || "/", `http://${req.headers.host}`).pathname !== route) {
      res.writeHead(404);
      res.end("not found");
      return;
    }

    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 2_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const agent = String(payload[agentField] || "webhook");
        const text = String(payload.text || payload.message || body);
        emit({
          id: `webhook:${Date.now()}:${Math.random().toString(16).slice(2)}`,
          source: "webhook",
          agent,
          text,
          raw: payload
        });
        res.writeHead(202, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (error) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }));
      }
    });
  });

  server.listen(port, () => {
    console.log(`[bridge] webhook source listening on http://localhost:${port}${route}`);
  });
}
