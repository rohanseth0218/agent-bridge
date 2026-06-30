# Security

Agent Bridge intentionally runs local agent commands. Treat it as privileged automation.

## Do

- run it on a machine you control
- use least-privilege Slack apps and API tokens
- keep `.env`, `data/`, and `agents/` out of git
- review memory files before sharing an agent folder
- restrict channel patterns for Slack sources
- keep secrets out of memory and reminder prompts

## Do Not

- commit real tokens
- commit customer or private Slack history
- run untrusted agent folders with broad shell permissions
- expose the webhook source publicly without adding your own auth layer

## Redaction

The bridge redacts common token patterns from fatal logs, but redaction is best-effort. Do not rely on it as your only secret boundary.
