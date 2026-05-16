import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSalesMonthly, getDash } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Page, FadeIn } from "@/components/ui/page";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid
} from "recharts";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtmon(k: string) {
  const [y, m] = k.split("-");
  return `${MONTHS[parseInt(m) - 1]} ${y}`;
}

export default function Impact() {
  const c = useCurrency();
  const { data: monthly = {} } = useQuery({ queryKey: ["salesmonthly"], queryFn: getSalesMonthly });
  const { data: d = {} } = useQuery({ queryKey: ["dash"], queryFn: getDash });

  const months = useMemo(() => Object.keys(monthly).sort(), [monthly]);
  const [idx, setIdx] = useState<number | null>(null);

  const activeidx = idx !== null ? idx : months.length - 1;
  const activemon = months[activeidx] || "";
  const activedata = (monthly as any)[activemon] || [];
  const monthtotal = activedata.reduce((s: number, r: any) => s + r.rev, 0);
  const monthavg = activedata.length ? Math.round(monthtotal / activedata.length) : 0;

  // impact metrics derived from total waste cost
  const wastecost = (d as any).totalwastecost || 0;
  const impactdata = (d as any).impact || {};
  const co2 = impactdata.co2avoided || 0;
  const meals = impactdata.mealsrescued || 0;

  return (
    <Page>
      <FadeIn>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Impact Report</h1>
        <p className="text-[13px] text-zinc-400">how your store is doing over time</p>
      </FadeIn>

      {/* top kpis */}
      <div className="grid grid-cols-3 gap-3">
        <FadeIn>
          <Card>
            <CardTitle>Total Waste Cost</CardTitle>
            <CardValue className="text-red-500">{c}{wastecost.toLocaleString()}</CardValue>
            <p className="mt-1 text-[11px] text-zinc-400">logged since day 1</p>
          </Card>
        </FadeIn>
        <FadeIn>
          <Card className="border-emerald-100 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/30">
            <CardTitle className="text-emerald-600 dark:text-emerald-400">CO₂ Equivalent</CardTitle>
            <CardValue className="text-emerald-600">{co2} kg</CardValue>
            <p className="mt-1 text-[11px] text-zinc-400">CO₂e from logged discards (WRAP 2016)</p>
          </Card>
        </FadeIn>
        <FadeIn>
          <Card className="border-amber-100 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/30">
            <CardTitle className="text-amber-600 dark:text-amber-400">Meals Equivalent</CardTitle>
            <CardValue className="text-amber-600">{meals}</CardValue>
            <p className="mt-1 text-[11px] text-zinc-400">food value lost to waste</p>
          </Card>
        </FadeIn>
      </div>

      {/* monthly revenue chart */}
      {months.length > 0 ? (
        <FadeIn>
          <Card>
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost" size="sm"
                onClick={() => setIdx(Math.max(0, activeidx - 1))}
                disabled={activeidx <= 0}
              >
                Prev
              </Button>
              <div className="text-center">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {fmtmon(activemon)}
                </p>
                <p className="text-[11px] text-zinc-400">{activedata.length} days recorded</p>
              </div>
              <Button
                variant="ghost" size="sm"
                onClick={() => setIdx(Math.min(months.length - 1, activeidx + 1))}
                disabled={activeidx >= months.length - 1}
              >
                Next
              </Button>
            </div>

            <div className="flex justify-center gap-12 mb-5 text-center">
              <div>
                <p className="text-2xl font-bold text-emerald-600">
                  {c}{Math.round(monthtotal).toLocaleString()}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">total revenue</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-zinc-700 dark:text-zinc-300">
                  {c}{monthavg.toLocaleString()}
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">daily average</p>
              </div>
            </div>

            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activedata} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey="dt"
                    tick={{ fontSize: 10, fill: "#a1a1aa" }}
                    tickFormatter={(v) => v.slice(8)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#a1a1aa" }}
                    width={48}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #e4e4e7",
                      fontSize: 12,
                      boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
                    }}
                    formatter={(v: any) => [`${c}${v}`, "Revenue"]}
                    labelFormatter={(l) => `Day ${l.slice(8)}`}
                  />
                  <Bar dataKey="rev" fill="#10b981" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {months.length > 1 && (
              <div className="flex justify-center gap-1.5 mt-3">
                {months.map((m, i) => (
                  <button
                    key={m}
                    onClick={() => setIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === activeidx
                        ? "w-4 bg-emerald-500"
                        : "w-1.5 bg-zinc-300 dark:bg-zinc-600"
                    }`}
                  />
                ))}
              </div>
            )}
          </Card>
        </FadeIn>
      ) : (
        <FadeIn>
          <Card>
            <p className="text-[13px] text-zinc-400 text-center py-8">
              no sales recorded yet — start logging daily sales to see your revenue trend
            </p>
          </Card>
        </FadeIn>
      )}

      {/* waste context */}
      <FadeIn>
        <Card className="bg-zinc-50 dark:bg-zinc-800/60 border-zinc-100 dark:border-zinc-700">
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            The waste cost above is money that left your store without generating revenue.
            StockPilot's AI plan helps reduce this by forecasting exactly what you need —
            so you order less of what goes unsold and more of what runs out.
          </p>
        </Card>
      </FadeIn>
    </Page>
  );
}
