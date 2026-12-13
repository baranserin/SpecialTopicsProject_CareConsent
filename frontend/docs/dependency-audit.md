# Frontend dependency audit and disposition (CC-02)

**Owner:** Elif Naz Akdora (frontend, E5). **Date:** 2026-12-13. **Lockfile:** `frontend/package-lock.json`
at branch `fix/frontend-acceptance-closure` (no dependency changed on this branch).
**Raw output:** [`npm audit --json`](test-evidence/2026-12-13-8a724b8/audit-full.json) and
[`npm audit --omit=dev --json`](test-evidence/2026-12-13-8a724b8/audit-prod.json), npm 11.16.0,
Node v24.18.0, taken 2026-12-13 17:44 UTC.

This document records findings; it **does not close any of them**. All six findings are still open in
the lockfile. Nothing was upgraded: every available fix is a semver-major change (or, for `ethers`, a
downgrade to v5), and a major upgrade a week before submission needs the risk analysis below and a team
decision first.

## Summary

| | Full audit | Production only (`--omit=dev`) |
|---|---|---|
| Findings (packages) | **6**: 2 moderate, 4 high | **4**: 1 moderate, 3 high |
| Same as the earlier Phase 5 audit | yes (6 / 2 moderate / 4 high) | yes (4 / 1 moderate / 3 high) |

npm reports severity per package, from the worst advisory on it. "Production" here means npm's
dependency type (`dependencies` in `package.json`). That is not the same as "shipped to the browser":
the build bundles only the code the app imports, so reachability is checked separately below.

## Findings

| Package (installed) | Type, path | Advisories (severity) | Fixed in | Reachable in this app? | Disposition |
|---|---|---|---|---|---|
| `ws` 8.21.0 | production, transitive: `ethers@6.17.0 → ws@8.21.0` | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) memory exhaustion via unbounded automatic pong responses (high, CVSS 7.5) | `ws` 8.23.0 | **No.** `ws` is a Node WebSocket library. ethers' `browser` field maps its socket module to `ws-browser.js` (the browser's own `WebSocket`), and the app uses no `WebSocketProvider` (only `BrowserProvider` over MetaMask). Checked in the production bundle: 0 occurrences of `WebSocket`, `permessage-deflate`, `Sec-WebSocket-Key` or `autoPong`. The Node test scripts use `fetch` for JSON-RPC, not `ws`. | **Open, not reachable.** Fix without a major change: an `overrides` entry `"ws": "^8.23.0"` (same major as ethers expects). Proposed, not applied. |
| `ethers` 6.17.0 | production, direct | none of its own; flagged only **via `ws`** (high) | npm suggests `ethers` 5.8.0 (a downgrade to v5: not a fix, a rewrite) | As `ws` above. | **Open, via `ws` only.** Do not downgrade. Closes with the `ws` override; 6.17.0 is the newest v6. |
| `react-router` 6.30.6 | production, transitive: `react-router-dom@6.30.6 → react-router@6.30.6` | [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) polynomial ReDoS in `matchPath`/`matchRoutes` trailing-slash handling (high); [GHSA-wrjc-x8rr-h8h6](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6) open redirect via backslash in `<Link>`/`useNavigate` (moderate); [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) open redirect via tab in `redirect()` paths (moderate); [GHSA-337j-9hxr-rhxg](https://github.com/advisories/GHSA-337j-9hxr-rhxg) constructor injection in `deserializeErrors()` during SSR hydration (moderate, CVSS 6.1) | 7.18.3 (all four) | **ReDoS: reachable in principle, low impact.** Route matching runs on the URL path at every navigation (`BrowserRouter`). A crafted long path can slow the visitor's own tab. There is no server-side rendering, so the cost stays in that one tab. **Open redirects: not reachable.** Every `navigate`/`<Navigate>`/`<Link>` target is a fixed internal route. The one value taken from navigation state, the "return to" path after sign-in, must match `^/[a-z0-9/-]*$` and the role's own prefix (`landingAfterSignIn`, `src/app/roleRoutes.ts`), so no backslash or tab gets through. No `redirect()` (data-router loaders) is used. **SSR hydration: not reachable.** The app is client-only (`createRoot`, `BrowserRouter`, no data router, no `hydrateRoot`). The bundle has no `__staticRouterHydrationData`. | **Open.** ReDoS accepted as low risk until the upgrade; the other three are not reachable. Fix needs React Router 7 (major). |
| `react-router-dom` 6.30.6 | production, direct | via `react-router` (moderate) | 7.18.7 (major) | As `react-router`. | **Open**, as above. |
| `vite` 5.4.21 | **development**, direct (also via `@vitejs/plugin-react`) | Dev server only: path traversal in optimized-deps `.map` handling; `server.fs.deny` bypass on Windows alternate paths; files outside `server.fs.allow` served on non-Windows; cross-origin script via custom middleware (low); bundled `launch-editor` issues on Windows (NTLMv2 hash disclosure via UNC path, `%` escaping, CLI flag misinterpretation, `existsSync` check bypass, the last one high) | 6.4.4 (6.x line, with esbuild `^0.25.0`); npm offers 8.4.2 | **Development only.** None of this code is in the production build (`vite build` emits static files). It matters while `npm run dev` runs: the dev server listens on `localhost` only (no `--host`), with `server.fs.allow` limited to `.` and `../contracts/abi`. Risk: a malicious web page open in the same browser during development, or a crafted file path, against the developer's machine. | **Open, development risk.** Mitigation until upgrade: run the dev server only on loopback (as configured), never with `--host`, and not while browsing untrusted sites. |
| `esbuild` 0.21.5 | **development**, direct (also via `vite`) | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) any website can send requests to the esbuild **development server** and read the response (moderate, CVSS 5.3) | 0.25.0 (npm offers 0.28.2) | **Not reachable.** The advisory concerns `esbuild --serve`. Vite uses esbuild as a transformer, not as a server, and the tests call `esbuild.build()` only (bundling sources for `node:test`). | **Open, not reachable.** Closes with the Vite upgrade. |

## Risk analysis for the major upgrades (not done)

| Upgrade | Closes | What changes for this app | Risk a week before submission |
|---|---|---|---|
| `ws` override `^8.23.0` (same major) | `ws` (high), `ethers` (high) | Nothing in the browser bundle (ws is not in it). Lockfile change only. | **Low.** Recommended first step once the team agrees. Verify with `npm audit`, `npm test`, build, e2e and the gateway suites. |
| `react-router-dom` 6.30 → 7.18.7 | `react-router` (high), `react-router-dom` (moderate) | v7 merges `react-router-dom` into `react-router`, changes relative-path resolution in splat routes and `startTransition` defaults (the v6 "future flags"), and needs React 18+ (the app has React 18). The app uses `BrowserRouter`, `Routes`, `Navigate`, `Link`, `NavLink`, `useNavigate`, `useLocation`, `useSearchParams`: the APIs still exist. Every route, guard and redirect (wrong-role, sign-in return path, demo isolation) must be re-verified. | **Medium.** 18 source files import `react-router-dom`. The e2e suite covers the route guards and navigation (278 checks), so a regression would be visible, but the change is broad. |
| `vite` 5 → 6.4.x or 8.x, with `esbuild` | `vite` (high), `esbuild` (moderate), dev only | Vite 8 needs Node `^20.19 || >=22.12` (Node 24 is used here) and has its own config and plugin changes (`@vitejs/plugin-react` must move with it). Vite 6 has fewer changes. Output is static files either way. | **Medium for the build, none at run time.** The risk is a broken dev server or build on a teammate's machine during the demo week. Can be done after submission without affecting the delivered app. |

## Recommendation (for team decision)

1. **Now, if the team agrees:** add the `ws` override (same major, outside the browser bundle) and re-run
   every suite. This closes the two production "high" findings that come only from `ws`.
2. **Keep open with this reasoning:** React Router (one low-impact, client-only ReDoS and three
   unreachable advisories) and Vite/esbuild (development only). Plan both majors after the final
   submission, each with a full regression run.
3. Re-run `npm audit` on the nominated candidate commit and attach the output to the CC-02 record. New
   advisories can appear at any time; this table is valid for the date above.

The audit and bundle checks are frontend scope. The CC-02 preflight items (persisted KEK, gateway restart,
Kubo inventory) belong to Baran and Hasan and are not covered here.
