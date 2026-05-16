const BASE = "/api";

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export const getDash = () => req<any>("/dash/");
export const closeDay = () => req<any>("/dash/closeday", { method: "POST" });
export const getItems = () => req<any[]>("/items/");
export const addItem = (d: any) =>
  req<any>("/items/", { method: "POST", body: JSON.stringify(d) });
export const updateItem = (id: number, d: any) =>
  req<any>(`/items/${id}`, { method: "PATCH", body: JSON.stringify(d) });
export const deleteItem = (id: number) =>
  req<any>(`/items/${id}`, { method: "DELETE" });
export const seedDefaults = () =>
  req<any>("/items/defaults", { method: "POST" });

export const getSales = () => req<any[]>("/sales/");
export const getSalesSummary = () => req<any>("/sales/summary");
export const getSalesDay = (dt: string) => req<any>(`/sales/day?dt=${dt}`);
export const getSalesMonthly = () => req<any>("/sales/monthly");
export const recordSale = (d: any) =>
  req<any>("/sales/", { method: "POST", body: JSON.stringify(d) });
export const undoSale = (id: number) =>
  req<any>(`/sales/${id}`, { method: "DELETE" });

export const getDiscards = () => req<any[]>("/discards/");
export const getDiscardSummary = () => req<any>("/discards/summary");
export const logDiscard = (d: any) =>
  req<any>("/discards/", { method: "POST", body: JSON.stringify(d) });

export const generatePlan = (d: { wastebias: number; buffer: number; days: number }) =>
  req<any>("/plan/generate", { method: "POST", body: JSON.stringify(d) });
export const approvePlan = (d: any[]) =>
  req<any>("/plan/approve", { method: "POST", body: JSON.stringify(d) });
export const getBenchmark = () => req<any>("/plan/benchmark");
export const scanReceipt = async (file: File, mode: "local" | "cloud" = "local") => {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/scan/receipt?mode=${mode}`, { method: "POST", body: fd });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || String(res.status));
  }
  return res.json();
};

export const scanImport = (d: { dt?: string; rows: any[]; scanms?: number; corrections?: number; provider?: string }) =>
  req<any>("/scan/import", { method: "POST", body: JSON.stringify(d) });

export const getSettings = () => req<any>("/settings/");
export const updateSetting = (key: string, val: string) =>
  req<any>("/settings/", { method: "PUT", body: JSON.stringify({ key, val }) });
export const getHwInfo = () => req<any>("/settings/hwinfo");

// purchases
export const getPurchases = () => req<any[]>("/purchases/");
export const logPurchase = (d: {
  itemid: number; qty: number; unitcost?: number;
  supplier?: string; note?: string; dt?: string;
}) => req<any>("/purchases/", { method: "POST", body: JSON.stringify(d) });
export const deletePurchase = (id: number) =>
  req<any>(`/purchases/${id}`, { method: "DELETE" });
