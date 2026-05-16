import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

type V = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<V, string> = {
  primary: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
  secondary: "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 shadow-sm",
  ghost: "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800",
  danger: "bg-red-600 text-white hover:bg-red-700 shadow-sm",
};

type P = {
  children: React.ReactNode;
  variant?: V;
  size?: "sm" | "md" | "lg";
  className?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
};

export function Button({
  children, variant = "primary", size = "md", className,
  disabled, loading, onClick, type = "button",
}: P) {
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-sm",
  };
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium",
        "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2",
        "disabled:opacity-50 disabled:pointer-events-none",
        styles[variant], sizes[size], className
      )}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </motion.button>
  );
}
