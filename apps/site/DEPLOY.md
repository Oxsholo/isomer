# Deploying isomer.sh

The site is a static folder. Nothing runs on a server. Both hosts below are free for this.

## Build a release

The site goes out only from a release folder: `npm run release:build` exports one commit into a fresh folder outside
the repository, checks every generated file and the parity records there, and builds the site with its posters,
proof captures and social card. `apps/site/scripts/deploy.mjs` verifies the release's manifest (the SHA-256 of every
file) and every proof picture the records and pages call for, and refuses anything else, including this folder's own
`out/`.

The proof captures are not committed. A release can only be built in the checkout where the full parity run
(`npx isomer check --all`, see [docs/contributing.md](../../docs/contributing.md)) made them, from that run's commit:
the release build copies each capture only if its SHA-256 is the one the record scored. From a fresh clone it stops
with "the site needs the run's captures, and N are missing or differ"; make a new full run on a Mac first, commit
its records, and build the release from that checkout. Replacement screenshots fail the check.

```sh
npm ci                                                                  # once, at the repo root
(cd apps/site && npm ci)                                                # once
npx --prefix packages/checker/web playwright install chromium webkit   # once: the posters use both
npm run release:build -- --out ../isomer-release                       # any new folder outside the repo
node apps/site/scripts/deploy.mjs ../isomer-release --cloudflare --dry-run   # verify, print the command
```

`npm run build` in `apps/site` (and `npm run dev`) still work for development, without proof captures. They carry no
guarantee, and nothing is published from them.

Check the release before uploading: `<release>/site/r/index.json`, `<release>/site/r/aurora.json` and
`<release>/site/og.png` (1200 by 630) exist.

## Option A: Vercel (Hobby plan, free)

`vercel.json` in this folder sets the output folder (`out`), clean URLs (`/method` serves `method.html`)
and the registry headers: `/r/*` is sent as `application/json` with `Access-Control-Allow-Origin: *`, so
`npx shadcn add https://isomer.sh/r/<name>.json` can fetch it.

From the repository root:

```sh
(cd apps/site && npx vercel login && npx vercel link)   # once: new project, name "isomer"
node apps/site/scripts/deploy.mjs ../isomer-release --vercel     # verifies, then vercel deploy <release>/site --prod
```

The release's site is uploaded as it is; Vercel builds nothing (`vercel.json`'s build command refuses a host build).
Then add the domain: Project, Settings, Domains, add `isomer.sh` and `www.isomer.sh` (set `www` to redirect
to `isomer.sh`).

DNS at the registrar: delete its default parking records, then add:

| Type | Host | Answer | TTL |
|---|---|---|---|
| A | (blank) | `76.76.21.21` | 600 |
| CNAME | `www` | `cname.vercel-dns.com` | 600 |

If the Vercel Domains page shows different values for this project, use those. Vercel issues the HTTPS
certificate once the records resolve, usually within minutes.

## Option B: Cloudflare Pages (free)

`public/_headers` is copied into the site and gives Cloudflare the same registry headers. Cloudflare serves
`404.html` for unknown paths and strips `.html` from URLs by itself, so no other config is needed.

From the repository root:

```sh
(cd apps/site && npx wrangler login && npx wrangler pages project create isomer --production-branch main)   # once
node apps/site/scripts/deploy.mjs ../isomer-release --cloudflare   # verifies, then wrangler pages deploy <release>/site
```

With an API token instead of a login, set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the shell and run
the deploy with `CI=1`.

A bare domain on Cloudflare Pages has to use Cloudflare's nameservers (a plain CNAME at the registrar only works
for subdomains such as `www`):

1. Cloudflare dashboard, Add a domain, `isomer.sh`, Free plan. Cloudflare shows two nameservers.
2. At the registrar: turn DNSSEC off if it is on, then replace the authoritative nameservers with the two from
   Cloudflare. Wait for Cloudflare to mark the domain active (minutes to a few hours).
3. Workers and Pages, the `isomer` project, Custom domains: add `isomer.sh`, then `www.isomer.sh`.
   Cloudflare creates the DNS records itself (a flattened CNAME to `isomer.pages.dev`).
4. Optional: a Redirect Rule sending `www.isomer.sh/*` to `https://isomer.sh/${1}`.

### Holding page

`apps/site/holding/_worker.js` answers every path with 404 "Not found" and `noindex`. It is part of every release
and deploys the same way, for a domain that should be live before the site is:

```sh
node apps/site/scripts/deploy.mjs ../isomer-release --holding   # the release's copy of the holding page
```

A normal deploy replaces it.

## After either deploy

```sh
curl -sI https://isomer.sh/r/aurora.json | grep -i -E 'content-type|access-control'
# content-type: application/json; charset=utf-8
# access-control-allow-origin: *
curl -s https://isomer.sh/r/index.json | head -c 200
curl -sI https://isomer.sh/method | head -1          # 200, no .html in the URL
curl -sI https://isomer.sh/no-such-page | head -1    # 404
```

Then paste `https://isomer.sh` into a link preview and check the card shows the hero effect (catalog.json's `hero`)
under the claim.

## Notes

- The `/skill` page links only the site's own `/skill.md`, which the release builds. Anyone who reads the skill
  from GitHub must use a release tag, never a branch.
- The SwiftUI command is `npx @isomerui/cli add <name> --swift <folder>`. The packages are published only from a
  release, with `node scripts/release/publish-package.mjs <release> cli` (and `react`). `npx isomer` outside a
  checkout would run an unrelated package of the same name.
- Not supported, because they skip the release: publishing a tarball made with `npm pack`, or `npm publish --ignore-scripts`.
