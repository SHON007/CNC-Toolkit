export interface GcodeAudit {
  lineCount: number;
  hasUnits: boolean;
  hasSafeEnd: boolean;
  warnings: string[];
}

export function auditGcode(gcode: string): GcodeAudit {
  const safeGcode = typeof gcode === "string" ? gcode : "";
  const lines = safeGcode
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const upper = lines.join(" ").toUpperCase();
  const hasUnits = /\b(G20|G21)\b/.test(upper);
  const hasSafeEnd = /\b(M30|M02)\b/.test(upper);
  const warnings: string[] = [];

  if (!hasUnits) warnings.push("Missing unit mode (G21 mm / G20 inch)");
  if (!/\bG90\b/.test(upper)) warnings.push("Missing explicit G90 absolute mode");
  if (!hasSafeEnd) warnings.push("Missing program end command (M30)");

  return {
    lineCount: lines.length,
    hasUnits,
    hasSafeEnd,
    warnings,
  };
}
