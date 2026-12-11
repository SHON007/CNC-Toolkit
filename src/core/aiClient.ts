export interface AiRequestOptions {
  models: string[];
  prompt: string;
  timeoutMs?: number;
  fetcher?: (model: string, prompt: string, signal: AbortSignal) => Promise<string>;
}

type WindowWithCncGenerate = {
  __cncGenerate?: (model: string, prompt: string) => Promise<string>;
};

async function generateViaWindow(model: string, prompt: string, signal: AbortSignal): Promise<string> {
  if (typeof window === "undefined") throw new Error("window is not available");
  const fn = (window as unknown as WindowWithCncGenerate).__cncGenerate;
  if (typeof fn !== "function") throw new Error("__cncGenerate is not available");
  // window.__cncGenerate has no AbortSignal parameter, so race it against abort.
  return Promise.race([
    fn(model, prompt),
    new Promise<string>((_, reject) => {
      if (signal.aborted) {
        reject(new Error("AI request timed out"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("AI request timed out")), { once: true });
    }),
  ]);
}

export async function runWithFallback(opts: AiRequestOptions): Promise<{ model: string; text: string }> {
  const timeoutMs = opts.timeoutMs ?? 12000;
  if (!Array.isArray(opts.models) || opts.models.length === 0) {
    throw new Error("No AI models configured");
  }
  const prompt = typeof opts.prompt === "string" ? opts.prompt : "";
  let lastError: unknown;

  for (const model of opts.models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const text = opts.fetcher
        ? await opts.fetcher(model, prompt, controller.signal)
        : await generateViaWindow(model, prompt, controller.signal);
      if (!text || !text.trim()) throw new Error("Empty model response");
      return { model, text: text.trim() };
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All AI models failed");
}
