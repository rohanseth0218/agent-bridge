export function currentTimeContext(timeZone = process.env.BRIDGE_TIME_ZONE || "UTC"): string {
  const now = new Date();
  let local = now.toISOString();
  try {
    local = new Intl.DateTimeFormat("en-US", {
      timeZone,
      dateStyle: "full",
      timeStyle: "long"
    }).format(now);
  } catch {
    timeZone = "UTC";
  }

  return `[Current date/time: ${local}. Timezone: ${timeZone}. ISO: ${now.toISOString()}. Use this as ground truth for schedule and date reasoning.]`;
}

export function isDueDailyAt(lastRun: string | null | undefined, dailyAt: string, timeZone = "UTC"): boolean {
  const [hhRaw, mmRaw] = dailyAt.split(":");
  const hh = Number(hhRaw);
  const mm = Number(mmRaw || 0);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;

  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const value = (type: string) => parts.find(part => part.type === type)?.value || "00";
  const todayKey = `${value("year")}-${value("month")}-${value("day")}`;
  const currentMinutes = Number(value("hour")) * 60 + Number(value("minute"));
  const dueMinutes = hh * 60 + mm;
  if (currentMinutes < dueMinutes) return false;
  return !lastRun?.startsWith(todayKey);
}
