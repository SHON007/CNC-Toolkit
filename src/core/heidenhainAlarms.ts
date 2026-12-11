import alarmsData from "../data/heidenhain-alarms.json";

export interface HeidenhainAlarm {
  code: string;
  description: string;
  source: string;
}

export const HEIDENHAIN_ALARMS: HeidenhainAlarm[] = alarmsData;

export function searchHeidenhainAlarms(query: string, limit?: number): HeidenhainAlarm[] {
  const q = query.trim().toLowerCase();
  if (!q) return limit ? HEIDENHAIN_ALARMS.slice(0, limit) : HEIDENHAIN_ALARMS;
  const filtered = HEIDENHAIN_ALARMS.filter(
    (item) =>
      (item.code ?? "").toLowerCase().includes(q) ||
      (item.description ?? "").toLowerCase().includes(q)
  );
  return limit ? filtered.slice(0, limit) : filtered;
}
