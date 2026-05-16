import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getItems, scanReceipt, scanImport } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/empty";
import { Page, FadeIn } from "@/components/ui/page";
import { motion, AnimatePresence } from "framer-motion";

type Row = {
  lid: number;
  raw: string;
  conf: number;
  itemid: number | null;
  itemname: string;
  qty: number;
  price: number;
  matched: boolean;
  edited: boolean;
};

type ScanMode = "local" | "cloud";
type Phase = "idle" | "scanning" | "review";

type ReceiptLog = {
  provider: string;
  scanms: number;
  fieldcount: number;
  matchcount: number;
  corrections: number;
  added: number;
  dt: string;
};

let nextlid = 0;
function mkrow(r: any): Row {
  return { ...r, lid: nextlid++, edited: false };
}
function blankrow(): Row {
  return { lid: nextlid++, raw: "", conf: 1, itemid: null, itemname: "", qty: 1, price: 0, matched: false, edited: false };
}

function confbadge(conf: number) {
  const pct = Math.round(conf * 100) + "%";
  if (conf >= 0.8) return <Badge variant="success">{pct}</Badge>;
  if (conf >= 0.5) return <Badge variant="warning">{pct}</Badge>;
  return <Badge variant="danger">{pct}</Badge>;
}

export default function Scan() {
  const c = useCurrency();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const fileref = useRef<HTMLInputElement>(null);
  const cameraref = useRef<HTMLInputElement>(null);
  const { data: items = [] } = useQuery({ queryKey: ["items"], queryFn: getItems });

  const [mode, setMode] = useState<ScanMode>("local");
  const [phase, setPhase] = useState<Phase>("idle");
  const [rows, setRows] = useState<Row[]>([]);
  const [rawlines, setRawlines] = useState<string[]>([]);
  const [dt, setDt] = useState(new Date().toISOString().split("T")[0]);
  const [showraw, setShowraw] = useState(false);

  const [scanms, setScanms] = useState(0);
  const [fieldcount, setFieldcount] = useState(0);
  const [matchcount, setMatchcount] = useState(0);
  const [usedprovider, setUsedprovider] = useState("local");

  const [sessionlog, setSessionlog] = useState<ReceiptLog[]>([]);
  const [dragover, setDragover] = useState(false);

  const scan = useMutation({
    mutationFn: (f: File) => {
      setPhase("scanning");
      return scanReceipt(f, mode);
    },
    onSuccess: (data) => {
      const mapped = (data.rows || []).map(mkrow);
      setRows(mapped);
      setRawlines(data.rawlines || []);
      setScanms(data.scanms || 0);
      setFieldcount(data.fieldcount || 0);
      setMatchcount(data.matchcount || 0);
      setUsedprovider(data.provider || mode);
      setPhase("review");
    },
    onError: () => setPhase("idle"),
  });

  const imp = useMutation({
    mutationFn: (all: Row[]) => {
      const valid = all.filter((r) => r.itemid && r.qty > 0);
      const corrections = all.filter((r) => r.edited).length;
      return scanImport({
        dt,
        rows: valid.map((r) => ({ itemid: r.itemid, qty: r.qty, price: r.price })),
        scanms,
        corrections,
        provider: usedprovider,
      });
    },
    onSuccess: (data, vars) => {
      const corrections = vars.filter((r) => r.edited).length;
      setSessionlog((prev) => [...prev, {
        provider: usedprovider,
        scanms,
        fieldcount,
        matchcount,
        corrections,
        added: data.added || 0,
        dt,
      }]);
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["salessummary"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["dash"] });
      resetfornext();
    },
  });

  function pickfile(f: File) {
    if (!f.type.startsWith("image/")) return;
    scan.mutate(f);
  }

  function onpick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) pickfile(f);
    e.target.value = "";
  }

  function ondrop(e: React.DragEvent) {
    e.preventDefault(); setDragover(false);
    const f = e.dataTransfer.files?.[0];
    if (f) pickfile(f);
  }

  function resetfornext() {
    setRows([]); setRawlines([]); setPhase("idle");
    setShowraw(false); setScanms(0); setFieldcount(0); setMatchcount(0);
    scan.reset(); imp.reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setrow(id: number, field: keyof Row, val: any) {
    setRows((p) => p.map((r) => r.lid === id ? { ...r, [field]: val, edited: true } : r));
  }
  function delrow(id: number) { setRows((p) => p.filter((r) => r.lid !== id)); }
  function addrow() { setRows((p) => [...p, blankrow()]); }

  const validrows = rows.filter((r) => r.itemid && r.qty > 0);
  const unmatched = rows.filter((r) => !r.matched && !!r.raw).length;
  const editedcount = rows.filter((r) => r.edited).length;
  const totalsales = sessionlog.reduce((s, x) => s + x.added, 0);
  const itemopts = [
    { value: "", label: "— select item —" },
    ...items.map((i: any) => ({ value: String(i.id), label: i.name })),
  ];

  const providerinfo = usedprovider === "cloud"
    ? { label: "Cloud scan", variant: "info" as const }
    : { label: "Local scan", variant: "success" as const };

  return (
    <Page>

      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Scan Receipt</h1>
            <p className="text-[13px] text-zinc-400">
              scan, review, confirm
            </p>
          </div>
          {sessionlog.length > 0 && (
            <div className="text-right">
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                {totalsales} sales logged
              </p>
              <p className="text-[11px] text-zinc-400">{sessionlog.length} receipt{sessionlog.length !== 1 ? "s" : ""} this session</p>
            </div>
          )}
        </div>
      </FadeIn>

      {items.length === 0 && (
        <FadeIn>
          <Card className="border-amber-100 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20">
            <p className="text-[13px] text-amber-700 dark:text-amber-400">
              No items in your catalog yet —{" "}
              <button className="underline font-medium" onClick={() => navigate("/setup")}>
                set up items first
              </button>{" "}
              so scanned products can be matched automatically.
            </p>
          </Card>
        </FadeIn>
      )}

      {sessionlog.length > 0 && (
        <FadeIn>
          <div className="flex flex-wrap gap-2">
            {sessionlog.map((s, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
                <span>{s.added} sales</span>
                <span className="text-emerald-500">·</span>
                <span>{s.scanms}ms</span>
                {s.corrections > 0 && (
                  <><span className="text-emerald-500">·</span>
                  <span>{s.corrections} edits</span></>
                )}
              </span>
            ))}
          </div>
        </FadeIn>
      )}

      {(phase === "idle" || phase === "scanning") && (
        <FadeIn>
          <Card>
            {/* mode toggle */}
            <div className="flex items-center justify-between mb-4">
              <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">Scan Mode</p>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden text-[12px] font-medium">
                <button
                  onClick={() => setMode("local")}
                  className={`px-3 py-1.5 transition-colors ${
                    mode === "local"
                      ? "bg-emerald-600 text-white"
                      : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  Local (offline)
                </button>
                <button
                  onClick={() => setMode("cloud")}
                  className={`px-3 py-1.5 transition-colors border-l border-zinc-200 dark:border-zinc-700 ${
                    mode === "cloud"
                      ? "bg-blue-600 text-white"
                      : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  Cloud
                </button>
              </div>
            </div>

            <p className="text-[12px] text-zinc-400 mb-4">
              {mode === "local"
                ? "works without internet, fast, results in 1-3 seconds"
                : "better for messy or handwritten receipts — requires internet and server configuration"}
            </p>

            {phase === "idle" && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  onClick={() => cameraref.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-zinc-200 dark:border-zinc-700 py-8 hover:border-emerald-400 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Take Photo</span>
                  <span className="text-[11px] text-zinc-400">opens camera on mobile</span>
                </button>

                <div
                  role="button"
                  aria-label="upload image"
                  onClick={() => fileref.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragover(true); }}
                  onDragLeave={() => setDragover(false)}
                  onDrop={ondrop}
                  className={[
                    "flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed py-8 cursor-pointer transition-colors",
                    dragover
                      ? "border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20"
                      : "border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600",
                  ].join(" ")}
                >
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Upload Image</span>
                  <span className="text-[11px] text-zinc-400">drop or tap · jpeg · png · webp</span>
                </div>
              </div>
            )}

            <input ref={cameraref} type="file" accept="image/*" capture="environment" className="hidden" onChange={onpick} aria-label="take a photo of a receipt" />
            <input ref={fileref} type="file" accept="image/*" className="hidden" onChange={onpick} aria-label="upload a receipt image" />

            {phase === "scanning" && (
              <div className="space-y-2.5 py-4">
                <div className="flex items-center gap-3">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent flex-shrink-0" />
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 font-medium">
                    Scanning receipt…
                  </p>
                </div>
                <div className="ml-8 space-y-1">
                  {[
                    "reading image",
                    "detecting text",
                    "extracting items",
                    "matching to your catalog",
                  ].map((step) => (
                    <div key={step} className="flex items-center gap-2 text-[12px] text-zinc-400">
                      <span className="h-1 w-1 rounded-full bg-zinc-300 flex-shrink-0" />
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {scan.isError && (
              <div className="mt-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900 px-4 py-3">
                <p className="text-[13px] text-red-600 dark:text-red-400">
                  {mode === "cloud"
                    ? "Cloud scan failed — check your internet connection or switch to local mode"
                    : "Scan failed — try a clearer photo with good lighting"}
                </p>
              </div>
            )}
          </Card>
        </FadeIn>
      )}

      {phase === "review" && (
        <>
          <FadeIn>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={providerinfo.variant}>{providerinfo.label}</Badge>
                <span className="text-[12px] text-zinc-400">{scanms}ms</span>
                <span className="text-[12px] text-zinc-500 dark:text-zinc-400">
                  {fieldcount} items found · {matchcount} auto-matched
                </span>
                {unmatched > 0 && (
                  <span className="text-[12px] text-amber-500">{unmatched} need assignment</span>
                )}
                <Badge variant="warning">review before saving</Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Date</span>
                <input
                  type="date"
                  value={dt}
                  onChange={(e) => setDt(e.target.value)}
                  className="rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-sm text-zinc-800 dark:text-zinc-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </FadeIn>

          <FadeIn>
            {rows.length === 0 ? (
              <Empty
                title="No items detected"
                desc="try a clearer photo, or add rows manually below"
                action={<Button variant="secondary" onClick={resetfornext}>Try Again</Button>}
              />
            ) : (
              <Card className="p-0 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                  <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                    Review each row before saving
                    {editedcount > 0 && (
                      <span className="ml-2 text-amber-500">{editedcount} edit{editedcount !== 1 ? "s" : ""} made</span>
                    )}
                  </p>
                </div>

                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                      <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400 w-16">Match</th>
                      <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400">Item</th>
                      <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400 w-28">Qty</th>
                      <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-400 w-32">Price ({c})</th>
                      <th className="px-4 py-2.5 w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.lid}
                        className={[
                          "border-b border-zinc-50 dark:border-zinc-800",
                          row.edited
                            ? "bg-blue-50/30 dark:bg-blue-950/10"
                            : !row.matched && row.raw
                            ? "bg-amber-50/40 dark:bg-amber-950/10"
                            : "hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30",
                        ].join(" ")}
                      >
                        <td className="px-4 py-2.5">
                          {row.raw ? confbadge(row.conf) : <Badge variant="outline">new</Badge>}
                        </td>
                        <td className="px-4 py-2">
                          <select
                            value={row.itemid ?? ""}
                            onChange={(e) => setrow(row.lid, "itemid", e.target.value ? parseInt(e.target.value) : null)}
                            className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-sm dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
                          >
                            {itemopts.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number" min={0} step={0.1} value={row.qty}
                            onChange={(e) => setrow(row.lid, "qty", parseFloat(e.target.value) || 0)}
                            className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-sm font-mono dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number" min={0} step={0.5} value={row.price}
                            onChange={(e) => setrow(row.lid, "price", parseFloat(e.target.value) || 0)}
                            className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-sm font-mono dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button variant="ghost" size="sm" onClick={() => delrow(row.lid)} className="text-red-400">x</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {rawlines.length > 0 && (
                  <div className="border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      className="w-full px-4 py-2.5 text-left text-[12px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors flex items-center gap-2"
                      onClick={() => setShowraw((v) => !v)}
                    >
                      <span className={`transition-transform inline-block ${showraw ? "rotate-90" : ""}`}>+</span>
                      {showraw ? "hide" : "show"} raw text ({rawlines.length} lines)
                    </button>
                    <AnimatePresence>
                      {showraw && (
                        <motion.div
                          key="rawlines"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-3 space-y-0.5">
                            {rawlines.map((l, i) => (
                              <p key={i} className="text-[11px] font-mono text-zinc-400">{l}</p>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </Card>
            )}
          </FadeIn>

          <FadeIn>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex gap-2">
                <Button variant="secondary" onClick={addrow}>+ Add Row</Button>
                <Button variant="ghost" onClick={resetfornext}>Rescan</Button>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-[12px] text-zinc-400">
                  {validrows.length} of {rows.length} ready
                </p>
                <Button
                  size="lg"
                  onClick={() => imp.mutate(rows)}
                  loading={imp.isPending}
                  disabled={validrows.length === 0}
                >
                  Confirm & Log {validrows.length > 0 ? `${validrows.length} ` : ""}Sales
                </Button>
              </div>
            </div>
          </FadeIn>

          {imp.isError && (
            <FadeIn>
              <p className="text-[13px] text-red-500 text-center">import failed — please try again</p>
            </FadeIn>
          )}

          <FadeIn>
            <Card>
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Nothing is saved until you confirm. Edit any row, delete wrong items, or add rows manually before saving.
              </p>
            </Card>
          </FadeIn>
        </>
      )}

    </Page>
  );
}
