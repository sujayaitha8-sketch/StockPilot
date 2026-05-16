import { cn } from "@/lib/utils";

type P = { title: string; desc?: string; action?: React.ReactNode; className?: string };

export function Empty({ title, desc, action, className }: P) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-20 text-center", className)}>
      <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{title}</h3>
      {desc && <p className="mt-1 text-[13px] text-zinc-400 max-w-xs">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
