// RPC client: POST {action,args} to /api/actions (same contract as artifact).
// Hard timeout + one retry so the UI never hangs on loading forever.
export type ApiResponse<T = any, K extends keyof T = any> = any;
export type ApiRequest<T = any, K extends keyof T = any> = any;
async function call(action: string, args: any): Promise<any> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch("/api/actions", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, args }), signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।");
      return data.result;
    } catch (e) { lastErr = e; }
    finally { clearTimeout(timer); }
  }
  throw lastErr instanceof Error && lastErr.name !== "AbortError"
    ? lastErr
    : new Error("সার্ভার সাড়া দিচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
}
export const api: any = new Proxy({}, {
  get: (_t, action: string) => (args: any = {}) => call(action, args),
});
