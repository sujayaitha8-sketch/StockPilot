import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { generatePlan, approvePlan } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, ConfidenceBadge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";
import { motion, AnimatePresence } from "framer-motion";

export default function Plan() {
  const qc = useQueryClient();
  const [wb, setWb] = useState(0.5);
  const [buf, setBuf] = useState(1.0);
  const [hz, setHz] = useState(1);
  const [plan, setPlan] = useState<any>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<number, number>>({});
  const [approved, setApproved] = useState(false);

  const gen = useMutation({
    mutationFn: generatePlan,
    onSuccess: (d) => { setPlan(d); setEdits({}); setApproved(false); setOpen(null); },
  });

  const approve = useMutation({
    mutationFn: approvePlan,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["dash"] });
      setApproved(true);
    },
  });

  function handleApprove() {
    if (!plan?.recs) return;
    approve.mutate(plan.recs.map((r: any) => ({
      itemid: r.itemid,
      recqty: r.orderqty,
      appqty: edits[r.itemid] ?? r.orderqty,
      reason: edits[r.itemid] !== undefined ? "manual override" : "",
    })));
  }

  function clearPlan() {
    setPlan(null); setEdits({}); setApproved(false); setOpen(null);
  }

  const hzlabel = hz === 1 ? "tomorrow" : `next ${hz} days`;

  return (
    <Page>
      <FadeIn>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">AI Supply Plan</h1>
        <p className="text-[13px] text-zinc-400">review and approve before any order is placed</p>
      </FadeIn>

      <FadeIn>
        <Card>
          <div className="grid grid-cols-2 gap-6 items-end mb-5">
            <Slider label="Priority" value={wb} onChange={setWb} left="Avoid Stockouts" right="Reduce Waste" />
            <Slider label="Buffer" value={buf} onChange={setBuf} min={1.0} max={1.3} step={0.05} left="1.0x" right="1.3x" />
          </div>

          {/* horizon row */}
          <div className="flex items-center gap-4 mb-5">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Planning Horizon</span>
                <span className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {hzlabel}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                step={1}
                value={hz}
                onChange={(e) => setHz(parseInt(e.target.value))}
                aria-label={`planning horizon: ${hzlabel}`}
                aria-valuetext={hzlabel}
                className="w-full h-1.5 rounded-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                <span>1 day</span>
                <span>1 week</span>
                <span>2 weeks</span>
                <span>30 days</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              size="lg"
              className="flex-1"
              onClick={() => gen.mutate({ wastebias: wb, buffer: buf, days: hz })}
              loading={gen.isPending}
            >
              {plan ? "Regenerate" : "Generate Plan"}
            </Button>
            {plan && (
              <Button size="lg" variant="ghost" onClick={clearPlan}>Clear</Button>
            )}
          </div>
        </Card>
      </FadeIn>

      {plan && (
        <FadeIn>
          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            {plan.weather && (
              <Badge variant="outline">{plan.weather.tempmax}°C · {plan.weather.humidity}%</Badge>
            )}
            <Badge variant="outline">{plan.horizon}-day window</Badge>
            <span>{plan.itemcount} items · {plan.elapsed}s</span>
            {approved && <Badge variant="success">✓ Approved</Badge>}
          </div>
        </FadeIn>
      )}

      <FadeIn>
        {!plan ? (
          <Empty
            title="No plan yet"
            desc="set your horizon, adjust priorities, and generate to get order recommendations"
          />
        ) : (
          <motion.div
            className="space-y-2"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.04 } } }}
          >
            <AnimatePresence>
              {plan.recs.map((r: any) => (
                <motion.div
                  key={r.itemid}
                  variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                  layout
                >
                  <Card
                    className="p-4 cursor-pointer"
                    onClick={() => setOpen(open === r.itemid ? null : r.itemid)}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-9 w-1 rounded-full flex-shrink-0 ${
                          r.daysrem < 1
                            ? "bg-red-400"
                            : r.daysrem < plan.horizon
                            ? "bg-amber-400"
                            : "bg-emerald-400"
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                            {r.name}
                          </span>
                          <ConfidenceBadge level={r.confidence} />
                          {r.discount && <Badge variant="warning">discount</Badge>}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {r.stock} in stock · ~{r.daysrem}d left
                        </p>
                      </div>

                      {/* demand column */}
                      <div className="text-right">
                        <p className="text-[11px] text-zinc-400">{plan.horizon}d demand</p>
                        <p className="font-mono text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                          {r.totaldemand}
                        </p>
                        <p className="text-[10px] text-zinc-400 font-mono">
                          {r.rangelow}–{r.rangehigh}
                        </p>
                      </div>

                      {/* order qty */}
                      <div className="text-right w-20">
                        <p className="text-[11px] text-zinc-400">order qty</p>
                        <input
                          type="number"
                          className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-right font-mono text-sm font-semibold text-zinc-800 dark:text-zinc-200 focus:border-emerald-500 focus:outline-none"
                          value={edits[r.itemid] ?? r.orderqty}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setEdits({ ...edits, [r.itemid]: parseFloat(e.target.value) || 0 })
                          }
                        />
                      </div>
                    </div>

                    <AnimatePresence>
                      {open === r.itemid && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 rounded-lg bg-zinc-50 dark:bg-zinc-800 p-3 text-[12px] text-zinc-500 dark:text-zinc-400">
                            <p>{r.explanation}</p>
                            <p className="mt-1 text-[11px] text-zinc-400">
                              daily avg: {r.dailyforecast} {r.unit}/day
                            </p>
                            {r.method === "prior" && (
                              <p className="mt-2 text-[11px] text-amber-500">
                                using default estimates — your store data will replace these after 14 days
                              </p>
                            )}
                            {r.adjustments.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {r.adjustments.map((a: string) => (
                                  <Badge key={a} variant="outline">{a}</Badge>
                                ))}
                              </div>
                            )}
                            <p className="mt-2 text-[11px] text-zinc-400">method: {r.method}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>

            {!approved && (
              <div className="flex justify-end pt-4">
                <Button size="lg" onClick={handleApprove} loading={approve.isPending}>
                  Approve Plan
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </FadeIn>
    </Page>
  );
}
