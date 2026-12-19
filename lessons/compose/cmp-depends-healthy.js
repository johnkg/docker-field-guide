DKG.lesson({
  id: 'cmp-depends-healthy',

  lead: 'Plain <code>depends_on</code> only decides <b>start order</b>. Add a <code>healthcheck</code> to the database and <code>condition: service_healthy</code> to the app, and Compose waits until the database is actually <b>ready</b>.',
  why: 'A database container is "running" seconds before it accepts connections. Without a health gate your API starts into that gap, fails with <code>ECONNREFUSED</code> and crash-loops (or just stays dead if it has no restart policy). You get noisy logs, flaky CI and a stack that only works "on the second try".',

  visual: {
    interval: 2200,
    lanes: [
      { label: 'depends_on: [db]', type: 'timeline', steps: [
        { total: 12, unit: 's', cursor: 0.5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' }],
          meters: [{ label: 'failed connects', value: 0 }, { label: 'restarts', value: 0 }] },
        { cursor: 1.5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'try', label: 'api', start: 0.5, end: 1.5, kind: 'bad', note: 'ECONNREFUSED' }],
          meters: [{ label: 'failed connects', value: 1, tone: 'bad' }, { label: 'restarts', value: 1, tone: 'warn' }] },
        { cursor: 5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'try', label: 'api', start: 0.5, end: 5, kind: 'bad', note: 'crash loop' }],
          meters: [{ label: 'failed connects', value: 4, tone: 'bad' }, { label: 'restarts', value: 4, tone: 'warn' }] },
        { cursor: 7,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'dbr', label: 'db ready', start: 6, end: 7, kind: 'run' },
                 { k: 'try', label: 'api', start: 0.5, end: 7, kind: 'bad', note: 'backoff' }],
          meters: [{ label: 'failed connects', value: 5, tone: 'bad' }, { label: 'restarts', value: 5, tone: 'warn' }] },
        { cursor: 12,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'dbr', label: 'db ready', start: 6, end: 12, kind: 'run' },
                 { k: 'try', label: 'api', start: 0.5, end: 7.8, kind: 'bad', note: '5 crashes' },
                 { k: 'up', label: 'api up', start: 7.8, end: 12, kind: 'run' }],
          meters: [{ label: 'failed connects', value: 5, tone: 'bad' }, { label: 'restarts', value: 5, tone: 'warn' }] }
      ] },
      { label: 'condition: service_healthy', type: 'timeline', steps: [
        { total: 12, unit: 's', cursor: 0.5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' }],
          meters: [{ label: 'db health', value: 'starting', tone: 'warn' }, { label: 'failed connects', value: 0 }] },
        { cursor: 1.5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'hc', label: 'healthcheck', start: 1, end: 1.5, kind: 'wait', note: 'probe fails' },
                 { k: 'wait', label: 'api', start: 0.5, end: 1.5, kind: 'idle', note: 'waiting for healthy' }],
          meters: [{ label: 'db health', value: 'starting', tone: 'warn' }, { label: 'failed connects', value: 0, tone: 'good' }] },
        { cursor: 5,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'hc', label: 'healthcheck', start: 1, end: 5, kind: 'wait', note: 'probes fail' },
                 { k: 'wait', label: 'api', start: 0.5, end: 5, kind: 'idle', note: 'waiting' }],
          meters: [{ label: 'db health', value: 'starting', tone: 'warn' }, { label: 'failed connects', value: 0, tone: 'good' }] },
        { cursor: 7,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'dbr', label: 'db ready', start: 6, end: 7, kind: 'run' },
                 { k: 'hc', label: 'healthcheck', start: 1, end: 6.5, kind: 'wait', note: 'passes' },
                 { k: 'wait', label: 'api', start: 0.5, end: 6.5, kind: 'idle', note: 'waited' },
                 { k: 'up', label: 'api up', start: 6.5, end: 7, kind: 'run' }],
          meters: [{ label: 'db health', value: 'healthy', tone: 'good' }, { label: 'failed connects', value: 0, tone: 'good' }] },
        { cursor: 12,
          bars: [{ k: 'dbb', label: 'db boot', start: 0, end: 6, kind: 'wait', note: 'booting' },
                 { k: 'dbr', label: 'db ready', start: 6, end: 12, kind: 'run' },
                 { k: 'hc', label: 'healthcheck', start: 1, end: 6.5, kind: 'wait', note: 'passes' },
                 { k: 'wait', label: 'api', start: 0.5, end: 6.5, kind: 'idle', note: 'waited' },
                 { k: 'up', label: 'api up', start: 6.5, end: 12, kind: 'run' }],
          meters: [{ label: 'db health', value: 'healthy', tone: 'good' }, { label: 'failed connects', value: 0, tone: 'good' }] }
      ] }
    ],
    captions: [
      'Both stacks start the <code>db</code> container first; it is <b>running</b>, but Postgres needs a few seconds before it accepts connections.',
      'Left: Compose starts <code>api</code> at once and its first connect fails; right: <code>api</code> is created but held back while the healthcheck probes the database.',
      'Left: <code>restart: on-failure</code> turns the failure into a crash loop; right: probes keep failing inside <code>start_period</code>, so nothing is marked unhealthy and nothing crashes.',
      'Postgres is ready, the next probe passes, the db turns <b>healthy</b> and only now does Compose start the right-hand <code>api</code>, which connects first time.',
      'Both end up running, but the left got there through five crashes and a lucky retry; without a restart policy it would still be dead (timings are illustrative).'
    ]
  },

  code: [
    { label: 'Before', lang: 'yaml', src: `services:
  api:
    build: .
    restart: on-failure
    environment:
      DATABASE_URL: postgres://app:example@db:5432/app
    depends_on:
      - db              # only "db container started", not "db ready"

  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: example
      POSTGRES_DB: app` },
    { label: 'After', lang: 'yaml', src: `services:
  migrate:
    build: .
    command: ["npm", "run", "migrate"]
    depends_on:
      db:
        condition: service_healthy

  api:
    build: .
    restart: unless-stopped
    environment:
      DATABASE_URL: postgres://app:example@db:5432/app
    depends_on:
      db:
        condition: service_healthy
        restart: true                              # compose restart db -> api restarts too
      migrate:
        condition: service_completed_successfully  # schema is in place first

  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: example
      POSTGRES_DB: app
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $\${POSTGRES_USER} -d $\${POSTGRES_DB}"]
      interval: 10s       # how often, once started
      timeout: 5s         # a probe slower than this counts as a failure
      retries: 5          # consecutive failures before "unhealthy"
      start_period: 30s   # boot grace: failures here don't count
      start_interval: 1s  # probe rate inside start_period (Engine 25+)` }
  ],

  tips: [
    'Short syntax <code>depends_on: [db]</code> equals <code>condition: service_started</code>. <b>Why</b> it only waits for the container to start, so your app still races a database that is booting.',
    '<code>condition: service_healthy</code> needs a <code>healthcheck</code> on the dependency (in compose or the image\'s <code>HEALTHCHECK</code>). <b>Why</b> with no healthcheck there is no "healthy" state to wait for, so <code>up</code> stops with a "no healthcheck configured" error instead.',
    'Use <code>CMD-SHELL</code> when the test needs variables, and write <code>$$</code>. <b>Why</b> a single <code>$</code> is filled in by Compose from your host or <code>.env</code> when the file is parsed, often as an empty string; <code>$$</code> passes a literal <code>$</code> so the container\'s shell expands it.',
    'Exec form <code>["CMD", "pg_isready", "-U", "app"]</code> runs without a shell. <b>Why</b> no shell needed in the image and no quoting surprises, but no <code>$VAR</code> expansion either.',
    'Set <code>start_period</code> to your worst-case boot time. <b>Why</b> failures inside it do not count toward <code>retries</code>, so a slow first boot (fresh volume, big init script) is not marked unhealthy and does not fail <code>up</code>.',
    'Add <code>start_interval</code> (needs Docker Engine 25+). <b>Why</b> during <code>start_period</code> probes run every <code>start_interval</code> (default 5 s), so the app can sit idle up to 5 s after the db is ready; <code>1s</code> cuts that to about a second.',
    'Run migrations as a one-shot service and gate the app on <code>service_completed_successfully</code>. <b>Why</b> the app never sees a half-migrated schema, and if the migration exits non-zero the app is not started at all.',
    '<code>restart: true</code> under a dependency restarts the app when Compose restarts or updates that dependency. <b>Why</b> after <code>docker compose restart db</code> the app reconnects cleanly instead of holding dead connections. It does not fire on automatic restarts by the restart policy.',
    '<code>required: false</code> makes a dependency optional. <b>Why</b> Compose only warns when it is missing, handy for something like a local mail catcher you do not always run.',
    'Keep the probe cheap. <b>Why</b> it runs every <code>interval</code> for the container\'s whole life; a heavy query there is load you pay forever.'
  ],

  commands: [
    { cmd: 'docker compose up -d --wait', why: 'Returns only when every service is running, or healthy if it has a healthcheck, and fails otherwise. Use it in CI so tests never start against a booting database.' },
    { cmd: 'docker compose ps', why: 'The STATUS column shows <code>(health: starting)</code>, <code>(healthy)</code> or <code>(unhealthy)</code>, so you can see at a glance which dependency is holding the stack up.' },
    { cmd: 'docker inspect --format "{{json .State.Health}}" $(docker compose ps -q db)', why: 'Shows the last probe results with their exit codes and output. This is how you find out <i>why</i> a healthcheck keeps failing.' },
    { cmd: 'docker compose up --wait --wait-timeout 120', why: 'Caps the wait. A healthcheck that never passes fails the command after 2 minutes instead of hanging your pipeline.' }
  ],

  gotcha: 'A health gate is not a substitute for retries in the app. Compose checks <code>depends_on</code> only when it starts the dependent service. If the database crashes later and its restart policy brings it back, Compose does not pause or restart your API (<code>restart: true</code> only covers restarts Compose itself performs). Make the app retry its database connection with a backoff, and use the health gate to make the <i>first</i> start clean.',

  quiz: [
    { q: 'With <code>depends_on: [db]</code> (short syntax), when does Compose start <code>api</code>?',
      options: ['After the db healthcheck passes', 'After the db logs "ready to accept connections"', 'Only when you start it by hand', 'As soon as the db container has started'],
      answer: 3, why: 'Short syntax equals <code>service_started</code>: Compose waits for the container to be running, not ready. Waiting for readiness needs a healthcheck plus <code>condition: service_healthy</code>.' },
    { q: 'A <code>migrate</code> service runs once and exits. Which condition makes <code>api</code> wait until it has finished without errors?',
      options: ['<code>service_started</code>', '<code>service_completed_successfully</code>', '<code>service_healthy</code>', '<code>required: true</code>'],
      answer: 1, why: '<code>service_completed_successfully</code> waits for the dependency to exit with code 0. If it fails, <code>api</code> is not started, so it never runs against a half-migrated schema.' },
    { q: 'Why does the healthcheck write <code>$${POSTGRES_USER}</code> with two dollar signs?',
      options: ['It is a typo; one <code>$</code> works the same', 'YAML needs <code>$</code> escaped', 'So Compose leaves it alone and the container\'s shell expands it', 'It reads the variable from the host instead'],
      answer: 2, why: 'Compose interpolates <code>$VAR</code> from your host and <code>.env</code> when it reads the file. <code>$$</code> turns into a literal <code>$</code>, so <code>CMD-SHELL</code> expands the variable inside the container, where it is actually set.' }
  ]
});
