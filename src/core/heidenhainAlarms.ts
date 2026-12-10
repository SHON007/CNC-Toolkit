import alarmsData from "../data/heidenhain-alarms.json";

export interface HeidenhainAlarm {
  code: string;
  description: string;
  source: string;
}

export const HEIDENHAIN_ALARMS: HeidenhainAlarm[] = alarmsData;

export function searchHeidenhainAlarms(query: string): HeidenhainAlarm[] {
  const q = query.trim().toLowerCase();
  if (!q) return HEIDENHAIN_ALARMS;
  return HEIDENHAIN_ALARMS.filter(
    (item) =>
      item.code.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
  );
}
