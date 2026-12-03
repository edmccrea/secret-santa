import type { CreateGroupResponse } from "../shared/types";
import { GROUP_ID_PATTERN, HttpError, cleanName, errorResponse, json, randomId, readJson } from "./http";
import { serveHtml } from "./meta";

export { Group } from "./group";

export default {
  async fetch(request, env): Promise<Response> {
    try {
      const [api, resource, groupId] = new URL(request.url).pathname.split("/").filter(Boolean);
      if (api !== "api") return await serveHtml(request, env);
      if (resource !== "groups") throw new HttpError(404, "Not found");

      if (!groupId) {
        if (request.method !== "POST") throw new HttpError(405, "Method not allowed");
        const body = await readJson<{ name: string }>(request);
        const name = cleanName(body.name, 60, "Group name");
        const id = randomId(10);
        const created: CreateGroupResponse = await env.GROUPS.getByName(id).create(id, name);
        return json(created, 201);
      }

      if (!GROUP_ID_PATTERN.test(groupId)) throw new HttpError(404, "This Secret Santa doesn't exist");
      return await env.GROUPS.getByName(groupId).fetch(request);
    } catch (err) {
      return errorResponse(err);
    }
  },
} satisfies ExportedHandler<Env>;
