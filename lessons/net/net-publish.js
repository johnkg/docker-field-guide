DKG.lesson({
  id: 'net-publish',

  lead: '<code>EXPOSE 80</code> in a Dockerfile only <b>documents</b> which port the app listens on. Only <code>-p</code> (or <code>-P</code>) at <code>docker run</code> <b>publishes</b> a port, so your machine actually forwards traffic into the container. The order is always <code>HOST:CONTAINER</code>.',
  why: 'The Dockerfile says <code>EXPOSE 80</code>, the container is running, and the browser still says "connection refused". Without <code>-p</code>, no port on your machine leads into the container. The opposite mistake is just as common: a plain <code>-p 5432:5432</code> listens on every network interface, so a database meant for your laptop is open to the whole network.',

  visual: {
    interval: 2100,
    lanes: [
      { label: 'EXPOSE 80 only', type: 'flow', steps: [
        { h: 380,
          nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: 'nothing on :8080', shape: 'pill' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: 'EXPOSE 80 · :80' }
          ],
          edges: [] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080', s: 'hot' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: 'nothing on :8080', shape: 'pill' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: 'EXPOSE 80 · :80' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':8080', s: 'pulse' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'refused', s: 'bad' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: 'nothing on :8080', shape: 'pill', s: 'bad' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: 'never asked', s: 'dim' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':8080', s: 'bad' }],
          meters: [{ label: 'from browser', value: 'refused', tone: 'bad' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:32768', s: 'ok' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: '-P → :32768', shape: 'pill', s: 'ok' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: ':80 serving', s: 'ok' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':32768', s: 'flow' }, { from: 'host', to: 'web', label: ':80', s: 'flow' }],
          meters: [{ label: 'host port', value: 'random', tone: 'warn' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:32768', s: 'dim' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: '0.0.0.0:32768', shape: 'pill', s: 'hot' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: ':80 serving', s: 'ok' },
            { k: 'lan', x: 140, y: 300, w: 220, h: 80, label: 'other device', val: 'your-ip:32768', s: 'bad' }
          ],
          edges: [{ from: 'lan', to: 'host', label: 'LAN', s: 'flow' }, { from: 'host', to: 'web', label: ':80', s: 'flow' }],
          meters: [{ label: 'from network', value: 'open', tone: 'warn' }] }
      ] },
      { label: '-p 8080:80', type: 'flow', steps: [
        { h: 380,
          nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: ':8080 → 80', shape: 'pill' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: 'EXPOSE 80 · :80' }
          ],
          edges: [] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080', s: 'hot' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: ':8080 → 80', shape: 'pill' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: 'EXPOSE 80 · :80' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':8080', s: 'pulse' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: '200 OK', s: 'ok' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: ':8080 → 80', shape: 'pill', s: 'ok' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: ':80 serving', s: 'ok' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':8080', s: 'flow' }, { from: 'host', to: 'web', label: ':80', s: 'flow' }],
          meters: [{ label: 'from browser', value: 'open', tone: 'good' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080', s: 'ok' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: ':8080 → 80', shape: 'pill', s: 'ok' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: ':80 serving', s: 'ok' }
          ],
          edges: [{ from: 'br', to: 'host', label: ':8080', s: 'flow' }, { from: 'host', to: 'web', label: ':80', s: 'flow' }],
          meters: [{ label: 'host port', value: 'always 8080', tone: 'good' }] },
        { nodes: [
            { k: 'br', x: 140, y: 80, w: 220, h: 80, label: 'browser', val: 'localhost:8080', s: 'dim' },
            { k: 'host', x: 460, y: 80, w: 220, h: 80, label: 'your machine', val: '127.0.0.1:8080', shape: 'pill', s: 'hot' },
            { k: 'web', x: 460, y: 300, w: 220, h: 80, label: 'web (nginx)', val: ':80 serving', s: 'ok' },
            { k: 'lan', x: 140, y: 300, w: 220, h: 80, label: 'other device', val: 'refused', s: 'dim' }
          ],
          edges: [{ from: 'lan', to: 'host', label: 'LAN', s: 'bad' }],
          meters: [{ label: 'from network', value: 'blocked', tone: 'good' }] }
      ] }
    ],
    captions: [
      'Same image, which says <code>EXPOSE 80</code>: the left container ran with plain <code>docker run -d nginx</code>, the right one with <code>-p 8080:80</code>.',
      'The browser asks your machine for port 8080; the container is not involved yet.',
      'With only <code>EXPOSE</code> nothing listens on 8080, so the request is refused; with <code>-p</code>, Docker forwards it to port 80 in the container.',
      '<code>-P</code> publishes every <code>EXPOSE</code>d port to a random high host port you look up with <code>docker port</code>, while <code>-p 8080:80</code> picks a port that never changes.',
      'Published ports listen on every interface (<code>0.0.0.0</code>) by default, so other devices reach the left container; <code>-p 127.0.0.1:8080:80</code> keeps the right one on your machine.'
    ]
  },

  code: [
    { label: 'Dockerfile', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
FROM nginx
COPY site/ /usr/share/nginx/html/
# Documentation only: "this image listens on 80".
# It opens nothing; -P reads it, -p does not need it.
EXPOSE 80` },
    { label: 'docker run', lang: 'sh', src: `
docker run -d --name web nginx                     # EXPOSE 80, but no port on your machine
docker run -d --name web -p 8080:80 nginx          # HOST 8080 -> CONTAINER 80, all interfaces
docker run -d --name web -p 127.0.0.1:8080:80 nginx   # only reachable from this machine
docker run -d --name web -P nginx                  # every EXPOSEd port -> random host port

docker port web
# 80/tcp -> 0.0.0.0:32768
# 80/tcp -> [::]:32768          (output illustrative)` },
    { label: 'compose.yaml', lang: 'yaml', src: `
services:
  web:
    image: nginx
    ports:
      - "127.0.0.1:8080:80"   # HOST:CONTAINER, quoted; localhost only
  api:
    build: .
    expose:
      - "3000"                # documentation, like EXPOSE: NOT published
    # web reaches api at api:3000 on the shared network, no ports: needed` }
  ],

  tips: [
    'Read <code>-p 8080:80</code> as <b>host first, container second</b>. <b>Why</b> swapping them (<code>-p 80:8080</code>) forwards to a container port nothing listens on, so the connection fails even though the container is running.',
    'Still write <code>EXPOSE</code> in your Dockerfile. <b>Why</b> it tells the next person which port the app uses, shows up in <code>docker image inspect</code>, and is what <code>-P</code> publishes.',
    'Use <code>-p 127.0.0.1:8080:80</code> for anything only you should reach, like databases and admin tools. <b>Why</b> a plain <code>-p</code> listens on every interface, so anyone on the same Wi-Fi or network can connect.',
    'On a Linux server, do not rely on <code>ufw</code> to block a published port. <b>Why</b> Docker writes its own firewall rules and published traffic is routed before ufw\'s rules apply, so a "denied" port stays open to the internet. See <a href="#/lesson/net-bind-127">Publish to 127.0.0.1 only</a>.',
    'Containers on the same network talk on the container port with no <code>-p</code> at all. <b>Why</b> publishing is only for traffic from outside Docker; leaving internal services unpublished means one less door for attackers.',
    'Quote port mappings in <code>compose.yaml</code>: <code>"8080:80"</code>. <b>Why</b> YAML can misread some unquoted <code>number:number</code> values as a base-60 number, which silently gives you a wrong port.'
  ],

  commands: [
    { cmd: 'docker run -d -p 8080:80 nginx', why: 'Publishes container port 80 on host port 8080, so <code>http://localhost:8080</code> works.' },
    { cmd: 'docker run -d -p 127.0.0.1:8080:80 nginx', why: 'Same, but only on the loopback address, so other machines on the network cannot connect.' },
    { cmd: 'docker run -d -P nginx', why: 'Publishes every <code>EXPOSE</code>d port to a random free host port. Handy for quick tests where you don\'t care which port, without clashes.' },
    { cmd: 'docker port web', why: 'Shows which host address and port each container port is published on, so you know where to point the browser (essential after <code>-P</code>).' },
    { cmd: 'docker ps', why: 'The <code>PORTS</code> column shows <code>0.0.0.0:8080->80/tcp</code> for published ports and just <code>80/tcp</code> for ports that are only exposed.' }
  ],

  gotcha: 'The Dockerfile says <code>EXPOSE 3000</code>, so people run <code>docker run myapp</code>, open <code>localhost:3000</code> and get "connection refused", then spend an hour on the app\'s config. <code>docker ps</code> gives it away: the <code>PORTS</code> column says <code>3000/tcp</code> with no arrow, which means exposed but not published. Add <code>-p 3000:3000</code>. Also check the app inside listens on <code>0.0.0.0</code>, not <code>127.0.0.1</code>, or even a correct <code>-p</code> gets no answer.',

  quiz: [
    { q: 'An image has <code>EXPOSE 80</code>. You run <code>docker run -d myimg</code> and open <code>http://localhost:80</code>. What happens?',
      options: ['The page loads, because EXPOSE published port 80', 'Connection refused: nothing on your machine forwards to the container', 'It loads only in Docker Desktop', 'Docker picks a random port and redirects you'],
      answer: 1, why: '<code>EXPOSE</code> is documentation. Without <code>-p</code> or <code>-P</code>, no host port leads into the container.' },
    { q: 'In <code>docker run -p 8080:80 nginx</code>, which number is the port on your machine?',
      options: ['80', 'Both: Docker uses whichever is free', '8080', 'Neither, it is a port range 80 to 8080'],
      answer: 2, why: 'The order is <code>HOST:CONTAINER</code>. You browse to <code>localhost:8080</code>, and Docker forwards to port 80 inside the container.' },
    { q: 'On a Linux server with ufw denying port 5432, you run Postgres with <code>-p 5432:5432</code>. Is it reachable from the internet?',
      options: ['Yes: Docker\'s own firewall rules route the traffic before ufw applies, so use <code>-p 127.0.0.1:5432:5432</code>', 'No: ufw blocks it', 'Only over IPv6', 'Only if the Dockerfile has <code>EXPOSE 5432</code>'],
      answer: 0, why: 'A plain <code>-p</code> binds to every interface, and Docker\'s rules are hit before ufw\'s. The Docker docs warn that published traffic is routed before the firewall rules apply, effectively ignoring them.' }
  ]
});
