# Secret Santa

Draw names together from one link. The organiser adds everyone and sets who can't draw whom. Everyone opens the
link on their own phone and taps their name. When the whole group has joined, the organiser hits **Draw** and each
person sees only their own match.

## How it works

- **Frontend**: React 19 + Vite + Tailwind CSS v4 (`src/`).
- **Backend**: a Cloudflare Worker (`worker/index.ts`) with one Durable Object per group (`worker/group.ts`).
  The Durable Object stores the group, runs the draw server-side, and pushes live updates over WebSockets.
  Each device only ever receives its own match, so nobody can peek in dev tools.
- **Draw**: `shared/draw.ts` picks a random assignment that respects the restrictions. It uses bipartite
  matching, so it always finds a valid draw if one exists and tells you when the restrictions make one impossible.

Nobody signs in. Claiming a name gives that browser a random token, stored in `localStorage`. The organiser gets a
separate admin token. They can open the "Manage from another device" link to use the organiser tools on a second
device. If someone loses access, the organiser can **free up** their name so they can claim it again.

## Development

```sh
npm install
npm run dev        # http://localhost:5173 (Vite + the Worker/Durable Object running locally)
npm run dev:phone  # same, but reachable from phones on your Wi-Fi (use the Network URL it prints)
npm test           # draw algorithm tests
npm run lint
npm run typecheck
```

After changing `wrangler.jsonc`, run `npm run cf-typegen` to regenerate `worker-configuration.d.ts`.

### Testing a whole group locally

Each browser profile counts as one person (identity lives in `localStorage`), so:

1. Create a group in a normal window. That window is the organiser.
2. Copy the invite link into private/incognito windows, other browsers, or phones (with `npm run dev:phone`),
   and pick a different name in each.
3. Draw from the organiser window and watch every window update at once.

`/preview` (dev only) shows the reveal and confetti with a sample name, without needing a group.

## Deploy

One-off setup: a free Cloudflare account, then `npx wrangler login`.

```sh
npm run deploy
```

This builds the site and deploys the static assets, Worker and Durable Object together. It prints a
`https://secret-santa.<your-subdomain>.workers.dev` URL. To use your own domain, add it under the Worker's
**Settings → Domains & Routes** in the Cloudflare dashboard. Durable Objects with SQLite storage work on the
Workers free plan.
