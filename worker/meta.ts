import type { GroupView } from "../shared/types";
import { GROUP_ID_PATTERN } from "./http";

/**
 * Serves the app's HTML with link-preview tags filled in: absolute og:url / og:image (crawlers
 * need them) and, for invite links, the group's name so a pasted link reads
 * "The McCreas · Secret Santa". Only the name is used; it's already visible to anyone with the link.
 */
export async function serveHtml(request: Request, env: Env): Promise<Response> {
  const res = await env.ASSETS.fetch(request);
  if (!res.headers.get("content-type")?.includes("text/html")) return res;

  const url = new URL(request.url);
  const image = `${url.origin}/og.png`;
  const groupName = await lookupGroupName(url.pathname, env);

  const title = groupName ? `${groupName} · Secret Santa` : null;
  const description = groupName
    ? `You're invited to draw names for ${groupName}. Tap your name to join. You'll only ever see who you're buying for.`
    : null;

  const setContent = (value: string | null) => ({
    element(el: Element) {
      if (value !== null) el.setAttribute("content", value);
    },
  });

  return new HTMLRewriter()
    .on('meta[property="og:url"]', setContent(url.origin + url.pathname))
    .on('meta[property="og:image"]', setContent(image))
    .on('meta[name="twitter:image"]', setContent(image))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[name="twitter:title"]', setContent(title))
    .on('meta[name="description"]', setContent(description))
    .on('meta[property="og:description"]', setContent(description))
    .on('meta[name="twitter:description"]', setContent(description))
    .on("title", {
      element(el) {
        if (title) el.setInnerContent(title);
      },
    })
    .transform(res);
}

async function lookupGroupName(pathname: string, env: Env): Promise<string | null> {
  const id = pathname.match(/^\/g\/([^/]+)\/?$/)?.[1];
  if (!id || !GROUP_ID_PATTERN.test(id)) return null;
  try {
    // Anonymous request: no tokens, so the view carries nothing private.
    const res = await env.GROUPS.getByName(id).fetch(new Request(`https://internal/api/groups/${id}`));
    if (!res.ok) return null;
    return ((await res.json()) as GroupView).name;
  } catch {
    return null;
  }
}
