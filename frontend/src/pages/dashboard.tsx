import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getDash, getHwInfo } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Page, FadeIn } from "@/components/ui/page";

export default function Dashboard() {
  const nav = useNavigate();
  const c = useCurrency();
  const { data: d = {} } = useQuery({ queryKey: ["dash"], queryFn: getDash });
  const { data: h = {} } = useQuery({ queryKey: ["hwinfo"], queryFn: getHwInfo });

  return (
    <Page>
      <FadeIn>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Dashboard</h1>
        <p className="text-[13px] text-zinc-400">your store at a glance</p>
      </FadeIn>

      <div className="grid grid-cols-4 gap-3">
        <FadeIn><Card><CardTitle>Days Logged</CardTitle><CardValue>{d.dayslogged || 0}</CardValue></Card></FadeIn>
        <FadeIn><Card><CardTitle>Items Tracked</CardTitle><CardValue>{d.itemcount || 0}</CardValue></Card></FadeIn>
        <FadeIn>
          <Card>
            <CardTitle>Revenue Today</CardTitle>
            <CardValue className="text-emerald-600">{d.revtoday !== undefined ? `${c}${d.revtoday}` : "—"}</CardValue>
            <p className="mt-1 text-[11px] text-zinc-400">{d.salestoday || 0} units</p>
          </Card>
        </FadeIn>
        <FadeIn>
          <Card>
            <CardTitle>Waste Today</CardTitle>
            <CardValue className="text-red-500">{d.discardcosttoday ? `${c}${d.discardcosttoday}` : "—"}</CardValue>
            <p className="mt-1 text-[11px] text-zinc-400">{d.discardstoday || 0} units</p>
          </Card>
        </FadeIn>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <FadeIn>
          <Card>
            <CardTitle>Total Waste Cost</CardTitle>
            <CardValue className="text-red-500">{c}{d.totalwastecost || 0}</CardValue>
            <p className="mt-2 text-[11px] text-zinc-400">since day 1 — this is what stockpilot helps reduce</p>
          </Card>
        </FadeIn>
        <FadeIn>
          <Card>
            <div className="flex items-center gap-2 mb-2">
              <CardTitle>Hardware</CardTitle>
              {h.isintel && <Badge variant="info">Intel®</Badge>}
            </div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">{h.cpu || "—"}</p>
            <p className="mt-1 text-[11px] text-zinc-400">{h.cores || 0} cores · {h.ramgb || 0} GB</p>
          </Card>
        </FadeIn>
        <FadeIn>
          <Card className="bg-emerald-50/60 border-emerald-100 dark:bg-emerald-950/30 dark:border-emerald-900">
            <CardTitle className="text-emerald-600 dark:text-emerald-400">Quick Start</CardTitle>
            <div className="mt-2 space-y-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
              <p>1. set up your store items</p>
              <p>2. log daily sales</p>
              <p>3. generate your supply plan</p>
              <p>4. review, approve, order</p>
            </div>
            <button
              onClick={() => nav("/setup")}
              className="mt-3 w-full rounded-lg bg-emerald-600 py-1.5 text-[12px] font-medium text-white hover:bg-emerald-700 transition-colors"
            >
              Start Setup
            </button>
          </Card>
        </FadeIn>
      </div>
    </Page>
  );
}
