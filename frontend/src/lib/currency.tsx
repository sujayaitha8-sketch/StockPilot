import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSettings } from "./api";

const symbols: Record<string, string> = {
  INR: "₹",
  JPY: "¥",
  USD: "$",
  NPR: "रू",
  KES: "KSh",
};

const Ctx = createContext<string>("₹");

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { data } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const code = data?.currency || "INR";
  const sym = symbols[code] || code;

  return <Ctx.Provider value={sym}>{children}</Ctx.Provider>;
}

export function useCurrency() {
  return useContext(Ctx);
}
