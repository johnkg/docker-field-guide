DKG.lesson({
  id: 'cmp-up-down',

  lead: '<code>docker compose up -d</code> creates and starts the whole stack in one go. <code>stop</code> halts it and removes nothing, <code>down</code> removes the containers and the network but <b>keeps named volumes</b>, and <code>down -v</code> deletes those volumes too, along with the data in them.',
  why: 'A volume is where your database actually keeps its rows. <code>down</code> and <code>down -v</code> differ by two characters, and the second one deletes every order, user and upload you saved, with no undo and no "are you sure?". Knowing what each command removes is how you reset a stack without losing a week of test data, or wipe it on purpose when you mean to.',

  visual: {
    interval: 2200,
    steps: [
      { cmd: 'docker compose up -d', hot: 'run',
        containers: [{ k: 'web', name: 'web', at: 'running', note: ':8080' }, { k: 'db', name: 'db', at: 'running', note: 'db-data' }],
        meters: [{ label: 'network myapp_default', value: 'created', tone: 'good' }, { label: 'volume myapp_db-data', value: 'created', tone: 'good' }, { label: 'orders in db', value: 42, tone: 'good' }] },
      { cmd: 'docker compose stop', hot: 'stop',
        containers: [{ k: 'web', name: 'web', at: 'exited', note: 'exit 0' }, { k: 'db', name: 'db', at: 'exited', note: 'exit 0' }],
        meters: [{ label: 'network myapp_default', value: 'kept' }, { label: 'volume myapp_db-data', value: 'kept', tone: 'good' }, { label: 'orders in db', value: 42, tone: 'good' }] },
      { cmd: 'docker compose down', hot: 'rm',
        containers: [{ k: 'web', name: 'web', at: 'removed', note: 'gone' }, { k: 'db', name: 'db', at: 'removed', note: 'gone' }],
        meters: [{ label: 'network myapp_default', value: 'removed', tone: 'warn' }, { label: 'volume myapp_db-data', value: 'kept', tone: 'good' }, { label: 'orders in db', value: 42, tone: 'good' }] },
      { cmd: 'docker compose up -d', hot: 'run',
        containers: [{ k: 'web2', name: 'web', at: 'running', note: 'new' }, { k: 'db2', name: 'db', at: 'running', note: 'new' }],
        meters: [{ label: 'network myapp_default', value: 'created', tone: 'good' }, { label: 'volume myapp_db-data', value: 'reused', tone: 'good' }, { label: 'orders in db', value: 42, tone: 'good' }] },
      { cmd: 'docker compose down -v', hot: null,
        containers: [{ k: 'web2', name: 'web', at: 'removed', note: 'gone' }, { k: 'db2', name: 'db', at: 'removed', note: 'gone' }],
        meters: [{ label: 'network myapp_default', value: 'removed', tone: 'warn' }, { label: 'volume myapp_db-data', value: 'deleted', tone: 'bad' }, { label: 'orders in db', value: 0, tone: 'bad' }] }
    ],
    captions: [
      '<code>up -d</code> creates the network, the <code>db-data</code> volume and both containers, starts them in the background, and the app saves 42 orders into the volume.',
      '<code>stop</code> shuts both containers down but removes nothing, so <code>docker compose start</code> brings back the very same containers.',
      '<code>down</code> stops and removes the containers and the default network, while the named volume and its 42 orders stay on disk.',
      'The next <code>up -d</code> makes brand-new containers, finds the existing <code>myapp_db-data</code> volume and mounts it, so all 42 orders are still there.',
      '<code>down -v</code> stops and removes the containers as before, then also deletes the volume: the orders are gone for good.'
    ]
  },

  code: [
    { label: 'compose.yaml', lang: 'yaml', src: `services:
  web:
    build: .
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: postgres://app:example@db:5432/app
    depends_on:
      - db

  db:
    image: postgres:18
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: example
      POSTGRES_DB: app
    volumes:
      - db-data:/var/lib/postgresql   # named volume: survives "down"

volumes:
  db-data:                            # becomes myapp_db-data (project name + _ + key)` },
    { label: 'Commands', lang: 'sh', src: `
docker compose up -d         # create (or update) and start everything, in the background
docker compose stop          # stop containers, keep them
docker compose start         # start the same containers again
docker compose down          # remove containers + network, KEEP named volumes
docker compose down -v       # ...and delete named + anonymous volumes (data loss)
docker compose down --rmi local   # ...and delete images Compose built without an image: name` }
  ],

  tips: [
    'Make <code>docker compose down</code> (no flags) your everyday "tear it down" command. <b>Why</b> it frees the containers and network but leaves your database volume alone, so the next <code>up</code> starts with your data intact.',
    'Use <code>stop</code> / <code>start</code> when you just want the stack off for a while. <b>Why</b> the containers are kept, so restarting is quick and any files written outside volumes are still there; <code>down</code> would throw those away.',
    'Type <code>-v</code> only when you really mean "factory reset". <b>Why</b> it deletes the named volumes declared in the file <i>and</i> anonymous volumes, and there is no undo or prompt. Keep it out of shell aliases like <code>dcd</code>.',
    'Re-run <code>docker compose up -d</code> after editing <code>compose.yaml</code>; you do not need <code>down</code> first. <b>Why</b> Compose only recreates the services whose config or image changed and keeps their mounted volumes, so the rest of the stack keeps running.',
    'Everything is labelled with the <b>project name</b>, which defaults to the folder name (<code>myapp</code> → <code>myapp_default</code>, <code>myapp_db-data</code>, <code>myapp-web-1</code>). <b>Why</b> run <code>down</code> from another folder, or with a different <code>-p</code>, and Compose looks for a different project: your stack is left running and your data is left alone.',
    'Add <code>--remove-orphans</code> to <code>up</code> or <code>down</code> after you delete or rename a service. <b>Why</b> the old service\'s container is no longer in the file, so Compose otherwise leaves it running and holding its port.'
  ],

  commands: [
    { cmd: 'docker compose ps -a', why: 'Lists this project\'s containers including stopped ones. Use it to see whether you are in the "stopped" state (containers still there) or the "down" state (nothing listed).' },
    { cmd: 'docker volume ls --filter label=com.docker.compose.project=myapp', why: 'Shows the volumes that belong to the project. Check it before and after <code>down</code> to see that your data volume is still there.' },
    { cmd: 'docker compose down --rmi local', why: 'Also removes images that Compose built for services without an <code>image:</code> name. Frees disk after a project you are done with, and forces a fresh build next time.' },
    { cmd: 'docker volume prune', why: 'Deletes unused <b>anonymous</b> volumes (named ones only with <code>-a</code>). Clears the orphans that plain <code>down</code> leaves behind, without touching your named data volumes.' }
  ],

  gotcha: 'Forgetting the named volume. If <code>db</code> has no <code>volumes:</code> entry, the Postgres image still puts its data in an <b>anonymous</b> volume. That survives <code>stop</code> and a plain <code>up -d</code> (Compose carries it over to the recreated container), so everything looks fine. Then you run <code>down</code> and <code>up</code>: the new container gets a fresh, empty anonymous volume, the old one sits unused under a random name, and your database "lost" all its tables. Always give database data a named volume. (For <code>postgres:18</code> and later, mount it at <code>/var/lib/postgresql</code>; older tags use <code>/var/lib/postgresql/data</code>.)',

  quiz: [
    { q: 'You run <code>docker compose down</code> with no flags. What is still on disk afterwards?',
      options: ['The containers, stopped', 'The named volume <code>myapp_db-data</code> and its data', 'The default network', 'Nothing: down removes everything'],
      answer: 1, why: 'By default <code>down</code> removes the service containers, the networks in the file and the default network. Named volumes are kept, which is why the next <code>up</code> finds your data again.' },
    { q: 'What does adding <code>-v</code> to <code>docker compose down</code> remove on top of the default?',
      options: ['Only anonymous volumes', 'The images the services use', 'Every volume on the machine', 'Named volumes declared in the file and anonymous volumes attached to the containers'],
      answer: 3, why: '<code>-v</code> deletes the project\'s named volumes from the top-level <code>volumes:</code> section plus its anonymous volumes. Volumes of other projects are not touched; images are removed only with <code>--rmi</code>.' },
    { q: 'You want the stack off overnight and the <i>same</i> containers back in the morning. Which pair fits?',
      options: ['<code>docker compose stop</code>, then <code>docker compose start</code>', '<code>docker compose down</code>, then <code>docker compose up -d</code>', '<code>docker compose down -v</code>, then <code>docker compose up -d</code>', '<code>docker compose rm</code>, then <code>docker compose start</code>'],
      answer: 0, why: '<code>stop</code> keeps the containers, so <code>start</code> resumes exactly those. <code>down</code> + <code>up</code> works too but gives you new containers, and <code>down -v</code> would also delete your data.' }
  ]
});
