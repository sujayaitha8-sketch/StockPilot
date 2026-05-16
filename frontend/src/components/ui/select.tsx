import { cn } from "@/lib/utils";

type P = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  options: { value: string; label: string }[];
};

export function Select({ label, options, className, ...rest }: P) {
  return (
    <div className="space-y-1.5">
      {label && <label className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">{label}</label>}
      <select
        className={cn(
          "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm",
          "dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100",
          "focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20",
          className
        )}
        {...rest}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
