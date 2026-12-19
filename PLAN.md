# Docker Field Guide: Plan

_Status 19/12/2026: phase 0 is done. Phase 1 is done and the lesson schema and look are locked (approved 19/12/2026): 6 primitives, 6 of 48 lessons. Phase 2 is drafted: all 17 Beginner lessons are written and fact-checked (19 of 48 lessons in all, 5 hands-on). Waiting on your review before phase 3 (Intermediate)._

## 1. Goal

A static, visual guide to Docker tips, tricks, commands and techniques, from beginner to advanced.

- **Every lesson shows the difference.** A step-through animation compares before vs after, or A vs B. Below it are the commands, Dockerfile or compose code.
- **Hands-on where it helps.** Some lessons add a **sandbox**: a simulated Docker CLI in the browser with missions. You type real commands and the board animates. Nothing is installed or run for real.
- **Light and easy to deploy.** Plain files, no build, no dependencies.

## 2. Decisions

| Decision | Choice | Why |
|---|---|---|
| Stack | Vanilla HTML, CSS, JS. No framework, no npm, no build step | Open `index.html` and it works. Any static host serves it. Nothing to upgrade. |
| Engine | Reused from `angular-field-guide` (player, flow, timeline, terminal, check, build), renamed `DKG` | Proven: steps are states, stepping back is free, honours reduced motion. |
| Animations | Each step is a **state**; CSS transitions animate between states | Back / jump just re-render. No animation library. |
| Hands-on | `js/sandbox.js`: an in-memory fake engine (images, containers, ports) + terminal input + missions | Real practice with zero setup and zero risk. Works offline and on phones. |
| Lesson loading | One `<script>` per lesson calling `DKG.lesson({...})` | Works from `file://` (JSON `fetch()` doesn't). |
| Curriculum | One `lessons/manifest.js` with all 48 lessons | Roadmap, nav, search and level filter exist before content does. |
| Routing | Hash routes: `#/`, `#/lesson/<id>`, `#/lab`, `#/play` | No server rewrites: GitHub Pages, IIS, a file share all work. |
| Target versions | Engine **29.10**, Desktop **4.103**, Compose **v5.8** (`docker compose`, no `version:`), Buildx **0.39**, `# syntax=docker/dockerfile:1` | Current as of Dec 2026 (research pass). Tag lessons with `since` where a feature is newer. |
| Look | Light/dark tokens; Space Grotesk, Figtree, JetBrains Mono; harbour blue → sea teal accent | Own identity, same build as the other field guides. No Docker logo or branding. |

## 3. Folder layout

```
docker-field-guide/
  index.html              shell + script tags (one per written lesson)
  css/styles.css          tokens, layout, player, one block per primitive, sandbox
  js/core.js              DKG registry, DOM helper h(), highlighter (sh, dockerfile, yaml, json), store
  js/player.js            step player (play/pause/step/back/speed, lanes, meters) + keyed diff
  js/visuals/*.js         primitives: lifecycle, layers, flow, timeline, terminal, mounts
  js/sandbox.js           simulated docker CLI: engine + terminal + lifecycle board + missions
  js/lab.js               one demo per primitive (Visual Lab + preview on planned lessons)
  js/app.js               router, nav, roadmap, lesson renderer, code compare, quiz, playground, theme
  lessons/manifest.js     curriculum: 6 tracks, 48 lessons
  lessons/_template.js    lesson schema (copy this; not loaded)
  lessons/<track>/*.js    written lessons (basics, images, storage, net, compose, prod)
  tools/check.js          pre-deploy check (syntax, assets, lessons vs manifest, quiz, missions); CI runs it
  tools/build-artifact.js inline everything into one HTML file (dist/)
  .github/workflows/deploy.yml   check → stage → GitHub Pages
```

## 4. How a lesson is built

1. **Why**: one plain-language reason it matters (what breaks, leaks, slows or costs).
2. **Live model**: 3–6 step animation, one caption per step. Two lanes for A vs B.
3. **Try it** (hands-on lessons only): sandbox with 4–10 missions, each with a hint.
4. **Code**: commands / Dockerfile / compose. Two tabs for before vs after.
5. **Tips & commands**: each with its own Why.
6. **Gotcha**: the mistake real teams make.
7. **Check**: 3 quiz questions, each with a why; vary the correct index.

## 5. Visual primitives

| Primitive | Status | Shows | Lessons |
|---|---|---|---|
| `lifecycle` | built | Container state machine: created / running / paused / exited / removed, chips slide along command arrows. Also the sandbox board. | 6 |
| `layers` | built | Image layer stack with cache hit / miss / busted, writable layer, dropped build stage, size | 7 |
| `flow` | built | Boxes + arrows: host vs container, ports, networks + DNS, compose graphs, registries | 14 |
| `timeline` | built | Bars on a time axis: build time, stop grace period, health-gated startup, watch, limits | 8 |
| `terminal` | built | Typed CLI playback + generated-files panel | 8 |
| `mounts` | built | Container (writable layer + mount targets) beside each mount's store (volume / host folder / RAM); files appear, survive `rm` or vanish | 5 (4 storage + 1 prod) |

Build a new primitive only if these six can't tell the lesson.

Narrow lanes: when two lanes sit side by side (each under ~460px), `flow`, `layers` and `mounts` switch to a compact layout through container queries, so lessons need no special casing.

## 6. The sandbox (interactive lessons)

- `DKG.Sandbox(host, { title, images, setup, suggest, missions })`. `setup` runs commands silently first, so a lesson can start from a cluttered state. A lesson opts in with `interactive: true` in the manifest plus a `sandbox` block in its file. `#/play` is a free-play sandbox.
- **Simulated commands:** `pull`, `images [-a] [--filter dangling=true]` (hides dangling images by default, as the docs say), `run` (`-d -it --rm --name -p -e`), `create`, `start`, `stop [-t -s]`, `kill [-s]`, `restart`, `pause`, `unpause`, `ps [-a -q]`, `logs [-n -t -f]`, `exec`, `inspect [-f]`, `rm [-f]`, `rmi` (name or ID), `build [-t]` (a sample Node app), `system df`, `container` / `image [-a]` / `builder [-a]` / `system [-a] [--volumes]` `prune [-f]`, `help`, `clear`. Both the classic form and the management form (`docker container ls`) work.
- **Realistic behaviour it already teaches:** port already allocated (container left in created), name conflicts, `rm` refusing a running container, alpine exiting at once without `-it`, postgres exiting 1 without `POSTGRES_PASSWORD`, `--rm`, exit code 137 when a shell PID 1 ignores SIGTERM, `rmi` blocked by a container using the image, rebuilding a tag leaves the old image dangling (`<none>:<none>`) and `ps` then shows the old image ID, pruning a dangling image frees only its own layer because built images share base layers.
- **Missions** are `{ text, hint, test(e) }`, where `e = { verb, opts, args, ok, line, sb }`. Each completes once, in any order.
- **Extend it per track** (planned):
  - volumes: `docker volume create/ls/rm`, `-v`
  - networks: `docker network create/connect`, DNS by name
  - a simple compose mode: `docker compose up/down/ps` from a fixed `compose.yaml`
- Output is trimmed and labelled "simulated". Never claim it is byte-exact.

## 7. Curriculum (full list in `lessons/manifest.js`, rendered at `#/`)

| Track | Beginner | Intermediate | Advanced | Total | Hands-on |
|---|---|---|---|---|---|
| Basics & lifecycle | 7 | 2 | 0 | 9 | 4 |
| Images & Dockerfile | 3 | 4 | 3 | 10 | 0 |
| Storage & volumes | 2 | 3 | 1 | 6 | 0 |
| Networking | 2 | 2 | 2 | 6 | 0 |
| Compose | 2 | 4 | 2 | 8 | 0 |
| Production & debugging | 1 | 3 | 5 | 9 | 1 |
| **Total** | **17** | **18** | **13** | **48** | **5** |

More hands-on lessons follow once the sandbox gains volumes, networks and compose (§6).

**Top gotchas to make sure the curriculum lands** (from the research pass):

- `COPY . .` before installing dependencies busts the cache on every edit
- floating `:latest` tags
- shell-form CMD swallowing SIGTERM (stop waits 10 s)
- `localhost` inside a container
- secrets left in ARG / ENV / layers
- no `.dockerignore`
- disk filling with dangling images and build cache
- bind mounts from `/mnt/c` being slow on WSL
- `-p` binding 0.0.0.0 and bypassing ufw
- `depends_on` without a healthcheck
- ENTRYPOINT vs CMD argument handling
- `compose down -v` deleting data

**Do NOT teach as current:**

- `docker-compose` (v1, hyphen)
- the compose `version:` key
- the legacy builder / `DOCKER_BUILDKIT=0`
- `--link`
- `MAINTAINER`
- `ENV key value` (space form)
- Docker Content Trust (removed in Engine 29)
- aufs / overlay storage drivers

## 8. Phases

| Phase | Scope | Done when |
|---|---|---|
| 0 ✅ | Scaffold, engine, 5 primitives, sandbox, roadmap, Visual Lab, Playground, interactive pilot `basics-lifecycle` | Runs from `file://` and a static server; no console errors; no horizontal scroll at 375px; `node tools/check.js` passes |
| 1 ✅ | **Pilots, one per track:** `img-layer-cache-order`, `st-volume-vs-bind`, `net-localhost`, `cmp-depends-healthy`, `prod-build-secrets` + the `mounts` primitive | Approved 19/12/2026: schema and look are locked |
| 2 🟡 | All Beginner lessons (17) + sandbox: `build`, `system df`, prunes, dangling images, `logs`/`stop` flags | Written, fact-checked, live. Waiting on your review |
| 3 | All Intermediate (18) + sandbox volumes/networks | Same |
| 4 | All Advanced (13) + sandbox compose mode | Same |
| 5 | Polish: search across lesson text, progress page, flashcards / review quiz like the .NET guide, print cheat sheet | — |

## 9. Writing lessons with subagents

Per batch (5–8 lessons):

1. **Writer subagents**, one per track, run in parallel. Each gets:
   - this PLAN.md
   - `lessons/_template.js`
   - the manifest entries
   - the primitive header comments in `js/visuals/*.js`
   - for hands-on lessons, the header of `js/sandbox.js`

   Each writes `lessons/<track>/<id>.js` and runs `node tools/check.js lessons/<track>/<id>.js` (draft mode) until it passes.
2. **Fact-check subagent** (fresh context, no writer notes):
   - checks every command, flag, version tag and claim against docs.docker.com
   - reports anything wrong with the source URL
3. **Main session**:
   - applies fixes
   - adds the script tags to `index.html`
   - runs `node tools/check.js`
   - previews each lesson (no `.err`, no console errors, no horizontal scroll at 375px)

Writers must not touch the engine files. Engine wishes go in CLAUDE.md "Engine wishes".

## 10. Deploy

- **GitHub Pages:**
  - Make this folder its own repo.
  - `.github/workflows/deploy.yml` runs the check, then stages `index.html css js lessons` into `_site/`.
  - Set Pages Source to "GitHub Actions".
- **Anywhere else:** copy `index.html`, `css/`, `js/` and `lessons/` to any static host (IIS, Netlify, S3, a file share).
- **Single file:** `node tools/build-artifact.js` writes `dist/docker-field-guide.html` with everything inlined. Use it for email or a claude.ai artifact.
- Never use root-absolute paths (`/css/...`).

## 11. Open questions

- Should hands-on progress (missions done) persist in localStorage, or reset each visit like now?
- Docker Desktop-only features (`docker debug` needs a paid licence, Model Runner, Gordon): keep them, labelled "Desktop", or leave them out?
- Should Windows/WSL-specific lessons get their own track, or stay inside Storage?
