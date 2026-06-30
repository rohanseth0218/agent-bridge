const SECRET_PATTERNS = [
  /xox[baprs]-[A-Za-z0-9-]+/g,
  /sk-[A-Za-z0-9_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9_]{20,}/g,
  /AKIA[0-9A-Z]{16}/g
];

export function redact(input: unknown): string {
  let text = typeof input === "string" ? input : JSON.stringify(input);
  for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, "<redacted>");
  return text;
}
