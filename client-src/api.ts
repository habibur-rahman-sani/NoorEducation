// RPC client: POST {action,args} to /api/actions (same contract as artifact).
export type ApiResponse<T = any, K extends keyof T = any> = any;
export type ApiRequest<T = any, K extends keyof T = any> = any;
export const api: any = new Proxy({}, {
  get: (_t, action: string) => async (args: any = {}) => {
    const res = await fetch("/api/actions", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।");
    return data.result;
  },
});
