import { cn } from "@/lib/utils";

type P = {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  left?: string;
  right?: string;
  className?: string;
};

export function Slider({ value, onChange, min = 0, max = 1, step = 0.1, label, left, right, className }: P) {
  return (
    <div className={cn("space-y-2", className)}>
      {label && <label className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">{label}</label>}
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 accent-emerald-600 cursor-pointer"
      />
      {(left || right) && (
        <div className="flex justify-between text-[11px] text-zinc-400">
          <span>{left}</span><span>{right}</span>
        </div>
      )}
    </div>
  );
}
