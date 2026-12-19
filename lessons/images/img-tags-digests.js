(function () {
  // sample digests, shortened; node positions are shared by both lanes
  const A = (s, val) => ({ k: 'a', x: 150, y: 165, w: 200, h: 60, label: 'image A', val: val || 'sha256:1a2b…', s });
  const B = (s, val) => ({ k: 'b', x: 450, y: 165, w: 200, h: 60, label: 'image B', val: val || 'sha256:9f8e…', s });
  const lap = (val, s) => ({ k: 'lap', x: 150, y: 285, w: 200, h: 56, label: 'laptop build', val, s });
  const ci = (val, s) => ({ k: 'ci', x: 450, y: 285, w: 200, h: 56, label: 'CI build', val, s });
  const tag = (val, s) => ({ k: 'ref', x: 300, y: 50, w: 220, h: 50, label: 'node:22', val, s, shape: 'pill' });
  const pin = (val, s) => ({ k: 'ref', x: 300, y: 50, w: 260, h: 50, label: 'node:22@sha256:…', val, s, shape: 'pill' });

  DKG.lesson({
    id: 'img-tags-digests',

    lead: 'A tag like <code>node:22</code> or <code>:latest</code> is a movable label: the publisher can point it at a new image at any time. A digest (<code>@sha256:…</code>) is a fingerprint of the image content, so it always means exactly the same image.',
    why: 'With <code>FROM node:22</code>, the base image can change overnight without one line of your repo changing. Your laptop keeps building on the old copy it cached, a fresh CI runner pulls the new one, and you ship an image nobody tested. When something breaks you cannot even tell which base you got. Pinning a digest makes every build use the same bytes until you change it on purpose.',

    visual: {
      interval: 2300,
      lanes: [
        { label: 'FROM node:22', type: 'flow', steps: [
          { h: 330,
            nodes: [tag('tag', 'hot'), A('ok'), lap('built on A')],
            edges: [{ from: 'ref', to: 'a', label: 'points to' }, { from: 'a', to: 'lap', label: 'FROM', s: 'pulse' }],
            meters: [{ label: 'laptop', value: 'A' }, { label: 'CI', value: '—' }] },
          { nodes: [tag('moved', 'hot'), A('dim'), B('hot'), lap('still has A')],
            edges: [{ from: 'ref', to: 'b', label: 'points to', s: 'pulse' }],
            meters: [{ label: 'laptop', value: 'A' }, { label: 'CI', value: '—' }] },
          { nodes: [tag('tag'), A('dim'), B(''), lap('built on A'), ci('built on B', 'bad')],
            edges: [{ from: 'ref', to: 'b', label: 'points to' }, { from: 'a', to: 'lap', label: 'cached', s: 'dim' }, { from: 'b', to: 'ci', label: 'FROM', s: 'pulse' }],
            meters: [{ label: 'laptop', value: 'A', tone: 'warn' }, { label: 'CI', value: 'B', tone: 'bad' }] },
          { nodes: [tag('tag'), A('dim'), B(''), lap('B after --pull', 'bad'), ci('built on B', 'bad')],
            edges: [{ from: 'ref', to: 'b', label: 'points to' }, { from: 'b', to: 'lap', label: 'FROM', s: 'pulse' }, { from: 'b', to: 'ci', label: 'FROM' }],
            meters: [{ label: 'Dockerfile diff', value: 'none', tone: 'bad' }, { label: 'reviewed', value: 'no', tone: 'bad' }] }
        ] },
        { label: 'FROM node:22@sha256:…', type: 'flow', steps: [
          { h: 330,
            nodes: [pin('digest', 'hot'), A('ok'), lap('built on A')],
            edges: [{ from: 'ref', to: 'a', label: 'is exactly' }, { from: 'a', to: 'lap', label: 'FROM', s: 'pulse' }],
            meters: [{ label: 'laptop', value: 'A' }, { label: 'CI', value: '—' }] },
          { nodes: [pin('unchanged'), A('ok'), B('dim'), lap('built on A')],
            edges: [{ from: 'ref', to: 'a', label: 'is exactly' }],
            meters: [{ label: 'laptop', value: 'A' }, { label: 'CI', value: '—' }] },
          { nodes: [pin('unchanged'), A('ok'), B('dim'), lap('built on A', 'ok'), ci('built on A', 'ok')],
            edges: [{ from: 'ref', to: 'a', label: 'is exactly' }, { from: 'a', to: 'lap', label: 'FROM' }, { from: 'a', to: 'ci', label: 'FROM', s: 'pulse' }],
            meters: [{ label: 'laptop', value: 'A', tone: 'good' }, { label: 'CI', value: 'A', tone: 'good' }] },
          { nodes: [pin('bumped in a PR', 'hot'), A('dim'), B('ok'), lap('built on B', 'ok'), ci('built on B', 'ok')],
            edges: [{ from: 'ref', to: 'b', label: 'is exactly', s: 'pulse' }, { from: 'b', to: 'lap', label: 'FROM' }, { from: 'b', to: 'ci', label: 'FROM' }],
            meters: [{ label: 'Dockerfile diff', value: '1 line', tone: 'good' }, { label: 'reviewed', value: 'yes', tone: 'good' }] }
        ] }
      ],
      captions: [
        'Monday: the tag <code>node:22</code> and the pinned digest both lead to image A, and your laptop builds on it.',
        'Overnight the publisher pushes a patched build: the tag moves to image B, but a digest is a fingerprint of A\'s content, so it can only ever mean A.',
        'A fresh CI runner builds: on the left it pulls B while your laptop reuses its cached A, so CI ships an image nobody tested locally; on the right both use A.',
        'Updating: on the left B arrives whenever someone happens to pull, with no change in your repo; on the right you change the digest in a reviewed commit and every build moves to B together.'
      ]
    },

    code: [
      { label: 'Before', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
# "22" is a label the publisher moves with every patch release
FROM node:22
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["node", "src/app.js"]` },
      { label: 'After', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
# the tag is kept for humans; the digest decides which image is used (sample digest)
FROM node:22-bookworm-slim@sha256:1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["node", "src/app.js"]` },
      { label: 'Find the digest', lang: 'sh', src: `$ docker buildx imagetools inspect node:22-bookworm-slim
Name:      docker.io/library/node:22-bookworm-slim
MediaType: application/vnd.oci.image.index.v1+json
Digest:    sha256:1a2b3c4d...                # pin this one: covers every platform

Manifests:
  Name:      docker.io/library/node:22-bookworm-slim@sha256:7c8d...
  Platform:  linux/amd64
  ...

$ docker images --digests node                # what you already have locally
REPOSITORY   TAG                 DIGEST              IMAGE ID
node         22-bookworm-slim    sha256:1a2b3c4d...  1a2b3c4d5e6f` }
    ],

    tips: [
      '<code>:latest</code> is just the default tag name, used when you write no tag at all. <b>Why</b> it is not "the newest version": it points wherever the publisher last pushed it, and on your machine it is whatever you pulled last time.',
      '<code>docker run</code> and builds reuse the copy you already have unless you pull (the default <code>--pull</code> for run is <code>missing</code>). <b>Why</b> two machines with the same tag can hold different images for months, which is exactly how "works on my machine" happens.',
      'Pin with both: <code>FROM node:22-bookworm-slim@sha256:…</code>. <b>Why</b> the digest decides what is used, and the tag in front tells a reader which version it is, so a reviewer can see what a bump means.',
      'Pin the digest from the top <code>Digest:</code> line of <code>docker buildx imagetools inspect</code>. <b>Why</b> that is the multi-platform index, so the same line works on an amd64 CI runner and an arm64 Mac; a per-platform digest from the list below it would lock everyone to one architecture.',
      'Let a bot bump digests (Dependabot or Renovate) and review the PR. <b>Why</b> a pinned digest never gets security fixes by itself; a bot keeps you current while every change still shows up in your history.',
      'Prefer a specific tag like <code>22-bookworm-slim</code> over <code>22</code> or <code>latest</code>, even before pinning. <b>Why</b> a broad tag can jump to a new Debian release or variant, which changes system libraries under your app.',
      'Tag your own images with something unique, like a version or commit SHA, not only <code>:latest</code>. <b>Why</b> to roll back you need a name that still points at last week\'s image; <code>:latest</code> was overwritten by the bad release.'
    ],

    commands: [
      { cmd: 'docker buildx imagetools inspect node:22-bookworm-slim', why: 'Asks the registry what the tag points at right now, without pulling. The top <code>Digest:</code> line is the value to pin.' },
      { cmd: 'docker images --digests', why: 'Adds a DIGEST column to your local images, so you can compare what your laptop has with what the registry now serves.' },
      { cmd: 'docker pull node@sha256:1a2b3c4d…', why: 'Pulls by digest. You get exactly that image every time, even after the tag has moved on.' },
      { cmd: 'docker build --pull -t app:1 .', why: 'Checks the registry for newer versions of the base images first. Use it in CI with tags, so a stale cached base is not reused by accident.' }
    ],

    gotcha: 'Pinning a digest and then forgetting it. The pin is a snapshot: the publisher keeps fixing security holes in newer builds, and yours never gets them. Teams discover this a year later when a scanner lights up. A pin is only safe together with something that proposes updates (Dependabot, Renovate, Docker Scout) and a habit of merging them.',

    quiz: [
      { q: 'Your Dockerfile says <code>FROM node:22</code>. It built fine on Monday; on Tuesday CI produces an image with a different Node patch release, and nobody changed the repo. Why?',
        options: ['The build cache was corrupted', 'BuildKit picks a random image for each tag', 'The publisher pointed the <code>node:22</code> tag at a newer image', 'CI ignores the tag and uses <code>:latest</code>'],
        answer: 2, why: 'Tags are mutable labels. A publisher moves <code>22</code> to each new patch build, so the same line resolves to different images on different days.' },
      { q: 'You build <code>FROM node:22@sha256:1a2b…</code> after the <code>node:22</code> tag has moved to a new image. Which image is used?',
        options: ['Exactly the image with digest <code>1a2b…</code>', 'The new image the tag points to now', 'The build fails because tag and digest disagree', 'Whichever one is in the local cache'],
        answer: 0, why: 'A digest is a fingerprint of the image content, so it can only match one image. The tag in front is just a readable label.' },
      { q: 'What does <code>:latest</code> really mean?',
        options: ['The newest version, updated automatically on your machine', 'The default tag name, pointing wherever the publisher last pushed it', 'The long-term-support version', 'The most recent image you built locally'],
        answer: 1, why: 'No tag means <code>:latest</code>. Nothing checks that it is the newest release, and your local copy only changes when you pull again.' }
    ]
  });
})();
