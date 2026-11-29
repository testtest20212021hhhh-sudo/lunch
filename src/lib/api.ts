import { ApiError } from "@/lib/auth";

export function ok<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init);
}

export async function handle<T>(fn: () => Promise<T>): Promise<Response> {
  try {
    const result = await fn();
    // 允許處理器直接回傳 Response（例如已包裝過的 ok()）
    if (result instanceof Response) return result;
    return ok(result as T);
  } catch (e) {
    if (e instanceof ApiError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error(e);
    const msg = e instanceof Error ? e.message : "伺服器錯誤";
    return Response.json({ error: msg }, { status: 500 });
  }
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** 支付寶截圖以 data URL 儲存（上線版應改為 Supabase Storage） */
export function sanitizeProof(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  if (!v.startsWith("data:image/")) return null;
  if (v.length > 2_200_000) throw new ApiError("截圖檔案過大（上限 1.5MB）");
  return v;
}
