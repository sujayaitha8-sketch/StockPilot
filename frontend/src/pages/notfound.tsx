import { useNavigate } from "react-router-dom";
import { Page, FadeIn } from "@/components/ui/page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const nav = useNavigate();
  return (
    <Page>
      <FadeIn>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-5xl font-bold text-zinc-200 dark:text-zinc-700">404</p>
          <p className="mt-3 text-sm font-medium text-zinc-500 dark:text-zinc-400">
            page not found
          </p>
          <Button className="mt-6" onClick={() => nav("/")}>
            Back to Dashboard
          </Button>
        </div>
      </FadeIn>
    </Page>
  );
}
