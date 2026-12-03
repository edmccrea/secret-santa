import { Button } from "@/components/ui/button";
import { Card, Page, TopBar } from "@/components/ui/layout";
import { navigate } from "@/lib/navigate";

export function NotFound({ title = "Not found", message = "We couldn't find that page." }: { title?: string; message?: string }) {
  return (
    <Page>
      <TopBar />
      <Card title={title} description={message}>
        <Button className="w-full" variant="accent" size="lg" onClick={() => navigate("/")}>
          Start a new Secret Santa
        </Button>
      </Card>
    </Page>
  );
}
