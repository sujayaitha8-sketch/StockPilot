import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getItems, addItem, updateItem, deleteItem, seedDefaults } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";

export default function Setup() {
  const c = useCurrency();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["items"], queryFn: getItems });

  const [name, setName] = useState("");
  const [unit, setUnit] = useState("kg");
  const [shelf, setShelf] = useState("7");
  const [cost, setCost] = useState("");
  const [qty, setQty] = useState("0");
  const [editid, setEditid] = useState<number | null>(null);
  const [editqty, setEditqty] = useState("");

  const seed = useMutation({ mutationFn: seedDefaults, onSuccess: () => qc.invalidateQueries({ queryKey: ["items"] }) });
  const add = useMutation({
    mutationFn: addItem,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["items"] }); setName(""); setCost(""); setQty("0"); },
  });
  const upd = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => updateItem(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["items"] }); setEditid(null); },
  });
  const remove = useMutation({ mutationFn: deleteItem, onSuccess: () => qc.invalidateQueries({ queryKey: ["items"] }) });

  function handleAdd() {
    if (!name.trim() || !cost) return;
    add.mutate({ name: name.trim(), unit, shelfdays: parseInt(shelf) || 7, cost: parseFloat(cost) || 0, qty: parseFloat(qty) || 0 });
  }

  function startEdit(it: any) { setEditid(it.id); setEditqty(String(it.qty)); }

  function saveStock(it: any) {
    upd.mutate({ id: it.id, data: { name: it.name, unit: it.unit, shelfdays: it.shelfdays, cost: it.cost, qty: parseFloat(editqty) || 0 } });
  }

  return (
    <Page>
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Store Setup</h1>
            <p className="text-[13px] text-zinc-400">configure items and stock levels</p>
          </div>
          {items.length === 0 && <Button onClick={() => seed.mutate()} loading={seed.isPending}>Load Defaults</Button>}
        </div>
      </FadeIn>

      <FadeIn>
        <Card>
          <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 mb-3">Add Item</p>
          <div className="grid grid-cols-6 gap-3 items-end">
            <div className="col-span-2"><Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tomatoes" /></div>
            <Input label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg" />
            <Input label="Shelf (days)" type="number" value={shelf} onChange={(e) => setShelf(e.target.value)} />
            <Input label={`Cost per ${unit || "unit"} (${c})`} type="number" value={cost} onChange={(e) => setCost(String(Math.max(0, parseFloat(e.target.value) || 0)))} placeholder="40" />
            <Input label={`Stock (${unit || "units"})`} type="number" value={qty} onChange={(e) => setQty(String(Math.max(0, parseFloat(e.target.value) || 0)))} placeholder="0" />
          </div>
          <div className="mt-3 flex justify-end"><Button onClick={handleAdd} loading={add.isPending}>Add Item</Button></div>
        </Card>
      </FadeIn>

      <FadeIn>
        {items.length === 0 ? <Empty title="No items yet" desc="load defaults or add your own above" /> : (
          <Card className="p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                  {["Item", "Unit", "Shelf", "Cost (per unit)", "Stock", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((it: any) => (
                  <tr key={it.id} className="border-b border-zinc-50 dark:border-zinc-800 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                    <td className="px-4 py-2.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {it.name}
                      {it.isdefault && <Badge variant="outline" className="ml-2">default</Badge>}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{it.unit}</td>
                    <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{it.shelfdays}d</td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">{c}{it.cost}/{it.unit}</td>
                    <td className="px-4 py-2.5">
                      {editid === it.id ? (
                        <div className="flex items-center gap-1.5">
                          <input type="number" className="w-20 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-sm font-mono focus:border-emerald-500 focus:outline-none dark:text-zinc-100"
                            value={editqty} onChange={(e) => setEditqty(String(Math.max(0, parseFloat(e.target.value) || 0)))} autoFocus
                            onKeyDown={(e) => { if (e.key === "Enter") saveStock(it); if (e.key === "Escape") setEditid(null); }} />
                          <Button size="sm" onClick={() => saveStock(it)} loading={upd.isPending}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditid(null)}>✕</Button>
                        </div>
                      ) : (
                        <button onClick={() => startEdit(it)} className="font-mono text-zinc-800 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer" title="click to edit stock">
                          {it.qty} {it.unit}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {!it.isdefault && <Button variant="ghost" size="sm" onClick={() => remove.mutate(it.id)} className="text-red-400 hover:text-red-600">Remove</Button>}
                    </td>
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
