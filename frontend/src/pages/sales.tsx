import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getItems, getSales, getSalesSummary, getSalesDay, recordSale, undoSale, closeDay } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";

export default function Sales() {
  const c = useCurrency();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["items"], queryFn: getItems });
  const { data: sales = [] } = useQuery({ queryKey: ["sales"], queryFn: getSales });
  const { data: sm } = useQuery({ queryKey: ["salessummary"], queryFn: getSalesSummary });

  const [itemid, setItemid] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [dt, setDt] = useState("");

  // past sales viewer
  const [viewdt, setViewdt] = useState("");
  const { data: pastday } = useQuery({
    queryKey: ["salesday", viewdt],
    queryFn: () => getSalesDay(viewdt),
    enabled: !!viewdt,
  });

  function pickItem(id: string) {
    setItemid(id);
    const it = items.find((i: any) => i.id === parseInt(id));
    if (it) setPrice(String(Math.round(it.cost * 1.3)));
  }

  const inv = () => {
    qc.invalidateQueries({ queryKey: ["sales"] });
    qc.invalidateQueries({ queryKey: ["salessummary"] });
    qc.invalidateQueries({ queryKey: ["items"] });
    qc.invalidateQueries({ queryKey: ["dash"] });
  };

  const rec = useMutation({
    mutationFn: recordSale,
    onSuccess: () => { inv(); setQty(""); },
  });

  const undo = useMutation({ mutationFn: undoSale, onSuccess: inv });

  const close = useMutation({
    mutationFn: closeDay,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dash"] });
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["salessummary"] });
    },
  });

  function handleRecord() {
    if (!itemid || !qty) return;
    const q = parseFloat(qty);
    if (!q || q <= 0) return;
    const p = parseFloat(price);
    const data: any = { itemid: parseInt(itemid), qtysold: q, price: p > 0 ? p : 0 };
    if (dt) data.dt = dt;
    rec.mutate(data);
  }

  const s = sm || {};

  return (
    <Page>
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Sales</h1>
            <p className="text-[13px] text-zinc-400">record today's transactions or browse past sales</p>
          </div>
          <Button variant="secondary" onClick={() => close.mutate()} loading={close.isPending}>Close Day</Button>
        </div>
      </FadeIn>

      <div className="grid grid-cols-3 gap-3">
        <FadeIn><Card><CardTitle>Transactions</CardTitle><CardValue>{s.count || 0}</CardValue></Card></FadeIn>
        <FadeIn><Card><CardTitle>Units Sold</CardTitle><CardValue>{s.totalqty || 0}</CardValue></Card></FadeIn>
        <FadeIn><Card><CardTitle>Revenue</CardTitle><CardValue className="text-emerald-600">{c}{s.totalrev || 0}</CardValue></Card></FadeIn>
      </div>

      <FadeIn>
        <Card>
          <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 mb-3">Record Sale</p>
          <div className="grid grid-cols-5 gap-3 items-end">
            <Select label="Item" value={itemid} onChange={(e) => pickItem(e.target.value)}
              options={[{ value: "", label: "select..." }, ...items.map((i: any) => ({ value: String(i.id), label: `${i.name} (${i.qty} ${i.unit})` }))]} />
            <Input label="Qty" type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
            <Input label={`Price (${c})`} type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            <Input label="Date (optional)" type="date" value={dt} onChange={(e) => setDt(e.target.value)} />
            <Button onClick={handleRecord} loading={rec.isPending}>Record</Button>
          </div>
          {dt && <p className="mt-2 text-[11px] text-amber-500">recording for past date: {dt}</p>}
        </Card>
      </FadeIn>

      <FadeIn>
        {sales.length === 0 ? <Empty title="No sales today" desc="record your first sale above" /> : (
          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
              <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Today's Sales</p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                  {["Item", "Qty", "Price", "Total", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sales.map((sl: any) => (
                  <tr key={sl.id} className="border-b border-zinc-50 dark:border-zinc-800 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 font-medium text-zinc-800 dark:text-zinc-200">{sl.itemname}</td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">{sl.qtysold}</td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">{c}{sl.price}</td>
                    <td className="px-4 py-2.5 font-mono font-medium text-zinc-800 dark:text-zinc-200">{c}{(sl.qtysold * sl.price).toFixed(0)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Button variant="ghost" size="sm" onClick={() => undo.mutate(sl.id)} className="text-red-400">Undo</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </FadeIn>

      <FadeIn>
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <CardTitle>Past Sales</CardTitle>
            <input type="date" value={viewdt} onChange={(e) => setViewdt(e.target.value)}
              className="rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm text-zinc-800 dark:text-zinc-200 focus:border-emerald-500 focus:outline-none" />
          </div>
          {!viewdt ? (
            <p className="text-[12px] text-zinc-400">pick a date above to view that day's sales</p>
          ) : !pastday || pastday.count === 0 ? (
            <p className="text-[12px] text-zinc-400">no sales recorded for {viewdt}</p>
          ) : (
            <>
              <div className="flex gap-4 mb-3 text-[12px] text-zinc-500 dark:text-zinc-400">
                <span>{pastday.count} transactions</span>
                <span>{pastday.totalqty} units</span>
                <span className="font-medium text-emerald-600">{c}{pastday.totalrev} revenue</span>
              </div>
              <div className="overflow-hidden rounded-lg border border-zinc-100 dark:border-zinc-800">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-zinc-50/50 dark:bg-zinc-800/50">
                      {["Item", "Qty", "Price", "Total"].map((h) => (
                        <th key={h} className="px-4 py-2 text-left text-[12px] font-medium text-zinc-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pastday.sales.map((sl: any) => (
                      <tr key={sl.id} className="border-t border-zinc-50 dark:border-zinc-800">
                        <td className="px-4 py-2 font-medium text-zinc-800 dark:text-zinc-200">{sl.itemname}</td>
                        <td className="px-4 py-2 font-mono text-zinc-600 dark:text-zinc-300">{sl.qtysold}</td>
                        <td className="px-4 py-2 font-mono text-zinc-600 dark:text-zinc-300">{c}{sl.price}</td>
                        <td className="px-4 py-2 font-mono font-medium text-zinc-800 dark:text-zinc-200">{c}{(sl.qtysold * sl.price).toFixed(0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </FadeIn>
    </Page>
  );
}
