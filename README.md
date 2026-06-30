# Agent Bridge

Agent Bridge turns messages, webhooks, and schedules into long-lived local agent sessions with memory.

It is a small local-first bridge:

```txt
event source -> agent folder -> prompt -> runner -> sink
```

Each agent is just a folder:

```txt
agents/my-agent/
  AGENTS.md
  MEMORY.md
  reminders.json
  .bridge/state.json
  attachments/
  archives/
```

The bridge handles:

- persistent memory
- recurring reminders and heartbeats
- event-triggered agent replies
- restart-safe cursors
- failed-run recovery reminders
- current date/time injection
- pluggable runners, sources, and sinks

## Quickstart

```bash
git clone https://github.com/rohanseth0218/agent-bridge.git
cd agent-bridge
npm install
cp bridge.config.example.json bridge.config.json
npm run dev
```

Then type a line into stdin. The default config routes it to `agents/dev` and runs:

```bash
codex exec --skip-git-repo-check -
```

Change `runner` in `bridge.config.json` to use any local command.

## Slack

Create a Slack app with:

- `channels:history`
- `channels:read`
- `chat:write`

Install it, then set:

```bash
export SLACK_BOT_TOKEN=xoxb-...
```

Use a Slack source and Slack sink:

```json
{
  "agentsDir": "agents",
  "dataDir": "data",
  "runner": {
    "type": "codex",
    "command": "codex",
    "args": ["exec", "--skip-git-repo-check", "-"]
  },
  "sources": [
    {
      "type": "slack",
      "channelPattern": "^agent-",
      "pollMs": 10000
    }
  ],
  "sinks": {
    "default": {
      "type": "slack"
    }
  }
}
```

The bridge creates one agent folder per matching Slack channel.

## Reminders

Add `reminders.json` to any agent folder:

```json
[
  {
    "id": "daily-checkin",
    "prompt": "Review open work, update MEMORY.md, and report only anything important.",
    "dailyAt": "09:00",
    "lastRun": null
  }
]
```

Or use an interval:

```json
[
  {
    "id": "heartbeat",
    "prompt": "Check whether anything needs attention. Stay quiet if there is nothing useful to report.",
    "everyMinutes": 360,
    "lastRun": null
  }
]
```

## Runners

Codex:

```json
{
  "type": "codex",
  "command": "codex",
  "args": ["exec", "--skip-git-repo-check", "-"]
}
```

Claude Code:

```json
{
  "type": "claude",
  "command": "claude",
  "args": ["--dangerously-skip-permissions"]
}
```

Any shell command that reads a prompt from stdin:

```json
{
  "type": "shell",
  "command": "./my-agent",
  "args": []
}
```

## Security

Do not publish a live agent folder unless you have reviewed it. Agent folders can contain memory, logs, attachments, and state.

Recommended:

- keep `.env`, `data/`, and `agents/` out of git
- use a dedicated Slack app/token
- avoid putting secrets in `MEMORY.md`
- treat agent runner permissions as equivalent to local shell access

## Status

This is an early public scaffold. The API is intentionally small and may change.
