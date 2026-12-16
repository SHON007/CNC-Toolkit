function cncBuildPosixDiagScript(options = {}) {
  const logFileName = options.logFileName || "cnc_diag_log.txt";
  const keywords = Array.isArray(options.keywords) && options.keywords.length
    ? options.keywords.join("|")
    : "alarm|alm|error|err|fault|plc|nc|warn";

  return [
    "#!/usr/bin/env sh",
    'BASE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"',
    `OUT_LOG="$BASE_DIR/${logFileName}"`,
    'TS="$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date)"',
    'echo "=== DIAG START | $TS ===" >> "$OUT_LOG"',
    'if [ -n "$1" ] && [ -f "$1" ]; then',
    '  if command -v grep >/dev/null 2>&1; then',
    `    grep -iE "${keywords}" "$1" >> "$OUT_LOG"`,
    '  else',
    `    awk 'BEGIN{IGNORECASE=1} /${keywords}/ {print}' "$1" >> "$OUT_LOG"`,
    '  fi',
    'else',
    '  echo "STATUS=NO_SOURCE_FILE | Pass path to log file as first argument" >> "$OUT_LOG"',
    'fi',
    'echo "=== DIAG END ===" >> "$OUT_LOG"',
    'echo "Saved log to: $OUT_LOG"'
  ].join("\n");
}

function cncBuildWindowsDiagBat(options = {}) {
  const logFileName = options.logFileName || "cnc_diag_log.txt";
  const keywords = Array.isArray(options.keywords) && options.keywords.length
    ? options.keywords
    : ["alarm", "alm", "error", "err", "fault", "plc", "nc", "warn"];

  const findstrTerms = keywords.join(" ");

  return [
    "@echo off",
    "chcp 65001 >nul",
    'set "SCRIPT_DIR=%~dp0"',
    `set "OUT_LOG=%SCRIPT_DIR%${logFileName}"`,
    'set "SRC_FILE=%~1"',
    "",
    'echo === DIAG START ^| %DATE% %TIME% ===>>"%OUT_LOG%"',
    'if "%SRC_FILE%"=="" (',
    '  echo STATUS=NO_SOURCE_FILE ^| Pass path to log file as first argument>>"%OUT_LOG%"',
    ') else if not exist "%SRC_FILE%" (',
    '  echo STATUS=SOURCE_NOT_FOUND ^| File not found: %SRC_FILE%>>"%OUT_LOG%"',
    ') else (',
    `  findstr /I /R "${findstrTerms}" "%SRC_FILE%" >>"%OUT_LOG%"`,
    ')',
    'echo === DIAG END ===>>"%OUT_LOG%"',
    'echo Saved log to: %OUT_LOG%',
    "pause"
  ].join("\r\n");
}

function cncBuildUsbDiagScript(options = {}) {
  const shScript = cncBuildPosixDiagScript(options);
  const batScript = cncBuildWindowsDiagBat(options);
  return {
    shScript,
    batScript,
    script: shScript
  };
}

function cncWriteBundleToUsbFlash(bundle, options = {}) {
  const batName = options.batFileName || "cnc_diag_collect.bat";
  const shName = options.shFileName || "cnc_diag_collect.sh";
  const result = {
    wroteToNative: false,
    files: [batName, shName],
    message: ""
  };

  if (typeof window !== "undefined" && window.Native) {
    try {
      if (typeof window.Native.writeUsbFile === "function") {
        const okBat = window.Native.writeUsbFile(batName, bundle.batScript || "");
        const okSh = window.Native.writeUsbFile(shName, bundle.shScript || "");
        if (okBat !== false && okSh !== false) {
          result.wroteToNative = true;
          result.message = `Записано директно на USB флашката: ${batName} и ${shName}.`;
          return result;
        }
      }
    } catch (err) {
      result.message = `Грешка при директен запис на флашката: ${err && err.message ? err.message : err}`;
    }
  }

  result.message = `Сгенерирани са файловете: ${batName} и ${shName}.`;
  return result;
}

function normalizeAlarmCode(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function buildAldbIndex(aldb) {
  const exactMap = new Map();
  const normalizedMap = new Map();

  if (!Array.isArray(aldb)) {
    return { exactMap, normalizedMap };
  }

  for (const item of aldb) {
    const rawCode = String(item?.code ?? item?.alarmCode ?? item?.id ?? "").trim().toUpperCase();
    if (!rawCode) continue;

    if (!exactMap.has(rawCode)) exactMap.set(rawCode, item);

    const normCode = normalizeAlarmCode(rawCode);
    if (normCode && !normalizedMap.has(normCode)) {
      normalizedMap.set(normCode, item);
    }
  }

  return { exactMap, normalizedMap };
}

function cncIngestUsbDiagLog(rawText, aldb) {
  const sourceAldb = aldb ?? (typeof window !== "undefined" ? window.ALDB : []);
  const lines = String(rawText || "").split(/\r?\n/);
  const { exactMap, normalizedMap } = buildAldbIndex(sourceAldb);
  const entries = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("===")) continue;

    if (trimmed.startsWith("STATUS=NO_SOURCE_FILE") || trimmed.startsWith("STATUS=SOURCE_NOT_FOUND")) {
      entries.push({
        raw: trimmed,
        code: null,
        kind: "status",
        category: "info",
        description: "Липсва или не е намерен изходен лог файл.",
        matched: false
      });
      continue;
    }

    const hasAlarmContext = /\b(alarm|alm|error|err|fault|plc|nc|warn|warning)\b/i.test(trimmed);
    const codeMatch = hasAlarmContext
      ? trimmed.match(/(?:\b(?:alarm|alm|error|err|fault|plc|nc|code)(?:[_-]?code)?\s*[:=#-]*\s*)([A-Z]{0,4}[-_:]?\d{2,6}[A-Z0-9]*)\b/i)
      : null;

    const rawCode = codeMatch ? codeMatch[1].toUpperCase() : null;
    const normCode = rawCode ? normalizeAlarmCode(rawCode) : null;

    const matchedAlarm =
      (rawCode && exactMap.get(rawCode)) ||
      (normCode && normalizedMap.get(normCode)) ||
      null;

    entries.push({
      raw: trimmed,
      code: rawCode,
      kind: hasAlarmContext ? "diagnostic" : "line",
      category: matchedAlarm?.category || (hasAlarmContext ? "unmatched_alarm" : "unknown"),
      description: matchedAlarm?.description ?? matchedAlarm?.message ?? matchedAlarm?.title ?? null,
      solution: matchedAlarm?.solution || null,
      matched: Boolean(matchedAlarm)
    });
  }

  return entries;
}

function cncSplitEntriesForTabs(entries = []) {
  return {
    matchedAlarms: entries.filter((e) => e.matched),
    aiCandidates: entries.filter((e) => e.kind === "diagnostic" || e.kind === "status")
  };
}

if (typeof window !== "undefined") {
  window.cncBuildPosixDiagScript = cncBuildPosixDiagScript;
  window.cncBuildWindowsDiagBat = cncBuildWindowsDiagBat;
  window.cncBuildUsbDiagScript = cncBuildUsbDiagScript;
  window.cncWriteBundleToUsbFlash = cncWriteBundleToUsbFlash;
  window.cncIngestUsbDiagLog = cncIngestUsbDiagLog;
  window.cncSplitEntriesForTabs = cncSplitEntriesForTabs;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    cncBuildPosixDiagScript,
    cncBuildWindowsDiagBat,
    cncBuildUsbDiagScript,
    cncWriteBundleToUsbFlash,
    normalizeAlarmCode,
    buildAldbIndex,
    cncIngestUsbDiagLog,
    cncSplitEntriesForTabs
  };
}
