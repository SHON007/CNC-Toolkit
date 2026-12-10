export interface AiRequestOptions {
  models: string[];
  prompt: string;
  timeoutMs?: number;
  fetcher: (model: string, prompt: string, signal: AbortSignal) => Promise<string>;
}

export async function runWithFallback(opts: AiRequestOptions): Promise<{ model: string; text: string }> {
  const timeoutMs = opts.timeoutMs ?? 12000;
  let lastError: unknown;

  for (const model of opts.models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const text = await opts.fetcher(model, opts.prompt, controller.signal);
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
