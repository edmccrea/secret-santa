import { useEffect, useRef, useState } from "react";

/**
 * Copies text and remembers which thing was copied for a moment, for "Copied" feedback.
 * Accepts a promise too: Safari only allows copying during the tap, so slow text goes through a
 * ClipboardItem that the browser waits on.
 */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (key: string, text: string | Promise<string>) => {
    if (typeof text === "string") {
      await navigator.clipboard.writeText(text);
    } else if (typeof ClipboardItem === "function") {
      const blob = text.then((t) => new Blob([t], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
    } else {
      await navigator.clipboard.writeText(await text);
    }
    setCopied(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 1500);
  };
  return { copied, copy };
}
