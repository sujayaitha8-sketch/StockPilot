import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getItems, getDiscards, getDiscardSummary, logDiscard } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";

export default function Discards() {
  const c = useCurrency();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["items"], queryFn: getItems });
  const { data: discards = [] } = useQuery({ queryKey: ["discards"], queryFn: getDiscards });
  const { data: sm } = useQuery({ queryKey: ["discardsummary"], queryFn: getDiscardSummary });

  const [itemid, setItemid] = useState("");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("expired");

  const inv = () => { qc.invalidateQueries({ queryKey: ["discards"] }); qc.invalidateQueries({ queryKey: ["discardsummary"] }); qc.invalidateQueries({ queryKey: ["items"] }); qc.invalidateQueries({ queryKey: ["dash"] }); };
  const log = useMutation({ mutationFn: logDiscard, onSuccess: () => { inv(); setQty(""); } });

  const sel = items.find((i: any) => i.id === parseInt(itemid));
  const preview = sel && qty ? (sel.cost * parseFloat(qty)).toFixed(0) : null;
  const s = sm || {};

  return (
    <Page>
      <FadeIn>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Discards</h1>
        <p className="text-[13px] text-zinc-400">track waste to reduce it</p>
      </FadeIn>

      <div className="grid grid-cols-2 gap-3">
        <FadeIn><Card><CardTitle>Total Waste</CardTitle><CardValue className="text-red-500">{c}{s.totalcost || 0}</CardValue></Card></FadeIn>
        <FadeIn><Card><CardTitle>This Month</CardTitle><CardValue className="text-red-500">{c}{s.monthcost || 0}</CardValue></Card></FadeIn>
      </div>

      <FadeIn>
        <Card>
          <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 mb-3">Log Discard</p>
          <div className="grid grid-cols-5 gap-3 items-end">
            <div className="col-span-2">
              <Select label="Item" value={itemid} onChange={(e) => setItemid(e.target.value)}
                options={[{ value: "", label: "select..." }, ...items.map((i: any) => ({ value: String(i.id), label: `${i.name} (${i.qty} ${i.unit})` }))]} />
            </div>
            <Input label="Qty" type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
            <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}
              options={[{ value: "expired", label: "Expired" }, { value: "damaged", label: "Damaged" }, { value: "unsold", label: "Unsold" }, { value: "other", label: "Other" }]} />
            <div>
              {preview && <p className="text-[11px] text-red-400 mb-1">loss: {c}{preview}</p>}
              <Button variant="danger" onClick={() => { if (itemid && parseFloat(qty) > 0) log.mutate({ itemid: parseInt(itemid), qty: parseFloat(qty), reason }); }} loading={log.isPending}>Log</Button>
            </div>
          </div>
        </Card>
      </FadeIn>

      <FadeIn>
        {discards.length === 0 ? <Empty title="No discards logged" desc="that's good news" /> : (
          <Card className="p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                  {["Date", "Item", "Qty", "Reason", "Cost"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {discards.map((d: any) => (
                  <tr key={d.id} className="border-b border-zinc-50 dark:border-zinc-800">
                    <td className="px-4 py-2.5 font-mono text-[12px] text-zinc-400">{d.dt}</td>
                    <td className="px-4 py-2.5 font-medium text-zinc-800 dark:text-zinc-200">{d.itemname}</td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">{d.qty}</td>
                    <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{d.reason}</td>
                    <td className="px-4 py-2.5 font-mono text-red-500 text-right">{c}{d.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </FadeIn>
    </Page>
  );
}
