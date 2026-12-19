(function () {
  // sample sizes; layer states change per step
  const L = (k, ins, size, s, note) => ({ k, ins, size, s, note });
  const bad = (a, b, c, d, note) => [
    L(1, 'FROM node:22-slim', '~220 MB', a, note), L(2, 'WORKDIR /app', '0 B', b, note),
    L(3, 'COPY . .', '~4 MB', c, note), L(4, 'RUN npm ci', '~180 MB', d, note)
  ];
  const good = (a, b, c, d, e, note) => [
    L(1, 'FROM node:22-slim', '~220 MB', a, note), L(2, 'WORKDIR /app', '0 B', b, note),
    L(3, 'COPY package*.json ./', '~1 kB', c, note), L(4, 'RUN npm ci', '~180 MB', d, note),
    L(5, 'COPY . .', '~4 MB', e, note)
  ];
  const rw = { k: 9, ins: 'container writable layer', size: '0 B', s: 'rw' };

  DKG.lesson({
    id: 'img-layer-cache-order',

    lead: 'Copy <code>package.json</code> and the lockfile, install, and only then <code>COPY . .</code>. A code edit then rebuilds one small layer instead of reinstalling every dependency.',
    why: 'Docker reuses a layer only if it and every layer below it are unchanged. Put <code>COPY . .</code> before <code>npm ci</code> and every one-line code edit reruns the whole install: slow local builds, slow CI and more data pulled on every deploy.',

    visual: {
      interval: 2200,
      lanes: [
        { label: 'COPY . . first', type: 'layers', steps: [
          { title: 'app:1', layers: bad('done', 'done', 'done', 'done'),
            meters: [{ label: 'rebuild ~', value: '60 s' }, { label: 'npm ci runs', value: 1 }] },
          { changed: 'src/app.js', layers: bad('cached', 'cached', 'busted', 'busted'),
            meters: [{ label: 'rebuild ~', value: '45 s', tone: 'bad' }, { label: 'npm ci runs', value: 2, tone: 'bad' }] },
          { changed: 'package.json', layers: bad('cached', 'cached', 'busted', 'busted'),
            meters: [{ label: 'rebuild ~', value: '45 s', tone: 'warn' }, { label: 'npm ci runs', value: 3, tone: 'bad' }] },
          { changed: '', layers: bad('', '', '', '', 'read-only').concat(rw),
            meters: [{ label: 'rebuild ~', value: '45 s', tone: 'warn' }, { label: 'npm ci runs', value: 3, tone: 'bad' }] }
        ] },
        { label: 'deps first', type: 'layers', steps: [
          { title: 'app:1', layers: good('done', 'done', 'done', 'done', 'done'),
            meters: [{ label: 'rebuild ~', value: '60 s' }, { label: 'npm ci runs', value: 1 }] },
          { changed: 'src/app.js', layers: good('cached', 'cached', 'cached', 'cached', 'busted'),
            meters: [{ label: 'rebuild ~', value: '2 s', tone: 'good' }, { label: 'npm ci runs', value: 1, tone: 'good' }] },
          { changed: 'package.json', layers: good('cached', 'cached', 'busted', 'busted', 'busted'),
            meters: [{ label: 'rebuild ~', value: '45 s', tone: 'warn' }, { label: 'npm ci runs', value: 2, tone: 'good' }] },
          { changed: '', layers: good('', '', '', '', '', 'read-only').concat(rw),
            meters: [{ label: 'rebuild ~', value: '45 s', tone: 'warn' }, { label: 'npm ci runs', value: 2, tone: 'good' }] }
        ] }
      ],
      captions: [
        'First build: both images build every layer, and take about the same time (sample timings).',
        'Edit <code>src/app.js</code>: <code>COPY . .</code> changes, so the bad order rebuilds every layer after it while deps-first keeps <code>npm ci</code> cached.',
        'Edit <code>package.json</code>: both images reinstall, which is correct because the dependencies really did change.',
        '<code>docker run</code> adds a thin writable layer on top, while the image layers below stay read-only and shared.'
      ]
    },

    code: [
      { label: 'Before', lang: 'dockerfile', src: `FROM node:22-slim
WORKDIR /app
# any file change here busts the cache for npm ci below
COPY . .
RUN npm ci
CMD ["node", "src/app.js"]` },
      { label: 'After', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
# 1. only the files that decide what gets installed
COPY package.json package-lock.json ./
RUN npm ci
# 2. the code, which changes all the time, goes last
COPY . .
USER node
CMD ["node", "src/app.js"]` }
    ],

    tips: [
      'The cache rule: once one instruction misses the cache, <b>every instruction after it</b> rebuilds too. <b>Why</b> a cheap, often-changing step near the top drags every slow step below it along.',
      'Order from least to most often changed: base image, system packages, dependency files + install, then your source. <b>Why</b> the steps you touch daily end up last, so only they rebuild.',
      '<code>COPY</code> and <code>ADD</code> compare a checksum of the copied files (contents plus metadata such as permissions); the modification time is left out. <b>Why</b> saving a file without changing it, or a fresh <code>git clone</code>, still hits the cache. A real edit does not.',
      'A plain <code>RUN</code> is matched by its command text only. <b>Why</b> <code>RUN apt-get update</code> stays cached and never fetches new package lists. Join it with <code>apt-get install</code> in one <code>RUN</code> so a changed package list refetches them, or build with <code>--no-cache</code>.',
      'Same pattern in every stack: <code>requirements.txt</code> then <code>pip install</code>, <code>go.mod</code> + <code>go.sum</code> then <code>go mod download</code>, <code>*.csproj</code> then <code>dotnet restore</code>. <b>Why</b> the dependency list changes far less often than the code.',
      'Add a <code>.dockerignore</code> (own lesson). <b>Why</b> without it <code>COPY . .</code> also copies <code>.git</code> and <code>node_modules</code>, so unrelated changes bust the layer and a host <code>node_modules</code> can overwrite the one built inside.',
      'When the install must rerun, <code>RUN --mount=type=cache,target=/root/.npm npm ci</code> keeps the download cache between builds (own lesson). <b>Why</b> a changed <code>package.json</code> then reinstalls from local cache instead of downloading every package again.'
    ],

    commands: [
      { cmd: 'docker build --progress=plain -t app:1 .', why: 'Prints every step in full. Reused steps say <code>CACHED</code>, so you can see exactly which line broke the cache.' },
      { cmd: 'docker history app:1', why: 'Lists the image layers with the instruction and size of each. Shows which step makes the big layer you want to keep cached.' },
      { cmd: 'docker build --no-cache -t app:1 .', why: 'Reruns every step. Use it when a <code>RUN</code> step fetches something that changed upstream, because its cache only checks the command text.' }
    ],

    gotcha: 'Copying only <code>package.json</code> before <code>RUN npm ci</code>. <code>npm ci</code> needs <code>package-lock.json</code> too and fails without it. Copy both (or <code>package*.json</code>). Do not "fix" it by switching to <code>npm install</code>: it can resolve different versions on each build.',

    quiz: [
      { q: 'With the deps-first Dockerfile, you edit <code>README.md</code> and rebuild. What reruns?',
        options: ['Every layer, from <code>FROM</code> up', '<code>RUN npm ci</code> and everything after it', 'Only the final <code>COPY . .</code> layer (and anything after it)', 'Nothing: README files are always ignored'],
        answer: 2, why: 'The README only goes in with <code>COPY . .</code>. The dependency files did not change, so <code>npm ci</code> stays cached. Add it to <code>.dockerignore</code> and even that layer stays cached.' },
      { q: 'Why does <code>COPY . .</code> before <code>RUN npm ci</code> reinstall on every code edit?',
        options: ['A changed layer invalidates every layer after it, and <code>npm ci</code> comes after', '<code>npm ci</code> never uses the build cache', '<code>COPY</code> compares file modification times', 'BuildKit turns off caching for <code>RUN</code> steps'],
        answer: 0, why: 'The edit changes the checksum of <code>COPY . .</code>. That is a cache miss, and every instruction after a miss rebuilds, including the slow install.' },
      { q: 'What is the general rule for ordering Dockerfile instructions?',
        options: ['Alphabetical, so diffs are easy to read', 'Most often changed first', 'Largest layers last', 'Least often changed first, most often changed last'],
        answer: 3, why: 'Stable steps sit at the bottom of the stack and stay cached. Only the steps after the first change rebuild, so put the busy ones last.' }
    ]
  });
})();
