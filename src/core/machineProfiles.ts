export type MachineKind =
  | "lathe"
  | "mill"
  | "grinder"
  | "sinker-edm"
  | "wire-edm"
  | "other";

export interface MachineProfile {
  id: MachineKind;
  labelBg: string;
  labelEn: string;
  defaultUnitCode: "G21" | "G71";
  spindleOrPowerHint: string;
  safetyChecks: string[];
}

export const MACHINE_PROFILES: MachineProfile[] = [
  {
    id: "mill",
    labelBg: "Фреза",
    labelEn: "Milling",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете обороти (S), подаване (F), безопасна височина по Z и инструмент (T/M6).",
    safetyChecks: ["G21/G90", "Safe Z clearance", "Spindle start/stop (M3/M5)", "Program end (M30)"],
  },
  {
    id: "lathe",
    labelBg: "Струг",
    labelEn: "Turning / Lathe",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете лимита на оборотите (G50 S...), CSS (G96/G97), X/Z посоки и държач/пластина.",
    safetyChecks: ["Spindle speed clamp (G50)", "CSS/RPM mode (G96/G97)", "X/Z safe retract", "Program end (M30)"],
  },
  {
    id: "grinder",
    labelBg: "Шлайф",
    labelEn: "Grinding",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете периферната скорост на шлифовъчния диск, охлаждане и микроподаванията.",
    safetyChecks: ["Wheel guard & coolant", "Fine feed increments", "Spark-out / retract", "Program end (M30)"],
  },
  {
    id: "sinker-edm",
    labelBg: "Обемна ерозия",
    labelEn: "Sinker EDM",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете полярност, електрод, диелектрик, ниво и импулсни режими (on/off/current).",
    safetyChecks: ["Dielectric level & flush", "Electrode polarity & wear", "Z retract / flushing", "Program end (M30/M02)"],
  },
  {
    id: "wire-edm",
    labelBg: "Нишкова ерозия",
    labelEn: "Wire EDM",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете опън и подаване на телта, автоматично вдяване (AWT), проводимост на водата и офсети.",
    safetyChecks: ["Wire tension & threading", "Flushing pressure", "Offset compensation", "Program end (M30/M02)"],
  },
  {
    id: "other",
    labelBg: "Друг / Комбиниран",
    labelEn: "Other / Multi-axis",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете координатната система, нулевите точки и безопасното позициониране преди старт.",
    safetyChecks: ["Work offset (G54-G59)", "Safe positioning", "Program end (M30)"],
  },
];

export function getMachineProfile(kind: MachineKind): MachineProfile {
  return MACHINE_PROFILES.find((m) => m.id === kind) ?? MACHINE_PROFILES[0];
}
