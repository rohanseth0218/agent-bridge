# Architecture

Agent Bridge has six primitives.

## Source

A source turns outside activity into a `BridgeEvent`.

Included sources:

- `stdin`
- `slack`
- `webhook`

## Agent Folder

An agent folder is the local home for one long-lived context. The bridge creates missing agent folders automatically.

Default files:

- `AGENTS.md`: instructions
- `MEMORY.md`: durable facts and decisions
- `reminders.json`: recurring prompts
- `.bridge/state.json`: session and sink state

## Prompt

The bridge builds a prompt from:

- current date/time
- event metadata
- configured memory files
- event text
- reply rules

## Runner

A runner executes an agent command in the agent folder.

Included runners:

- `codex`
- `claude`
- `shell`

## Sink

A sink sends the agent output somewhere.

Included sinks:

- `stdout`
- `slack`
- `webhook`

## Recovery

If a runner fails, the bridge records the unanswered event in `MEMORY.md` and creates a recovery reminder. The next reminder pass can retry the work without exposing the runtime failure to the end user.
