import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "./lib/theme";
import { CurrencyProvider } from "./lib/currency";
import { Layout } from "./components/layout";
import Dashboard from "./pages/dashboard";
import Setup from "./pages/setup";
import Sales from "./pages/sales";
import Plan from "./pages/plan";
import Discards from "./pages/discards";
import Purchases from "./pages/purchases";
import Impact from "./pages/impact";
import Results from "./pages/results";
import Settings from "./pages/settings";
import NotFound from "./pages/notfound";
import Scan from "./pages/scan";

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
});

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <CurrencyProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/"          element={<Dashboard />} />
                <Route path="/setup"     element={<Setup />} />
                <Route path="/sales"     element={<Sales />} />
                <Route path="/scan"      element={<Scan />} />
                <Route path="/plan"      element={<Plan />} />
                <Route path="/discards"  element={<Discards />} />
                <Route path="/purchases" element={<Purchases />} />
                <Route path="/impact"    element={<Impact />} />
                <Route path="/results"   element={<Results />} />
                <Route path="/settings"  element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </CurrencyProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
