// G-code траекторна статистика, пресети за материали/инструменти и справочник.
// Идеи и данни портирани по MIT лиценз от:
// - jeyeager65/cnc-gcode-tools (parser сегменти/дъги, примери, експорт)
// - rudra496/cnc (materials/tools/reference пресети)
// Тежкият 3D рендер не е пренасян — тук се смятат само чиста геометрия и числа.

export interface GcodePathStats {
  rapidDistanceMm: number;
  cutDistanceMm: number;
  totalDistanceMm: number;
  rapidSeconds: number;
  cutSeconds: number;
  totalSeconds: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number } | null;
  segmentCount: number;
  warnings: string[];
}

const DEFAULT_RAPID_MM_MIN = 10000;

export function computeGcodePathStats(gcode: string, rapidMmMin: number = DEFAULT_RAPID_MM_MIN): GcodePathStats {
  const warnings: string[] = [];
  const safe = typeof gcode === "string" ? gcode : "";
  const rapidRate = Number.isFinite(rapidMmMin) && rapidMmMin > 0 ? rapidMmMin : DEFAULT_RAPID_MM_MIN;

  let x = 0, y = 0, z = 0;
  let abs = true;
  let motion = 0; // 0 rapid, 1 line, 2/3 arc (планирано без G17 отвън XY)
  let feed = 0;
  let rapidDistanceMm = 0;
  let cutDistanceMm = 0;
  let rapidSeconds = 0;
  let cutSeconds = 0;
  let segmentCount = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

  const track = (px: number, py: number, pz: number) => {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  };
  track(0, 0, 0);

  for (const rawLine of safe.split(/\r?\n/)) {
    const line = rawLine.replace(/\(.*?\)|;.*/g, "").toUpperCase().trim();
    if (!line) continue;

    let hasG = false;
    const words = new Map<string, number>();
    line.replace(/([A-Z])\s*=?\s*([-+]?\d*\.?\d+)/g, (_m, k: string, v: string) => {
      const num = Number(v);
      if (!Number.isFinite(num)) return "";
      if (k === "G") {
        hasG = true;
        const g = Math.round(num);
        if (g >= 0 && g <= 3) motion = g;
        else if (g === 90) abs = true;
        else if (g === 91) abs = false;
        else if (g === 20) warnings.push("G20 (инчове) не се конвертира — разстоянията са смятани като mm.");
        else if (g === 21) { /* mm — без действие */ }
      } else {
        words.set(k, num);
      }
      return "";
    });
    void hasG;

    if (words.has("F")) feed = words.get("F") ?? feed;

    const hasXYZ = words.has("X") || words.has("Y") || words.has("Z");
    if (!hasXYZ && !words.has("I") && !words.has("J")) continue;

    const nx = words.has("X") ? (abs ? (words.get("X") as number) : x + (words.get("X") as number)) : x;
    const ny = words.has("Y") ? (abs ? (words.get("Y") as number) : y + (words.get("Y") as number)) : y;
    const nz = words.has("Z") ? (abs ? (words.get("Z") as number) : z + (words.get("Z") as number)) : z;

    let dist: number;
    if ((motion === 2 || motion === 3) && (words.has("I") || words.has("J") || words.has("R"))) {
      const cx = x + (words.get("I") ?? 0);
      const cy = y + (words.get("J") ?? 0);
      const r0 = Math.hypot(x - cx, y - cy);
      const r1 = Math.hypot(nx - cx, ny - cy);
      const r = (r0 + r1) / 2;
      const a0 = Math.atan2(y - cy, x - cx);
      let sweep = Math.atan2(ny - cy, nx - cx) - a0;
      if (motion === 2) { if (sweep >= 0) sweep -= 2 * Math.PI; }
      else if (sweep <= 0) sweep += 2 * Math.PI;
      const arcLen = Math.abs(sweep) * r;
      const dz = nz - z;
      dist = Math.hypot(arcLen, dz);
      // Границите се следят по крайните точки (достатъчно за общ bounds).
      track(nx, ny, nz);
    } else {
      dist = Math.hypot(nx - x, ny - y, nz - z);
      track(nx, ny, nz);
    }

    if (dist > 0) {
      segmentCount++;
      if (motion === 0) {
        rapidDistanceMm += dist;
        rapidSeconds += (dist / rapidRate) * 60;
      } else {
        cutDistanceMm += dist;
        if (feed > 0 && Number.isFinite(feed)) {
          cutSeconds += (dist / feed) * 60;
        } else {
          warnings.push("Рязане без зададено подаване F — времето за рязане не е включено.");
        }
      }
    }
    x = nx; y = ny; z = nz;
  }

  const bounds = segmentCount > 0
    ? { minX, maxX, minY, maxY, minZ, maxZ }
    : null;

  return {
    rapidDistanceMm: Number(rapidDistanceMm.toFixed(1)),
    cutDistanceMm: Number(cutDistanceMm.toFixed(1)),
    totalDistanceMm: Number((rapidDistanceMm + cutDistanceMm).toFixed(1)),
    rapidSeconds: Number(rapidSeconds.toFixed(1)),
    cutSeconds: Number(cutSeconds.toFixed(1)),
    totalSeconds: Number((rapidSeconds + cutSeconds).toFixed(1)),
    bounds,
    segmentCount,
    warnings: [...new Set(warnings)],
  };
}

export interface MaterialPreset {
  id: string;
  nameBg: string;
  cuttingSpeedMMin: number;
  feedPerToothMm: number;
  coolant: string;
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  { id: "alu-6061", nameBg: "Алуминий 6061", cuttingSpeedMMin: 300, feedPerToothMm: 0.08, coolant: "Сух / мъгла" },
  { id: "alu-7075", nameBg: "Алуминий 7075", cuttingSpeedMMin: 350, feedPerToothMm: 0.07, coolant: "Поток" },
  { id: "steel-1045", nameBg: "Стомана 1045", cuttingSpeedMMin: 120, feedPerToothMm: 0.05, coolant: "Поток" },
  { id: "steel-4140", nameBg: "Стомана 4140", cuttingSpeedMMin: 100, feedPerToothMm: 0.04, coolant: "Поток" },
  { id: "stainless-304", nameBg: "Неръждаема 304", cuttingSpeedMMin: 80, feedPerToothMm: 0.04, coolant: "Поток, високо налягане" },
  { id: "cast-iron", nameBg: "Чугун", cuttingSpeedMMin: 90, feedPerToothMm: 0.06, coolant: "Сух / въздух" },
  { id: "brass", nameBg: "Месинг", cuttingSpeedMMin: 250, feedPerToothMm: 0.08, coolant: "Сух / мъгла" },
  { id: "wood-mdf", nameBg: "Дърво / МДФ", cuttingSpeedMMin: 400, feedPerToothMm: 0.12, coolant: "Сух" },
];

export interface ToolPreset {
  id: string;
  nameBg: string;
  diameterMm: number;
  flutes: number;
  kind: string;
}

export const TOOL_PRESETS: ToolPreset[] = [
  { id: "em-6-2f", nameBg: "Фреза Ø6, 2 зъба", diameterMm: 6, flutes: 2, kind: "end-mill" },
  { id: "em-10-4f", nameBg: "Фреза Ø10, 4 зъба", diameterMm: 10, flutes: 4, kind: "end-mill" },
  { id: "em-12-3f", nameBg: "Фреза Ø12, 3 зъба", diameterMm: 12, flutes: 3, kind: "end-mill" },
  { id: "drill-3", nameBg: "Свредло Ø3", diameterMm: 3, flutes: 2, kind: "drill" },
  { id: "ball-6", nameBg: "Сферична фреза Ø6", diameterMm: 6, flutes: 2, kind: "ball-nose" },
  { id: "face-50", nameBg: "Челна фреза Ø50", diameterMm: 50, flutes: 5, kind: "face-mill" },
  { id: "chamfer", nameBg: "Фреза за фаски Ø12", diameterMm: 12, flutes: 3, kind: "chamfer" },
  { id: "spot", nameBg: "Центровъчно свредло Ø8", diameterMm: 8, flutes: 2, kind: "spot-drill" },
];

export interface CodeReferenceEntry {
  code: string;
  nameBg: string;
  descriptionBg: string;
}

export const GCODE_REFERENCE: CodeReferenceEntry[] = [
  { code: "G0", nameBg: "Бърз ход", descriptionBg: "Преместване с максимална скорост без рязане." },
  { code: "G1", nameBg: "Линейна интерполация", descriptionBg: "Праволинейно рязане с зададено подаване F." },
  { code: "G2", nameBg: "Дъга по часовниковата стрелка", descriptionBg: "Кръгова интерполация CW; център с I/J или радиус R." },
  { code: "G3", nameBg: "Дъга обратно на часовниковата стрелка", descriptionBg: "Кръгова интерполация CCW." },
  { code: "G17/G18/G19", nameBg: "Работна равнина", descriptionBg: "XY / XZ / YZ равнина за дъги и координатни интерпретации." },
  { code: "G20/G21", nameBg: "Единици", descriptionBg: "G20 инчове, G21 милиметри." },
  { code: "G40/G41/G42", nameBg: "Компенсация на радиуса", descriptionBg: "Изкл. / лява / дясна компенсация на инструмента." },
  { code: "G43/G49", nameBg: "Компенсация по дължина", descriptionBg: "Вкл. (обикновено H) / изкл. компенсация на дължината на инструмента." },
  { code: "G54–G59", nameBg: "Работни нули", descriptionBg: "Избор на координатна система на детайла." },
  { code: "G80/G81–G89", nameBg: "Цикли на пробиване", descriptionBg: "G80 изкл.; G81/G82/G83 пробиване, G84 нарезяване, G85/G86/G89 разточване." },
  { code: "G90/G91", nameBg: "Абсолютно / инкрементално", descriptionBg: "Координатите са абсолютни (G90) или относителни (G91)." },
  { code: "G91.1/G92", nameBg: "Задаване на нула", descriptionBg: "G92 задава текущата позиция като нула по избраните оси." },
  { code: "G94/G95", nameBg: "Подаване в мин / на оборот", descriptionBg: "G94 подаване mm/min; G95 подаване mm/об (струг, Fanuc)." },
  { code: "G96/G97", nameBg: "CSS / постоянни обороти", descriptionBg: "G96 постоянна повърхностна скорост; G97 обороти в min⁻¹." },
  { code: "G98/G99", nameBg: "Ниво на връщане при цикли", descriptionBg: "Връщане на начална равнина (G98) или R-равнината (G99)." },
  { code: "M3/M4/M5", nameBg: "Шпиндел", descriptionBg: "Въртене по посока на часовниковата / обратна / стоп." },
  { code: "M6", nameBg: "Смяна на инструмент", descriptionBg: "Смяна на инструмента (T), често с M6." },
  { code: "M8/M9", nameBg: "Охлаждане", descriptionBg: "Вкл. / изкл. поток охлаждаща течност." },
  { code: "M30/M02", nameBg: "Край на програмата", descriptionBg: "Завършване и подготвяне за повторно стартиране (M30)." },
  { code: "T / S / F / H / D", nameBg: "Инструмент, обороти, подаване, компенсации", descriptionBg: "T номер инструмент, S обороти, F подаване, H дължина, D радиус." },
];

export const GRBL_FLUIDNC_REFERENCE: CodeReferenceEntry[] = [
  { code: "G10 L2/L20", nameBg: "Задаване на WCS офсети", descriptionBg: "Настройва координатната система на детайла без машинен дом." },
  { code: "G28/G30", nameBg: "Връщане в домашна позиция", descriptionBg: "G28 междинна, G30 второ домашно положение." },
  { code: "G38.2–G38.5", nameBg: "Пробинг / сетинг на височина", descriptionBg: "Стич проб, откриване на ръб/височина на детайла." },
  { code: "G43.1", nameBg: "Компенсация на дължина (GRBL)", descriptionBg: "Динамична компенсация по Z при смяна на инструмент." },
  { code: "$H", nameBg: "Хоуминг", descriptionBg: "Пълен цикъл на рефериране на всички оси (GRBL/FluidNC)." },
];

export interface GcodeExample {
  id: string;
  titleBg: string;
  machine: "mill" | "lathe";
  code: string;
}

export const GCODE_EXAMPLES: GcodeExample[] = [
  {
    id: "facing",
    titleBg: "Челно фрезоване (пример)",
    machine: "mill",
    code: "G21 G90 G17\nG54\nT1 M6\nS2000 M3\nG0 X-60 Y0\nG43 H1\nG0 Z5\nG1 Z-1.0 F200\nG1 X60 F400\nG0 Z20\nM5\nG0 X0 Y0\nM30",
  },
  {
    id: "pocket",
    titleBg: "Джоб с контур (пример)",
    machine: "mill",
    code: "G21 G90 G17\nG54\nT2 M6\nS3500 M3\nG0 X0 Y0\nG43 H2\nG0 Z10\nG1 Z-3 F180\nG1 X20 Y0 F600\nG1 Y20\nG1 X0\nG1 Y0\nG1 Z0 F250\nG0 Z15\nM30",
  },
  {
    id: "drill-cycle",
    titleBg: "Отвори с цикъл G81 (пример)",
    machine: "mill",
    code: "G21 G90 G17\nG54\nT3 M6\nS1800 M3\nG0 X10 Y10\nG43 H3\nG0 Z10\nG98 G81 Z-8 R2 F220\nX30 Y10\nX30 Y30\nX10 Y30\nG80\nG0 Z20\nM30",
  },
  {
    id: "lathe-shaft",
    titleBg: "Стъпков вал (пример, струг)",
    machine: "lathe",
    code: "G21 G90\nG50 S3000\nT1 M6\nG96 S150 M3\nG0 X52 Z5\nG1 Z-20 F0.2\nG1 X40\nZ-45 F0.15\nX30\nZ-70 F0.2\nG0 X60 Z5\nM5\nG97\nM30",
  },
];
