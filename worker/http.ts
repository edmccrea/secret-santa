export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json({ error: err.message }, err.status);
  console.error(err);
  return json({ error: "Something went wrong" }, 500);
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  try {
    const body = await request.json();
    if (body && typeof body === "object") return body as Partial<T>;
  } catch {
    // fall through
  }
  throw new HttpError(400, "Invalid JSON body");
}

export function cleanName(value: unknown, maxLength: number, label: string): string {
  if (typeof value !== "string") throw new HttpError(400, `${label} is required`);
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) throw new HttpError(400, `${label} is required`);
  if (name.length > maxLength) throw new HttpError(400, `${label} must be ${maxLength} characters or fewer`);
  return name;
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const GROUP_ID_PATTERN = /^[a-zA-Z0-9]{10}$/;
