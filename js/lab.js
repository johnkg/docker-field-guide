/* Visual Lab: one demo per primitive (placeholder data, real engine). Shown at #/lab and as the preview on planned lessons. */
DKG.labDemos = [
  {
    type: 'lifecycle', name: 'Lifecycle', blurb: 'The container state machine. Chips slide between states as each command lights its arrow.',
    spec: { steps: [
      { cmd: 'docker create --name api node:22', hot: 'create', containers: [{ k: 'a', name: 'api', at: 'created' }], caption: '<code>create</code> makes the container but starts nothing.' },
      { cmd: 'docker start api', hot: 'start', containers: [{ k: 'a', name: 'api', at: 'running' }], caption: '<code>start</code> runs its main process.' },
      { cmd: 'docker run -d --name cache redis', hot: 'run', containers: [{ k: 'a', name: 'api', at: 'running' }, { k: 'c', name: 'cache', at: 'running' }], caption: '<code>run</code> = create + start.' },
      { cmd: 'docker kill api', hot: 'kill', containers: [{ k: 'a', name: 'api', at: 'exited', note: 'exit 137' }, { k: 'c', name: 'cache', at: 'running' }], caption: '<code>kill</code> sends SIGKILL: exit code 137 (128 + 9).' },
      { cmd: 'docker rm api', hot: 'rm', containers: [{ k: 'a', name: 'api', at: 'removed', note: 'gone' }, { k: 'c', name: 'cache', at: 'running' }], caption: '<code>rm</code> deletes a stopped container.' }
    ] }
  },
  {
    type: 'layers', name: 'Layers', blurb: 'An image as a stack of cached layers. Shows cache hits, misses and the writable container layer.',
    spec: {
      lanes: [
        { label: 'COPY . . first', type: 'layers', steps: [
          { title: 'app:1', layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' }, { k: 2, ins: 'WORKDIR /app', size: '0 B', s: 'done' }, { k: 3, ins: 'COPY . .', size: '4 MB', s: 'done' }, { k: 4, ins: 'RUN npm ci', size: '180 MB', s: 'done' }] },
          { changed: 'src/app.js', layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'cached' }, { k: 2, ins: 'WORKDIR /app', size: '0 B', s: 'cached' }, { k: 3, ins: 'COPY . .', size: '4 MB', s: 'busted' }, { k: 4, ins: 'RUN npm ci', size: '180 MB', s: 'busted' }], meters: [{ label: 'rebuild', value: '48 s', tone: 'bad' }] },
          { layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'cached' }, { k: 2, ins: 'WORKDIR /app', size: '0 B', s: 'cached' }, { k: 3, ins: 'COPY . .', size: '4 MB', s: 'done' }, { k: 4, ins: 'RUN npm ci', size: '180 MB', s: 'done' }] }
        ] },
        { label: 'deps first', type: 'layers', steps: [
          { title: 'app:1', layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' }, { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' }, { k: 3, ins: 'RUN npm ci', size: '180 MB', s: 'done' }, { k: 4, ins: 'COPY . .', size: '4 MB', s: 'done' }] },
          { changed: 'src/app.js', layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'cached' }, { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'cached' }, { k: 3, ins: 'RUN npm ci', size: '180 MB', s: 'cached' }, { k: 4, ins: 'COPY . .', size: '4 MB', s: 'busted' }], meters: [{ label: 'rebuild', value: '2 s', tone: 'good' }] },
          { layers: [{ k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'cached' }, { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'cached' }, { k: 3, ins: 'RUN npm ci', size: '180 MB', s: 'cached' }, { k: 4, ins: 'COPY . .', size: '4 MB', s: 'done' }, { k: 5, ins: 'container writable layer', size: '0 B', s: 'rw' }] }
        ] }
      ],
      captions: ['Both images build every layer the first time.', 'Edit one source file. A changed layer busts the cache for <b>every layer above it</b>.', 'Deps-first only rebuilds the last 4 MB layer. A running container adds a thin writable layer on top.']
    }
  },
  {
    type: 'mounts', name: 'Mounts', blurb: 'Where a container\'s files live: writable layer, volume, bind mount, tmpfs. Remove the container and see what survives.',
    spec: { steps: [
      { container: { name: 'db', s: 'running' }, rw: ['/tmp/scratch'], mounts: [{ k: 'v', type: 'volume', target: '/var/lib/data', source: 'dbdata', files: ['base/', 'wal/'] }, { k: 't', type: 'tmpfs', target: '/run/cache', source: 'RAM', files: ['sess.tmp'] }], caption: 'One container, three places to write.' },
      { rw: ['/tmp/scratch', { name: '/app/upload.png', s: 'new' }], mounts: [{ k: 'v', type: 'volume', target: '/var/lib/data', source: 'dbdata', files: ['base/', 'wal/', { name: 'orders', s: 'new' }], s: 'hot' }, { k: 't', type: 'tmpfs', target: '/run/cache', source: 'RAM', files: ['sess.tmp'] }], caption: 'A write under <code>/var/lib/data</code> lands in the volume; any other path lands in the writable layer.' },
      { container: { name: 'db', s: 'stopped' }, mounts: [{ k: 'v', type: 'volume', target: '/var/lib/data', source: 'dbdata', files: ['base/', 'wal/', 'orders'] }, { k: 't', type: 'tmpfs', target: '/run/cache', source: 'RAM', files: [], s: 'gone' }], caption: 'Stop: tmpfs is wiped (it only ever lived in memory). The writable layer is still there.' },
      { container: { name: 'db', s: 'removed' }, note: 'docker rm db', caption: '<code>docker rm</code>: the writable layer is gone for good. The volume keeps every file.' }
    ] }
  },
  {
    type: 'flow', name: 'Flow', blurb: 'Boxes and arrows: host vs containers, port publishing, networks and DNS, compose graphs.',
    spec: { steps: [
      { h: 300, nodes: [{ k: 'b', x: 90, y: 150, label: 'browser', shape: 'pill' }, { k: 'h', x: 300, y: 150, label: 'host :8080', w: 130 }, { k: 'c', x: 510, y: 150, label: 'web :80', w: 120 }], edges: [{ from: 'b', to: 'h', label: 'GET /' }], caption: 'The browser only knows the host.' },
      { nodes: [{ k: 'b', x: 90, y: 150, label: 'browser', shape: 'pill' }, { k: 'h', x: 300, y: 150, label: 'host :8080', w: 130, s: 'hot' }, { k: 'c', x: 510, y: 150, label: 'web :80', w: 120 }], edges: [{ from: 'b', to: 'h', label: 'GET /', s: 'pulse' }, { from: 'h', to: 'c', label: '-p 8080:80', s: 'flow' }], caption: '<code>-p 8080:80</code> forwards host port 8080 into the container\'s port 80.' },
      { nodes: [{ k: 'b', x: 90, y: 150, label: 'browser', shape: 'pill' }, { k: 'h', x: 300, y: 150, label: 'host :8080', w: 130 }, { k: 'c', x: 510, y: 150, label: 'web :80', w: 120, s: 'ok', val: '200 OK' }], edges: [{ from: 'b', to: 'h', back: true }, { from: 'h', to: 'c', s: 'pulse', back: true }], caption: 'The response comes back the same way.' }
    ] }
  },
  {
    type: 'timeline', name: 'Timeline', blurb: 'Bars on a time axis: builds with and without cache, startup order, health-gated dependencies.',
    spec: {
      lanes: [
        { label: 'depends_on only', type: 'timeline', steps: [
          { total: 10, unit: 's', cursor: 0, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait', note: 'booting' }] },
          { cursor: 1, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait', note: 'booting' }, { k: 'app', label: 'app', start: 1, end: 2, kind: 'bad', note: 'ECONNREFUSED' }] },
          { cursor: 10, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait' }, { k: 'db2', label: 'db ready', start: 6, end: 10, kind: 'run' }, { k: 'app', label: 'app', start: 1, end: 2, kind: 'bad', note: 'crash, restart' }, { k: 'app2', label: 'app retry', start: 7, end: 10, kind: 'run' }] }
        ] },
        { label: 'condition: service_healthy', type: 'timeline', steps: [
          { total: 10, unit: 's', cursor: 0, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait', note: 'booting' }] },
          { cursor: 1, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait', note: 'booting' }, { k: 'app', label: 'app', start: 1, end: 6, kind: 'idle', note: 'waiting' }] },
          { cursor: 10, bars: [{ k: 'db', label: 'db', start: 0, end: 6, kind: 'wait' }, { k: 'db2', label: 'db ready', start: 6, end: 10, kind: 'run' }, { k: 'app', label: 'app', start: 6, end: 10, kind: 'run', note: 'connects' }] }
        ] }
      ],
      captions: ['Both stacks start the database first.', 'Plain depends_on starts the app as soon as the db <i>container</i> starts, not when it is ready.', 'Health-gated: the app waits for the healthcheck to pass, then connects first time.']
    }
  },
  {
    type: 'terminal', name: 'Terminal', blurb: 'Typed CLI playback with an optional file panel for generated files.',
    spec: { steps: [
      { title: 'my-app', files: ['src/', 'package.json'], add: [{ t: 'cmd', text: 'docker init' }, { t: 'dim', text: '? What application platform does your project use? Node' }] },
      { files: ['src/', 'package.json', '+ Dockerfile', '+ compose.yaml', '+ .dockerignore', '+ README.Docker.md'], add: [{ t: 'ok', text: '✔ Created → .dockerignore' }, { t: 'ok', text: '✔ Created → Dockerfile' }, { t: 'ok', text: '✔ Created → compose.yaml' }, { t: 'ok', text: '✔ Created → README.Docker.md' }] },
      { add: [{ t: 'cmd', text: 'docker compose up --build' }, { t: 'out', text: '[+] Building 18.2s (12/12) FINISHED' }, { t: 'ok', text: 'server-1  | listening on :3000' }] }
    ] }
  }
];

DKG.labCode = [
  { label: 'Before', lang: 'dockerfile', src: `FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm ci
CMD npm start` },
  { label: 'After', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
USER node
CMD ["node", "server.js"]` }
];
