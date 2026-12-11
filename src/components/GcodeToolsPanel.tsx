import React, { useMemo, useState } from "react";
import {
  MATERIAL_PRESETS,
  TOOL_PRESETS,
  GCODE_REFERENCE,
  GRBL_FLUIDNC_REFERENCE,
  GCODE_EXAMPLES,
  computeGcodePathStats,
  type MaterialPreset,
  type ToolPreset,
} from "../core/gcodeTools";

export const GcodeToolsPanel: React.FC<{
  gcodeText: string;
  onLoadExample: (code: string) => void;
  onApplyPreset: (preset: { diameterMm: number; flutes: number; cuttingSpeedMMin: number; feedPerToothMm: number }) => void;
}> = ({ gcodeText, onLoadExample, onApplyPreset }) => {
  const [materialId, setMaterialId] = useState<string>(MATERIAL_PRESETS[2].id);
  const [toolId, setToolId] = useState<string>(TOOL_PRESETS[1].id);
  const [refFilter, setRefFilter] = useState("");

  const material: MaterialPreset | undefined = MATERIAL_PRESETS.find((m) => m.id === materialId);
  const tool: ToolPreset | undefined = TOOL_PRESETS.find((t) => t.id === toolId);

  const stats = useMemo(() => computeGcodePathStats(gcodeText), [gcodeText]);

  const filteredRef = useMemo(() => {
    const q = refFilter.trim().toLowerCase();
    if (!q) return GCODE_REFERENCE;
    return GCODE_REFERENCE.filter((e) => e.code.toLowerCase().includes(q) || e.descriptionBg.toLowerCase().includes(q));
  }, [refFilter]);

  return (
    <div>
      <h3>Още инструменти</h3>
      <p style={{ marginTop: 0 }}>
        Статистика на траекторията, пресети за материали и инструменти, справочник с кодове и примерни програми.
        Идеи от <code>jeyeager65/cnc-gcode-tools</code> и <code>rudra496/cnc</code> (MIT).
      </p>

      <h4>Статистика на траекторията</h4>
      <p>
        Сегменти: <strong>{stats.segmentCount}</strong> | Бърз ход: <strong>{stats.rapidDistanceMm} mm</strong> (
        {stats.rapidSeconds} s) | Рязане: <strong>{stats.cutDistanceMm} mm</strong> ({stats.cutSeconds} s) | Общо:{" "}
        <strong>{stats.totalDistanceMm} mm</strong> ({stats.totalSeconds} s)
      </p>
      {stats.bounds && (
        <p>
          Граници: X {stats.bounds.minX}…{stats.bounds.maxX}, Y {stats.bounds.minY}…{stats.bounds.maxY}, Z{" "}
          {stats.bounds.minZ}…{stats.bounds.maxZ}
        </p>
      )}
      {stats.warnings.map((w, i) => (
        <p key={i} style={{ margin: "2px 0" }}>
          ⚠ {w}
        </p>
      ))}

      <h4>Материали и инструменти</h4>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <label>
          Материал:{" "}
          <select value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
            {MATERIAL_PRESETS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nameBg}
              </option>
            ))}
          </select>
        </label>
        <label>
          Инструмент:{" "}
          <select value={toolId} onChange={(e) => setToolId(e.target.value)}>
            {TOOL_PRESETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nameBg}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!material || !tool}
          onClick={() => {
            if (!material || !tool) return;
            onApplyPreset({
              diameterMm: tool.diameterMm,
              flutes: tool.flutes,
              cuttingSpeedMMin: material.cuttingSpeedMMin,
              feedPerToothMm: material.feedPerToothMm,
            });
          }}
        >
          Приложи към режимите
        </button>
      </div>
      {material && tool && (
        <p>
          {material.nameBg} (Vc {material.cuttingSpeedMMin} m/min, fz {material.feedPerToothMm} mm, охлаждане:{" "}
          {material.coolant}) + {tool.nameBg}
        </p>
      )}

      <h4>Справочник на кодове</h4>
      <input
        type="text"
        value={refFilter}
        onChange={(e) => setRefFilter(e.target.value)}
        placeholder="Филтър: напр. G81, M30, охлаждане…"
        style={{ width: "100%", marginBottom: 8 }}
      />
      <ul>
        {filteredRef.map((e) => (
          <li key={e.code}>
            <strong>{e.code}</strong> — {e.nameBg}: {e.descriptionBg}
          </li>
        ))}
      </ul>
      <p style={{ color: "#666" }}>
        GRBL / FluidNC:{" "}
        {GRBL_FLUIDNC_REFERENCE.map((e) => `${e.code} (${e.nameBg})`).join(" · ")}
      </p>

      <h4>Примерни програми</h4>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {GCODE_EXAMPLES.map((ex) => (
          <button key={ex.id} type="button" onClick={() => onLoadExample(ex.code)}>
            Зареди: {ex.titleBg.replace(" (пример)", "")}
          </button>
        ))}
      </div>
    </div>
  );
};
