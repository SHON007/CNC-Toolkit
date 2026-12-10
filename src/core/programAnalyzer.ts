import { getMachineProfile, type MachineKind } from "./machineProfiles";

export interface ProgramAnalysisResult {
  machine: MachineKind;
  totalLines: number;
  nonEmptyLines: number;
  issues: string[];
  fixesApplied: string[];
  fixedCode: string;
}

export function analyzeAndRepairProgram(
  rawCode: string,
  machine: MachineKind = "mill"
): ProgramAnalysisResult {
  const profile = getMachineProfile(machine);
  const issues: string[] = [];
  const fixesApplied: string[] = [];

  // Почистване на често срещани OCR/артефакти при снимка
  let normalized = rawCode
    .replace(/\r\n/g, "\n")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  const lines = normalized.split("\n");
  const cleanedLines: string[] = [];

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    // Поправка на често срещано объркване O/0 пред цифри при G/M/N кодове (напр. GO1 -> G01, MO3 -> M03)
    const fixedLine = trimmed.replace(/\b([GMN])O(\d+)/gi, (_, prefix: string, digits: string) => {
      fixesApplied.push(`Line ${idx + 1}: replaced 'O' with '0' in ${prefix.toUpperCase()}0${digits}`);
      return `${prefix.toUpperCase()}0${digits}`;
    });

    if (/[^A-Za-z0-9_.+\-;#()% /:=\[\]]/.test(fixedLine)) {
      issues.push(`Line ${idx + 1}: unusual characters detected ("${fixedLine}")`);
    }

    cleanedLines.push(fixedLine);
  });

  const upperJoined = cleanedLines.join(" ").toUpperCase();

  if (!/\b(G20|G21|G70|G71)\b/.test(upperJoined)) {
    issues.push(`Missing unit definition for ${profile.labelBg} (e.g. G21)`);
    cleanedLines.unshift("G21");
    fixesApplied.push("Prepended G21 (metric units)");
  }

  if (!/\bG90\b/.test(upperJoined) && machine !== "wire-edm") {
    issues.push("Missing G90 absolute positioning mode");
    cleanedLines.splice(1, 0, "G90");
    fixesApplied.push("Inserted G90 after header/units");
  }

  if (machine === "lathe" && !/\bG50\b/.test(upperJoined)) {
    issues.push("Lathe check: consider G50 spindle RPM limit before G96");
  }

  if (machine === "sinker-edm" && !/\b(EDM|CURRENT|ON|OFF|Z)\b/.test(upperJoined)) {
    issues.push("Sinker EDM check: verify electrode depth (Z) and discharge parameters");
  }

  if (machine === "wire-edm" && !/\b(G41|G42|G40)\b/.test(upperJoined)) {
    issues.push("Wire EDM check: verify wire offset codes (G41/G42/G40)");
  }

  if (!/\b(M30|M02)\b/.test(upperJoined)) {
    issues.push("Missing program end command (M30)");
    cleanedLines.push("M30");
    fixesApplied.push("Appended M30 at end of program");
  }

  return {
    machine,
    totalLines: lines.length,
    nonEmptyLines: cleanedLines.length,
    issues,
    fixesApplied,
    fixedCode: cleanedLines.join("\n"),
  };
}

export async function readProgramFromFile(file: File): Promise<string> {
  return await file.text();
}

export async function extractProgramTextFromImage(file: File): Promise<string> {
  // Използва Tesseract.js ако е наличен в средата; иначе връща ясно съобщение
  try {
    const mod = await import("tesseract.js");
    const { data } = await mod.recognize(file, "eng");
    return data.text || "";
  } catch {
    throw new Error(
      "OCR модулът (tesseract.js) не е инсталиран. Поставете разпознатия текст от снимката в редактора или инсталирайте tesseract.js."
    );
  }
}
