# Countersign (sign-off UI)

The sign-off console for hiring decisions proposed by agents, on the F3 policy layer. What it is for is in
`PRODUCT.md`; how it looks and why is in `DESIGN.md`. All candidates, policies and decisions are synthetic.

## Run it

```bash
cd signoff-ui
npm ci --ignore-scripts
npm run dev          # http://127.0.0.1:5190
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on `127.0.0.1:5190` (fixed port; 8765 is the earlier prototype) |
| `npm run typecheck` | TypeScript, no output |
| `npm run build` | Typecheck, then a production build in `dist/` |
| `npm run preview` | Serves `dist/` on `127.0.0.1:5191` |
| `npm run snapshot` | Rewrites `src/snapshot.json` from the policy layer |

## Live on PAPRIKA

With the local PAPRIKA running (see `../policy-layer/README.md`), Countersign can read its cases from PAPRIKA and send
each signature back to it, instead of reading `src/snapshot.json`:

```bash
cd policy-layer && python3 experiments/live.py                     # wipes the local PAPRIKA, starts 9 cases
cd signoff-ui && VITE_PAPRIKA_LIVE=http://127.0.0.1:8093 npm run dev
cd policy-layer && python3 experiments/live_check.py               # optional, on a fresh start: 11 checks
```

The page loads the cases once; after a signature it reloads and shows PAPRIKA's own record. If the connector is
down, the page says so instead of showing old data.

## Data

Everything on screen is read from `src/snapshot.json`: the real output of the policy layer for eight synthetic
cases (seven waiting for sign-off, c02 decided), ten policy versions and the fourteen process steps. To regenerate:

```bash
cd policy-layer && python3 experiments/export_snapshot.py
```

Do not type a number, date or version into a component. Do not name a folder `data/`: the repository ignores it.

## Where things are

```
src/
  snapshot.json        the data (written by the policy layer)
  model/               types, selectors, formatting; the only code that reads the snapshot
  theme/               tokens.css (the brand), astryx-map.css (the Astryx theme), base.css, light/dark
  brand/               the mark
  frame/               the shell: synthetic line, top bar, find a case, router, the travelling highlight
  queue/               screen 1, the sign-off queue
  pages/               decision records, policies and a case: indexes for now
shots/                 screenshots of the queue: light, dark, 375px wide
```

## Astryx

Astryx is pinned to 0.7.12 and installed without install scripts. Keep it that way:

- Never install `@astryxdesign/cli` globally, and do not run `astryx init`: both write agent files outside this folder.
- Read component docs with the local copy: `npx astryx component Table`, `npx astryx docs styling-overview`.
- A minor release can break things. Upgrade on purpose, read the changelog, and run the checks below.

## Checks

Before you say a screen is done: `npm run build`; look at it in light, dark and at 375px; and feed it bad data
(no cases, one case, forty, a very long name, a case on other thresholds).

## Third-party licences

| Package | Licence |
| --- | --- |
| `@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli` (Meta Platforms) | MIT |
| `@stylexjs/stylex` (Meta Platforms) | MIT |
| `react`, `react-dom` | MIT |
| `lucide-react` (icons) | ISC |
| Geist and Geist Mono, via `@fontsource-variable/geist` and `-geist-mono` (Vercel) | SIL Open Font License 1.1 |
| `vite`, `@vitejs/plugin-react`, `typescript` (build only) | MIT, MIT, Apache-2.0 |

MIT gives no right to the names Astryx or Meta.
