export interface FeedSpeedInput {
  diameterMm: number;
  flutes: number;
  cuttingSpeedMMin: number;
  feedPerToothMm: number;
  maxRpm?: number;
}

export interface FeedSpeedResult {
  rpm: number;
  feedRateMmMin: number;
  warnings: string[];
}

export function calculateFeedsAndSpeeds(input: FeedSpeedInput): FeedSpeedResult {
  if (!Number.isFinite(input.diameterMm) || input.diameterMm <= 0) throw new Error("Diameter must be greater than 0 mm");
  if (!Number.isInteger(input.flutes) || input.flutes < 1) throw new Error("Flutes must be at least 1");
  if (!Number.isFinite(input.cuttingSpeedMMin) || input.cuttingSpeedMMin <= 0) throw new Error("Cutting speed must be greater than 0");
  if (!Number.isFinite(input.feedPerToothMm) || input.feedPerToothMm <= 0) throw new Error("Feed per tooth must be greater than 0");
  if (input.maxRpm !== undefined && (!Number.isFinite(input.maxRpm) || input.maxRpm <= 0)) throw new Error("Max RPM must be greater than 0");

  const warnings: string[] = [];
  const rawRpm = (1000 * input.cuttingSpeedMMin) / (Math.PI * input.diameterMm);
  const rpm = input.maxRpm ? Math.min(rawRpm, input.maxRpm) : rawRpm;

  if (input.maxRpm && rawRpm > input.maxRpm) {
    warnings.push(`RPM capped at spindle limit (${input.maxRpm})`);
  }

  const feedRateMmMin = rpm * input.flutes * input.feedPerToothMm;
  return {
    rpm: Number(rpm.toFixed(1)),
    feedRateMmMin: Number(feedRateMmMin.toFixed(1)),
    warnings,
  };
}
