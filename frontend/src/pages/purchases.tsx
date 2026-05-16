import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getItems, getPurchases, logPurchase, deletePurchase } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";

export default function Purchases() {
  const c = useCurrency();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["items"], queryFn: getItems });
  const { data: history = [] } = useQuery({ queryKey: ["purchases"], queryFn: getPurchases });

  const today = new Date().toISOString().split("T")[0];

  const [itemid, setItemid] = useState("");
  const [qty, setQty] = useState("");
  const [unitcost, setUnitcost] = useState("");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [dt, setDt] = useState(today);
  const [err, setErr] = useState("");
  const [delid, setDelid] = useState<number | null>(null);

  const add = useMutation({
    mutationFn: () => logPurchase({
      itemid: parseInt(itemid),
      qty: parseFloat(qty),
      unitcost: parseFloat(unitcost) || 0,
      supplier,
      note,
      dt,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["dash"] });
      // reset form
      setItemid(""); setQty(""); setUnitcost("");
      setSupplier(""); setNote(""); setDt(today); setErr("");
    },
    onError: (e: any) => setErr(e?.message || "failed to log purchase"),
  });

  const del = useMutation({
    mutationFn: (id: number) => { setDelid(id); return deletePurchase(id); },
    onSuccess: () => {
      setDelid(null);
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["dash"] });
    },
    onError: () => setDelid(null),
  });

  function submit() {
    setErr("");
    if (!itemid) return setErr("select an item");
    const q = parseFloat(qty);
    if (!q || q <= 0) return setErr("enter a valid quantity");
    add.mutate();
  }

  const itemopts = items.map((i: any) => ({ value: String(i.id), label: `${i.name} (${i.unit})` }));
  const totalspend = (history as any[]).reduce((s: number, p: any) => s + (p.totalcost || 0), 0);

  return (
    <Page>
      <FadeIn>
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Stock Received</h1>
          <p className="text-[13px] text-zinc-400">log deliveries from suppliers — stock levels update automatically</p>
        </div>
      </FadeIn>

      {/* log form */}
      <FadeIn>
        <Card>
          <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 mb-4">Log New Delivery</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* item */}
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Item *</label>
              <select
                value={itemid}
                onChange={(e) => setItemid(e.target.value)}
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">— select item —</option>
                {itemopts.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            {/* qty */}
            <div>
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Quantity Received *</label>
              <input
                type="number" min={0} step={0.1} value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="e.g. 25"
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm font-mono dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* unit cost */}
            <div>
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Unit Cost ({c}) <span className="text-zinc-300 dark:text-zinc-600">optional</span></label>
              <input
                type="number" min={0} step={0.5} value={unitcost}
                onChange={(e) => setUnitcost(e.target.value)}
                placeholder="e.g. 40"
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm font-mono dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* supplier */}
            <div>
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Supplier <span className="text-zinc-300 dark:text-zinc-600">optional</span></label>
              <input
                type="text" value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="e.g. Tanaka Produce"
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* date */}
            <div>
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Delivery Date</label>
              <input
                type="date" value={dt}
                onChange={(e) => setDt(e.target.value)}
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm dark:text-zinc-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* note */}
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">Note <span className="text-zinc-300 dark:text-zinc-600">optional</span></label>
              <input
                type="text" value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. partial delivery, damaged packaging"
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {err && <p className="mt-3 text-[13px] text-red-500">{err}</p>}

          <div className="mt-4 flex items-center justify-between">
            <p className="text-[12px] text-zinc-400">stock level updates immediately on save</p>
            <Button onClick={submit} loading={add.isPending}>
              Log Delivery
            </Button>
          </div>
        </Card>
      </FadeIn>

      {/* history */}
      <FadeIn>
        {(history as any[]).length === 0 ? (
          <Empty title="No deliveries logged" desc="log your first supplier delivery above" />
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                {(history as any[]).length} deliveries logged
              </p>
              {totalspend > 0 && (
                <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                  total spend: <span className="font-mono font-medium">{c}{totalspend.toLocaleString()}</span>
                </p>
              )}
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Date</th>
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Item</th>
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Qty</th>
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Cost</th>
                  <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Supplier</th>
                  <th className="px-4 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody>
                {(history as any[]).map((p: any) => (
                  <tr key={p.id} className="border-b border-zinc-50 dark:border-zinc-800 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 text-[13px] text-zinc-500 dark:text-zinc-400 font-mono">{p.dt}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-[13px] font-medium text-zinc-800 dark:text-zinc-200">{p.itemname}</span>
                      {p.note && <p className="text-[11px] text-zinc-400 mt-0.5">{p.note}</p>}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] font-mono text-emerald-600 dark:text-emerald-400">
                      +{p.qty} {p.itemunit}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] font-mono text-zinc-600 dark:text-zinc-400">
                      {p.totalcost > 0 ? `${c}${p.totalcost.toLocaleString()}` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                      {p.supplier || <span className="text-zinc-300 dark:text-zinc-600">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => del.mutate(p.id)}
                        className="text-red-400"
                        loading={delid === p.id}
                        aria-label={`remove delivery of ${p.itemname}`}
                      >✕</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </FadeIn>

      {/* note */}
      <FadeIn>
        <Card>
          <div className="flex items-start gap-3">
            <Badge variant="info" className="mt-0.5 flex-shrink-0">How it works</Badge>
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              when you log a delivery, the quantity is immediately added to that item's current stock level.
              if you log a delivery by mistake, deleting it will reverse the stock change.
              unit cost is optional — use it to track supplier spend over time.
            </p>
          </div>
        </Card>
      </FadeIn>
    </Page>
  );
}
