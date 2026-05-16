import { cn } from "@/lib/utils";

type P = { children: React.ReactNode; className?: string; onClick?: () => void };

export function Card({ children, className, onClick }: P) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-xl border border-zinc-200 bg-white p-5 shadow-sm",
        "dark:border-zinc-800 dark:bg-zinc-900",
        onClick && "cursor-pointer transition-shadow hover:shadow-md",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[13px] font-medium text-zinc-500 dark:text-zinc-400", className)}>{children}</p>;
}

export function CardValue({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50", className)}>{children}</p>;
}
