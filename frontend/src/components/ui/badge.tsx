import { cn } from "@/lib/utils";

type V = "default" | "success" | "warning" | "danger" | "info" | "outline";

const styles: Record<V, string> = {
  default: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  danger: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400",
  info: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  outline: "border border-zinc-200 text-zinc-500 bg-transparent dark:border-zinc-700 dark:text-zinc-400",
};

type P = { children: React.ReactNode; variant?: V; className?: string };

export function Badge({ children, variant = "default", className }: P) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
      styles[variant], className
    )}>
      {children}
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: string }) {
  const m: Record<string, V> = { high: "success", medium: "warning", low: "danger" };
  return <Badge variant={m[level] || "default"}>{level} confidence</Badge>;
}
