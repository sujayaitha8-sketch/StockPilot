import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getSettings, updateSetting } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Page, FadeIn } from "@/components/ui/page";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function Settings() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const [f, setF] = useState<Record<string, string>>({});
  const { theme, toggle } = useTheme();

  useEffect(() => { if (settings) setF(settings); }, [settings]);

  const save = useMutation({
    mutationFn: async () => { for (const [k, v] of Object.entries(f)) await updateSetting(k, v); },
    onSuccess: () => {
      // refresh settings so currency provider picks up the change
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  function set(k: string, v: string) { setF((p) => ({ ...p, [k]: v })); }

  return (
    <Page>
      <FadeIn>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="text-[13px] text-zinc-400">configure your store</p>
      </FadeIn>

      <FadeIn>
        <Card>
          <CardTitle>Appearance</CardTitle>
          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Dark Mode</p>
              <p className="text-[12px] text-zinc-400">switch between light and dark theme</p>
            </div>
            <button onClick={toggle} className={cn("relative h-6 w-10 rounded-full transition-colors", theme === "dark" ? "bg-emerald-600" : "bg-zinc-300")}>
              <span className={cn("absolute top-1 left-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform", theme === "dark" ? "translate-x-4" : "translate-x-0")} />
            </button>
          </div>
        </Card>
      </FadeIn>

      <FadeIn>
        <Card>
          <CardTitle>Store Information</CardTitle>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Input label="Store Name" value={f.storename || ""} onChange={(e) => set("storename", e.target.value)} />
            <Select label="Country" value={f.country || "India"} onChange={(e) => set("country", e.target.value)}
              options={["India","Japan","Nepal","Indonesia","Kenya","Nigeria","Other"].map((x) => ({ value: x, label: x }))} />
            <Input label="City" value={f.city || ""} onChange={(e) => set("city", e.target.value)} />
            <Select label="Currency" value={f.currency || "INR"} onChange={(e) => set("currency", e.target.value)}
              options={[{ value: "INR", label: "₹ INR" },{ value: "JPY", label: "¥ JPY" },{ value: "USD", label: "$ USD" },{ value: "NPR", label: "रू NPR" },{ value: "KES", label: "KSh KES" }]} />
          </div>
        </Card>
      </FadeIn>

      <FadeIn>
        <Card>
          <CardTitle>Location (for weather forecasts)</CardTitle>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Input label="Latitude" value={f.lat || ""} onChange={(e) => set("lat", e.target.value)} placeholder="e.g. 35.6762" />
            <Input label="Longitude" value={f.lng || ""} onChange={(e) => set("lng", e.target.value)} placeholder="e.g. 139.6503" />
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">used for tomorrow's weather to detect spoilage risk</p>
        </Card>
      </FadeIn>

      <FadeIn>
        <Card>
          <CardTitle>Preferences</CardTitle>
          <div className="mt-3">
            <Select label="Peak Sales Time" value={f.peaktime || "morning"} onChange={(e) => set("peaktime", e.target.value)}
              options={[{ value: "morning", label: "Morning (6–10 AM)" },{ value: "midday", label: "Midday (10 AM–2 PM)" },{ value: "afternoon", label: "Afternoon (2–5 PM)" },{ value: "evening", label: "Evening (5–8 PM)" },{ value: "night", label: "Night (8–10 PM)" }]} />
          </div>
        </Card>
      </FadeIn>

      <FadeIn>
        <div className="flex justify-end">
          <Button size="lg" onClick={() => save.mutate()} loading={save.isPending}>Save Settings</Button>
        </div>
      </FadeIn>
    </Page>
  );
}
