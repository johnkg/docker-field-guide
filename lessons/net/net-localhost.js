DKG.lesson({
  id: 'net-localhost',

  lead: 'Inside a container, <code>localhost</code> means <b>that container</b>, not your machine and not the other containers. To reach another container, use its <b>service or container name</b> on a shared network. To reach something on your machine, use <code>host.docker.internal</code>.',
  why: 'An app that ran fine on your laptop with <code>localhost:5432</code> fails with <code>ECONNREFUSED</code> the moment you put it in a container. Nothing listens on port 5432 inside the app\'s own container, so every connection is refused. Teams lose hours blaming Postgres, the firewall or Docker itself, when the fix is one word in a connection string.',

  visual: {
    interval: 2100,
    lanes: [
      { label: 'Trap: localhost', type: 'flow', steps: [
        { h: 380,
          nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'localhost:5432' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432' },
            { k: 'lo', x: 140, y: 300, w: 220, h: 70, label: 'api loopback', shape: 'pill', s: 'dim' }
          ],
          edges: [] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'localhost:5432', s: 'hot' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432' },
            { k: 'lo', x: 140, y: 300, w: 220, h: 70, label: 'api loopback', val: '127.0.0.1', shape: 'pill', s: 'hot' }
          ],
          edges: [{ from: 'api', to: 'lo', label: 'localhost', s: 'pulse' }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'ECONNREFUSED', s: 'bad' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: 'never asked', s: 'dim' },
            { k: 'lo', x: 140, y: 300, w: 220, h: 70, label: 'api loopback', val: 'no :5432', shape: 'pill', s: 'bad' }
          ],
          edges: [{ from: 'api', to: 'lo', label: ':5432', s: 'bad' }],
          meters: [{ label: 'connection', value: 'refused', tone: 'bad' }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'localhost:8000', s: 'bad' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432', s: 'dim' },
            { k: 'lo', x: 140, y: 300, w: 220, h: 70, label: 'api loopback', val: 'no :8000', shape: 'pill', s: 'bad' },
            { k: 'host', x: 460, y: 300, w: 220, h: 70, label: 'your machine', val: ':8000', s: 'dim' }
          ],
          edges: [{ from: 'api', to: 'lo', label: ':8000', s: 'bad' }],
          meters: [{ label: 'connection', value: 'refused', tone: 'bad' }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', s: 'dim' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: 'no -p', s: 'dim' },
            { k: 'lo', x: 140, y: 300, w: 220, h: 70, label: 'api loopback', shape: 'pill', s: 'dim' },
            { k: 'host', x: 460, y: 300, w: 220, h: 70, label: 'your machine', val: 'refused', s: 'bad' }
          ],
          edges: [{ from: 'host', to: 'db', label: 'localhost:5432', s: 'bad' }],
          meters: [{ label: 'from host', value: 'refused', tone: 'bad' }] }
      ] },
      { label: 'Fix: real names', type: 'flow', steps: [
        { h: 380,
          nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'db:5432' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432' },
            { k: 'dns', x: 140, y: 300, w: 220, h: 70, label: 'Docker DNS', shape: 'pill', s: 'dim' }
          ],
          edges: [] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'db:5432', s: 'hot' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432' },
            { k: 'dns', x: 140, y: 300, w: 220, h: 70, label: 'Docker DNS', val: 'db = 172.18.0.3', shape: 'pill', s: 'hot' }
          ],
          edges: [{ from: 'api', to: 'dns', label: 'db?', s: 'pulse', back: true }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'connected', s: 'ok' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432', s: 'ok' },
            { k: 'dns', x: 140, y: 300, w: 220, h: 70, label: 'Docker DNS', val: 'db = 172.18.0.3', shape: 'pill', s: 'dim' }
          ],
          edges: [{ from: 'api', to: 'db', label: ':5432', s: 'flow' }],
          meters: [{ label: 'connection', value: 'open', tone: 'good' }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', val: 'connected', s: 'ok' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: ':5432', s: 'dim' },
            { k: 'dns', x: 140, y: 300, w: 220, h: 70, label: 'Docker DNS', shape: 'pill', s: 'dim' },
            { k: 'host', x: 460, y: 300, w: 220, h: 70, label: 'your machine', val: ':8000', s: 'ok' }
          ],
          edges: [{ from: 'api', to: 'host', label: 'host.docker.internal', s: 'flow' }],
          meters: [{ label: 'connection', value: 'open', tone: 'good' }] },
        { nodes: [
            { k: 'api', x: 140, y: 80, w: 220, h: 80, label: 'api', s: 'dim' },
            { k: 'db', x: 460, y: 80, w: 220, h: 80, label: 'db', val: '-p 5432:5432', s: 'ok' },
            { k: 'dns', x: 140, y: 300, w: 220, h: 70, label: 'Docker DNS', shape: 'pill', s: 'dim' },
            { k: 'host', x: 460, y: 300, w: 220, h: 70, label: 'your machine', val: 'connected', s: 'ok' }
          ],
          edges: [{ from: 'host', to: 'db', label: 'localhost:5432', s: 'pulse' }],
          meters: [{ label: 'from host', value: 'open', tone: 'good' }] }
      ] }
    ],
    captions: [
      'Same two containers on the same network. The only difference is the address in <code>api</code>\'s config.',
      '<code>localhost</code> is <code>127.0.0.1</code>, the loopback of the <code>api</code> container itself; <code>db</code> is looked up in Docker\'s built-in DNS, which answers with the db container\'s IP.',
      'Nothing listens on port 5432 inside <code>api</code>, so the left side is refused; the right side reaches Postgres.',
      'Same trap for a server on your machine: use <code>host.docker.internal</code>, which Docker Desktop provides and Linux Engine needs <code>--add-host=host.docker.internal:host-gateway</code> for.',
      'Reverse direction: your machine reaches a container only through a published port, so <code>localhost:5432</code> works from the host only with <code>-p 5432:5432</code>.'
    ]
  },

  code: [
    { label: 'Before', lang: 'yaml', src: `# compose.yaml
services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      # localhost = the api container itself: ECONNREFUSED
      DATABASE_URL: postgres://app:example@localhost:5432/app
  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: example
      POSTGRES_DB: app` },
    { label: 'After', lang: 'yaml', src: `# compose.yaml
services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      # service name + container port; Compose's DNS resolves "db"
      DATABASE_URL: postgres://app:example@db:5432/app
      # something running on your machine, not in a container
      PAYMENTS_URL: http://host.docker.internal:8000
    extra_hosts:
      # built in on Docker Desktop; needed on Linux Engine
      - "host.docker.internal:host-gateway"
  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: example
      POSTGRES_DB: app` },
    { label: 'docker run', lang: 'sh', src: `
docker network create appnet                      # user-defined network: names resolve

docker run -d --name db --network appnet \\
  -e POSTGRES_PASSWORD=example postgres:18

docker run -d --name api --network appnet -p 3000:3000 \\
  -e DATABASE_URL=postgres://postgres:example@db:5432/postgres \\
  --add-host=host.docker.internal:host-gateway \\
  my-api

docker exec api getent hosts db                   # e.g. 172.18.0.3  db  (your IP will differ)` }
  ],

  tips: [
    'Container to container, use the <b>service name and the container port</b>: <code>db:5432</code>, even if you published <code>"5433:5432"</code>. <b>Why</b> the host port only exists on your machine; inside the network, Postgres still listens on 5432.',
    '<code>docker compose up</code> puts every service on one network (<code>&lt;project&gt;_default</code>), so service names resolve with no extra setup. <b>Why</b> you get working DNS for free; you only need <code>networks:</code> to split things apart.',
    'With plain <code>docker run</code>, create a network first and pass <code>--network</code> to both containers. <b>Why</b> the default <code>bridge</code> network has no name lookup, so <code>db</code> does not resolve there (see the lesson on user-defined bridges).',
    'Never hard-code a container IP like <code>172.18.0.3</code>. <b>Why</b> IPs change when containers are recreated; the name always points at the current one.',
    'A server <i>inside</i> a container must listen on <code>0.0.0.0</code>, not <code>127.0.0.1</code>. <b>Why</b> a server bound to its own loopback only accepts calls from inside that same container, so <code>-p</code> and other containers get refused.',
    'On Docker Engine on Linux, a host service reached through <code>host.docker.internal</code> must listen on more than <code>127.0.0.1</code> (e.g. <code>0.0.0.0</code>). <b>Why</b> <code>host-gateway</code> points at the default bridge IP, so a server bound to loopback only refuses the connection. Docker Desktop forwards the name through its own proxy, so the same server may work there and still fail on a Linux server.'
  ],

  commands: [
    { cmd: 'docker network create appnet', why: 'Makes a user-defined network with Docker\'s built-in DNS, so containers on it find each other by name.' },
    { cmd: 'docker run -d --name db --network appnet -e POSTGRES_PASSWORD=example postgres:18', why: 'Joins the container to that network; its <code>--name</code> becomes the hostname others use.' },
    { cmd: 'docker exec api getent hosts db', why: 'Asks the api container what <code>db</code> resolves to. No output means the name does not resolve: wrong network, typo, or default bridge. Needs <code>getent</code> in the image (Debian and Alpine have it; distroless images don\'t).' },
    { cmd: 'docker compose exec api getent hosts db', why: 'Same check in a Compose project, using the service name instead of the container name.' },
    { cmd: 'docker network inspect appnet -f "{{range .Containers}}{{.Name}} {{end}}"', why: 'Lists which containers are on the network. If <code>api</code> and <code>db</code> are not both listed, they cannot see each other.' },
    { cmd: 'docker run --rm --add-host=host.docker.internal:host-gateway curlimages/curl -s host.docker.internal:8000', why: 'Quick test that a container can reach a server on your machine. On Docker Desktop the <code>--add-host</code> is not needed.' }
  ],

  gotcha: 'The app ran fine on your laptop with <code>localhost:5432</code>, so the same <code>.env</code> gets copied into <code>compose.yaml</code>. Postgres is healthy, the logs say <code>ECONNREFUSED 127.0.0.1:5432</code> (or <code>::1:5432</code>), and people start opening firewall ports. The <code>127.0.0.1</code> in that error is the clue: the app called itself. Change the host to the service name.',

  quiz: [
    { q: 'Inside the <code>api</code> container, <code>DATABASE_URL</code> points at <code>localhost:5432</code>. Postgres runs in a separate <code>db</code> container. What does <code>localhost</code> reach?',
      options: ['The <code>api</code> container itself', 'The <code>db</code> container', 'Your laptop', 'Docker\'s DNS server'],
      answer: 0, why: 'Every container has its own network stack with its own loopback. <code>localhost</code> inside <code>api</code> is <code>api</code>, where nothing listens on 5432, so the connection is refused.' },
    { q: 'In <code>compose.yaml</code>, <code>db</code> publishes <code>"5433:5432"</code>. What should <code>api</code> (another service in the same file) connect to?',
      options: ['<code>localhost:5433</code>', '<code>db:5433</code>', '<code>db:5432</code>', '<code>host.docker.internal:5432</code>'],
      answer: 2, why: 'Service-to-service traffic uses the service name and the <b>container</b> port. 5433 only exists on the host, for tools running on your machine.' },
    { q: 'On Docker Engine on Linux (no Docker Desktop), a container must call a dev server running on the host at port 8000. What works?',
      options: ['<code>localhost:8000</code>', '<code>host.docker.internal:8000</code>, started with <code>--add-host=host.docker.internal:host-gateway</code>', '<code>127.0.0.11:8000</code>', 'Add <code>-p 8000:8000</code> to the container'],
      answer: 1, why: '<code>host-gateway</code> resolves to the host\'s internal IP and the name is added to the container\'s hosts file. Docker Desktop does this for you. <code>127.0.0.11</code> is Docker\'s DNS server, and <code>-p</code> works in the other direction (host into container).' }
  ]
});
