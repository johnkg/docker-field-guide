# Docker Field Guide

Static, visual guide to Docker tips, tricks, commands and techniques, from beginner to advanced.

- 6 tracks, 48 planned lessons (see the roadmap on the home page)
- every lesson has a step-through animation that shows the difference (A vs B, before vs after)
- hands-on lessons add a **sandbox**: a simulated Docker CLI with missions. Type real commands and watch containers move between states. Nothing is installed or run.
- `#/play` is a free-play sandbox; `#/lab` shows every animation type

Written against Docker Engine 29.10, Desktop 4.103, Compose v5.8.

## Run

Open `index.html` in a browser. No build, no install.

Or serve the folder:

```powershell
python -m http.server 8772 --directory .
```

## Deploy

Copy `index.html`, `css/`, `js/` and `lessons/` to any static host.

**GitHub Pages:** make this folder its own repo, push to `main`, then set **Settings → Pages → Source** to **GitHub Actions**. The workflow checks the site, then deploys it.

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "feat: docker field guide scaffold"
```

```powershell
git remote add origin https://github.com/<you>/docker-field-guide.git
```

```powershell
git push -u origin main
```

**Single file** (email, claude.ai artifact):

```powershell
node tools/build-artifact.js
```

## Check before deploying

```powershell
node tools/check.js
```

## Files

- `PLAN.md`: decisions, curriculum, phases, how lessons get written
- `index.html`: shell + one script tag per written lesson
- `css/styles.css`: theme tokens (light/dark), layout, visuals, sandbox
- `js/`: engine (`core`, `player`), visuals, `sandbox`, `lab`, `app`
- `lessons/manifest.js`: the full curriculum; `lessons/<track>/*.js`: written lessons
- `tools/`: `check.js` (pre-deploy check), `build-artifact.js` (single-file build)
