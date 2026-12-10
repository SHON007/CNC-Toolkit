export type MachineKind =
  | "mill"
  | "lathe"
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
  criticalAxes: string[];
}

export interface FleetMachine {
  id: string;
  name: string;
  kind: MachineKind;
  controlModel: string;
  serialNumber?: string;
  hours: number;
  lastParameterBackup?: string;
  notes?: string;
}

export const MACHINE_PROFILES: MachineProfile[] = [
  {
    id: "mill",
    labelBg: "Фреза",
    labelEn: "Milling Center",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете обороти (S), подаване (F), безопасна височина по Z, инструмент (T/M6) и охлаждане.",
    safetyChecks: [
      "Потвърдете метричен режим (G21) и абсолютни/инкрементални координати (G90/G91)",
      "Проверете безопасната височина по Z преди бърз ход (G00/G0)",
      "Проверете посоката и пускането на шпиндела (M03/M04) и края на програмата (M30)",
    ],
    criticalAxes: ["X", "Y", "Z"],
  },
  {
    id: "lathe",
    labelBg: "Струг",
    labelEn: "CNC Lathe / Turning",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете лимита на оборотите (G50 S...), постоянна скорост на рязане (G96) / RPM (G97), X/Z знаци и притягане на патронника.",
    safetyChecks: [
      "Задайте максимални обороти с G50 S... преди режим G96",
      "Проверете знака по X (диаметър/радиус) и безопасното оттегляне по X и Z",
      "Проверете налягането на патронника/хидравликата и завършването с M30",
    ],
    criticalAxes: ["X", "Z"],
  },
  {
    id: "grinder",
    labelBg: "Шлайф",
    labelEn: "Surface / Cylindrical Grinder",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете периферната скорост на шлифовъчния диск, балансиране, предпазен кожух, охлаждане и микроподавания.",
    safetyChecks: [
      "Проверете целостта и макс. допустимите обороти на шлифовъчния диск и кожуха",
      "Уверете се, че охлаждането е насочено директно в зоната на контакт",
      "Проверете стъпката на микроподаване и циклите за изискряване (spark-out)",
    ],
    criticalAxes: ["X", "Y", "Z", "W"],
  },
  {
    id: "sinker-edm",
    labelBg: "Обемна ерозия",
    labelEn: "Sinker / Die-Sinking EDM",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете полярността (+/-), износването на електрода, нивото и промиването с диелектрик и импулсните параметри.",
    safetyChecks: [
      "Проверете нивото на диелектричната течност над детайла преди пускане на високо напрежение",
      "Сверете полярността на електрода и зададената дълбочина по Z",
      "Проверете режимите на промиване (flush/jump) и противопожарната/нивозащита",
    ],
    criticalAxes: ["X", "Y", "Z"],
  },
  {
    id: "wire-edm",
    labelBg: "Нишкова ерозия",
    labelEn: "Wire EDM",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете опъна и скоростта на телта, автоматичното вдяване (AWT), проводимостта на водата и офсетите на среза.",
    safetyChecks: [
      "Проверете опъна на телта, контактните тоководи и проводимостта на дейонизираната вода",
      "Проверете кодовете за корекция на телта/офсет (G41/G42/G40) и точката на вдяване",
      "Проверете безопасното приключване на контура и спирането на генератора/телта",
    ],
    criticalAxes: ["X", "Y", "U", "V"],
  },
  {
    id: "other",
    labelBg: "Друг / Многоосен",
    labelEn: "Other / Multi-axis CNC",
    defaultUnitCode: "G21",
    spindleOrPowerHint: "Проверете активната координатна система, нулевите точки, ротационните оси и безопасната траектория.",
    safetyChecks: [
      "Проверете активната нулева точка (G54–G59) и кинематиката/осите",
      "Направете сух ход / намален feed override при първо пускане",
      "Проверете безопасното приключване на програмата",
    ],
    criticalAxes: ["X", "Y", "Z", "A", "B", "C"],
  },
];

export function getMachineProfile(kind: MachineKind): MachineProfile {
  return MACHINE_PROFILES.find((m) => m.id === kind) ?? MACHINE_PROFILES[0];
}
