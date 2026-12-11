import { getMachineProfile, type MachineKind } from "./machineProfiles";

export interface ProgramDiffLine {
  lineNumber: number;
  before: string;
  after: string;
  changed: boolean;
}

export interface ProgramAnalysisResult {
  machine: MachineKind;
  totalLines: number;
  nonEmptyLines: number;
  issues: string[];
  fixesApplied: string[];
  fixedCode: string;
  diff: ProgramDiffLine[];
}

export function analyzeAndRepairProgram(
  rawCode: string,
  machine: MachineKind = "mill"
): ProgramAnalysisResult {
  const safeRawCode = typeof rawCode === "string" ? rawCode : "";
  const profile = getMachineProfile(machine);
  const issues: string[] = [];
  const fixesApplied: string[] = [];

  const normalized = safeRawCode
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  const rawLines = normalized.split("\n");
  const workingLines: string[] = [];

  rawLines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    // Корекция на O -> 0 след буквени кодове като G, M, N, T, S, F, X, Y, Z, I, J, K, R
    const fixedLine = trimmed.replace(
      /\b([GMNTFSXYZIJKR])O(?=\d)/gi,
      (_, letter: string) => {
        const replacement = `${letter.toUpperCase()}0`;
        fixesApplied.push(`Ред ${idx + 1}: заменено 'O' с '0' в ${replacement}`);
        return replacement;
      }
    );

    if (/[^A-Za-z0-9_.+\-;#()% /:=\[\]а-яА-Я]/.test(fixedLine)) {
      issues.push(`Ред ${idx + 1}: открити необичайни символи ("${fixedLine}")`);
    }

    if (/\b(G0?1|G0?2|G0?3)\b/i.test(fixedLine) && !/\bF\d/i.test(fixedLine) && machine !== "sinker-edm") {
      issues.push(`Ред ${idx + 1}: интерполация (${fixedLine}) без явно зададено подаване F`);
    }

    workingLines.push(fixedLine);
  });

  const joinedUpper = workingLines.join(" ").toUpperCase();

  if (!/\b(G20|G21|G70|G71)\b/.test(joinedUpper)) {
    issues.push(`Липсва задаване на мерни единици за ${profile.labelBg} (препоръчително ${profile.defaultUnitCode})`);
    workingLines.unshift(profile.defaultUnitCode);
    fixesApplied.push(`Добавено ${profile.defaultUnitCode} в началото на програмата`);
  }

  if (!/\b(G90|G91)\b/.test(joinedUpper) && machine !== "wire-edm") {
    issues.push("Липсва избор на координатен режим (G90/G91)");
    const insertIdx = workingLines.length > 0 ? 1 : 0;
    workingLines.splice(insertIdx, 0, "G90");
    fixesApplied.push("Добавено G90 (абсолютни координати)");
  }

  if ((machine === "mill" || machine === "lathe") && !/\bS\d+/i.test(joinedUpper)) {
    issues.push(`Профил ${profile.labelBg}: не са открити обороти на шпиндела (S...)`);
  }

  if (machine === "lathe" && !/\bG50\b/.test(joinedUpper)) {
    issues.push("Профил Струг: проверете лимита на оборотите (G50 S...) преди G96");
  }

  if (machine === "sinker-edm" && !/\bZ[+-]?\d/i.test(joinedUpper)) {
    issues.push("Профил Обемна ерозия: не е открита координата/дълбочина по ос Z");
  }

  if (machine === "wire-edm" && !/\b(G41|G42|G40)\b/.test(joinedUpper)) {
    issues.push("Профил Нишкова ерозия: проверете кодовете за корекция на телта (G41/G42/G40)");
  }

  if (!/\b(M30|M02|M2)\b/.test(joinedUpper)) {
    issues.push("Липсва команда за край на програмата (M30)");
    workingLines.push("M30");
    fixesApplied.push("Добавено M30 в края на програмата");
  }

  const fixedCode = workingLines.join("\n");
  const origNonEmpty = rawLines.map((l) => l.trim()).filter(Boolean);
  const maxLen = Math.max(origNonEmpty.length, workingLines.length);
  const diff: ProgramDiffLine[] = [];

  for (let i = 0; i < maxLen; i++) {
    const before = origNonEmpty[i] ?? "";
    const after = workingLines[i] ?? "";
    diff.push({
      lineNumber: i + 1,
      before,
      after,
      changed: before !== after,
    });
  }

  return {
    machine,
    totalLines: rawLines.length,
    nonEmptyLines: workingLines.length,
    issues,
    fixesApplied,
    fixedCode,
    diff,
  };
}

const MAX_PROGRAM_BYTES = 5 * 1024 * 1024;

export async function readProgramFromFile(file: File): Promise<string> {
  if (file.size > MAX_PROGRAM_BYTES) {
    throw new Error("Файлът е твърде голям (макс. 5 MB).");
  }
  return await file.text();
}

export async function extractProgramTextFromImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Избраният файл не е изображение.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Изображението е твърде голямо (макс. 10 MB).");
  }
  try {
    const mod = await import("tesseract.js");
    const { data } = await mod.recognize(file, "eng");
    return data.text || "";
  } catch {
    throw new Error(
      "OCR модулът (tesseract.js) не е инсталиран в тази среда. Поставете текста ръчно или го заредете от файл."
    );
  }
}
