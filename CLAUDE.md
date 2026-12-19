# CLAUDE.md — Docker Field Guide

## Scope note

This is a **personal learning project**, meant to live in its own repository.

The ticket-based conventions in `Claude/Code/CLAUDE.md` **do not apply here**:
- no ticket-number markers in code
- no ticket changelog lines
- no spec files
- no asking for ticket numbers

Write normal comments.

## What it is

A static, visual site of Docker tips, tricks, commands and techniques, from beginner to advanced.
- Every lesson has an animation you step through to see the difference.
- Hands-on lessons add a **sandbox**: a simulated Docker CLI with missions.

**`PLAN.md` is the source of truth** for decisions, curriculum, phases, open questions and the subagent workflow for writing lessons.

## Structure

| File | Holds |
|---|---|
| `index.html` | Shell, plus one `<script>` per written lesson under its track comment. `app.js` loads last. |
| `css/styles.css` | Tokens (light and both dark blocks), layout, player, one block per primitive, sandbox |
| `js/core.js` | `window.DKG` registry (`plan`, `lesson`, `visual`), `h()` DOM builder, `highlight()` (sh, dockerfile, yaml, json), `codeBlock()`, `store` (localStorage in try/catch, keys `dkg.*`) |
| `js/player.js` | `DKG.Player(host, spec)` and `DKG.keyed()` (keyed enter/leave diff) |
| `js/visuals/*.js` | Primitives: `lifecycle`, `layers`, `flow`, `timeline`, `terminal`, `mounts`. Each file's header comment documents its state shape. |
| `js/sandbox.js` | `DKG.Sandbox(host, opts)`: in-memory fake engine, terminal input, lifecycle board, missions. Header documents the options and mission `test(e)` contract. |
| `js/lab.js` | `DKG.labDemos` (one per primitive) + `DKG.labCode`. Used at `#/lab` and as the preview on planned lessons. |
| `js/app.js` | Hash router (`#/`, `#/lesson/<id>`, `#/lab`, `#/play`), nav, roadmap, lesson renderer, code compare, quiz, playground, theme |
| `lessons/manifest.js` | Tracks and all planned lessons: `{ id, track, level b/i/a, title, since, visual, interactive, what, idea }`. Array order is reading order. |
| `lessons/_template.js` | Lesson schema. Not loaded. |
| `tools/check.js` | Pre-deploy check, also run in CI. Draft mode: `node tools/check.js lessons/<track>/<id>.js` |
| `tools/build-artifact.js` | Inlines everything into `dist/docker-field-guide.html` |

No build step, no dependencies. Only external resource: Google Fonts, with system fallbacks.

## Engine rules

The engine is copied from `angular-field-guide`, renamed `AFG` → `DKG`. Fixes to the shared parts (`player.js`, `flow`, `timeline`, `terminal`, `check.js`) can be ported both ways.

- **A visual is a list of states.**
  - The player reduces each step over the one before it (shallow merge; `terminal` appends lines).
  - `render(ctx, state, {dir, jump, animate})` must be **idempotent**, because back and dot-clicks jump.
- **Animate only with CSS** transitions or keyframes. Respect `animate: false` (jumps, reduced motion).
- **Lanes** (`spec.lanes`) step in sync. Use them for every A vs B. Lanes must set `type`.
- **Single-lane specs** without a `type` take the manifest's `visual` (lessons) or the demo's `type` (lab, via `labSpec()` in `app.js`).
- **`state.meters`** = `[{label, value, tone: good|bad|warn}]` on any lane.
- **`lifecycle` is shared with the sandbox.** `js/sandbox.js` calls its `mount`/`render` directly, so keep its state shape stable.
- **New primitive:**
  - add `js/visuals/<name>.js` and its script tag
  - add a CSS block
  - add a lab demo
  - list it in `PLAN.md` §5
- **New sandbox command:** add it to the `run()` switch, to `HELP`, and to `PLAN.md` §6. Output must stay plausible and is labelled simulated.
- **Narrow lanes:** `lifecycle` stacks the chips in one box like cards when the board is under 460px (the box corner shows the count). `flow`, `layers` and `mounts` use container queries (`@container (max-width:460px)`) for a compact layout when two lanes sit side by side. Do the same for any new primitive.
- **Timeline notes:** a bar note sits inside bars ≥30% wide, flips left of bars ending past 70%, else sits after the bar.
- **Grid overflow:** lesson grids use `minmax(0,1fr)` with `min-width:0` children, or a long code line widens the page on phones.
- **Cache when previewing:** `python -m http.server` lets the browser cache JS. After editing, force a refetch (`fetch(url, {cache:'reload'})` per asset, then reload) or a hard reload.

## Engine wishes (not built yet)

- `mounts`: a `cmd` banner like `lifecycle` (writers put commands in `note` today), and a way to show a host-side edit.
- `flow`: a node nested inside another node (a container frame with its own loopback).
- `timeline`: several bars per row (each probe or restart as its own tick).
- `layers`: a metadata-only layer (CMD, 0 B) and a per-layer "inspect" popout showing file contents.
- Sandbox: volumes, networks, a compose mode.
- `lifecycle`: a "health" badge on chips (starting / healthy / unhealthy) for `prod-healthchecks`, and restart-policy lanes.
- `lifecycle`: a resource box (network / volume) so `compose down` vs `down -v` shows on the board; an error flash for a failed command; "exit then auto-remove" as two hops in one step.
- `flow`: a per-lane note/command line like `mounts`; an edge that fades out while its replacement appears (a tag moving).
- `timeline`: a "build 1 / build 2" group divider.
- `terminal`: an in-container prompt (`/ #`) styled apart from output.
- Sandbox: `ps --filter/--format`, prune `--filter until=` (parsed, not applied), `builder prune` without `-a` clears all cache (real: dangling only), Engine 29's new default `image ls` layout (sandbox keeps the classic columns).

## Content rules (staple)

- **Every lesson, tip and command gets a plain-language "Why"** that names the concrete consequence.
- **Modern Docker only:**
  - `docker compose` (space), `compose.yaml` without `version:`
  - BuildKit, `# syntax=docker/dockerfile:1`
  - Never teach the items in `PLAN.md` §7 "Do NOT teach as current".
- **Re-check versions** and flags against docs.docker.com when writing. Manifest `since` tags came from a research pass.
- **Animations:** 3–6 steps, one caption sentence per step.
- **Quizzes:** 3 questions with a `why` each; vary the correct index.
- **Sandbox missions:** 4–10 per lesson, each with a `hint`. Tests read `e.verb/opts/args/ok` or `e.sb` state.
- **Escape `<` as `&lt;`** in HTML string fields. Code `src` fields are raw, because the highlighter escapes them.
- **Terminal output, sizes and timings are illustrative.** Keep them labelled as such.

## Deploy

See `PLAN.md` §10. GitHub Pages workflow is in `.github/workflows/deploy.yml`.
- Never use root-absolute paths.
- A new top-level folder the site needs must be added to the workflow's **Stage site** `cp` line.
- Per the root rules, Claude runs no git commands here. Push steps are in `README.md` for the user to run.

## Verify after changes

- `node tools/check.js` exits 0.
- Preview config `docker-field-guide` in `Code/.claude/launch.json`, port 8772.
- `#/lab`, `#/play` and each edited lesson have:
  - no `.err` elements
  - no console errors
  - no horizontal scroll at 375px

### Before starting work here

- Read this `CLAUDE.md` and `PLAN.md` first.
- In `memory.md`, read the `##` headers only. If the area you're working on has a header, read its bullets; if not, don't read further.
