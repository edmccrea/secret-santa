import { useEffect, useState } from "react";
import { HomePage } from "./pages/HomePage";
import { GroupPage } from "./pages/GroupPage";
import { NotFound } from "./pages/NotFound";
import { PreviewPage } from "./pages/PreviewPage";
import { OgPage } from "./pages/OgPage";

export function App() {
  const [path, setPath] = useState(location.pathname);

  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  if (path === "/") return <HomePage />;
  if (import.meta.env.DEV && path === "/preview") return <PreviewPage />;
  if (import.meta.env.DEV && path === "/og-image") return <OgPage variant="image" />;
  if (import.meta.env.DEV && path === "/og-icon") return <OgPage variant="icon" />;
  const match = path.match(/^\/g\/([a-zA-Z0-9]{10})\/?$/);
  if (match) return <GroupPage key={match[1]} id={match[1]} />;
  return <NotFound />;
}
