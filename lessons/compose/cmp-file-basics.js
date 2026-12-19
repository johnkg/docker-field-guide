DKG.lesson({
  id: 'cmp-file-basics',

  lead: 'A modern Compose file is called <code>compose.yaml</code>, starts straight with <code>services:</code> (no <code>version:</code> line), and is run with <code>docker compose</code>, with a space. Next to <code>services</code> sit the optional top-level <code>volumes</code> and <code>networks</code>.',
  why: 'Most tutorials online still show <code>version: "3.8"</code> and the old <code>docker-compose</code> command. Today\'s Compose ignores that line and prints an "obsolete" warning on every command, and the hyphenated v1 tool is no longer maintained. Copying the old style gets you noisy output and the false idea that the number controls which features you can use.',

  visual: {
    interval: 2400,
    steps: [
      { title: 'myapp', files: ['docker-compose.yml', 'Dockerfile', 'src/'],
        add: [{ t: 'cmd', text: 'docker compose up -d' },
              { t: 'warn', text: 'WARN[0000] /home/me/myapp/docker-compose.yml: the attribute `version` is obsolete, it will be ignored, please remove it to avoid potential confusion' },
              { t: 'out', text: '[+] Running 3/3' },
              { t: 'ok', text: ' ✔ Network myapp_default  Created' },
              { t: 'ok', text: ' ✔ Container myapp-db-1   Started' },
              { t: 'ok', text: ' ✔ Container myapp-web-1  Started' }] },
      { files: ['+ compose.yaml', 'Dockerfile', 'src/'],
        add: [{ t: 'cmd', text: 'mv docker-compose.yml compose.yaml' },
              { t: 'dim', text: '# then delete the version: line at the top of compose.yaml' }] },
      { add: [{ t: 'cmd', text: 'docker compose config --quiet' },
              { t: 'dim', text: '(no output: the file is valid)' }] },
      { add: [{ t: 'cmd', text: 'docker compose up -d' },
              { t: 'out', text: '[+] Running 2/2' },
              { t: 'ok', text: ' ✔ Container myapp-db-1   Running' },
              { t: 'ok', text: ' ✔ Container myapp-web-1  Running' }] },
      { add: [{ t: 'cmd', text: 'docker compose ls' },
              { t: 'out', text: 'NAME    STATUS       CONFIG FILES' },
              { t: 'out', text: 'myapp   running(2)   /home/me/myapp/compose.yaml' },
              { t: 'dim', text: '# output is illustrative' }] }
    ],
    captions: [
      'The old-style file still works, but because it starts with <code>version: "3.8"</code> every Compose command opens with an "obsolete" warning.',
      'Rename the file to <code>compose.yaml</code>, the preferred name, and delete the <code>version:</code> line; nothing else in the file has to change.',
      '<code>docker compose config --quiet</code> checks the file and prints nothing when it is valid, so a typo shows up here instead of halfway through <code>up</code>.',
      'Running <code>up -d</code> again prints no warning, and since nothing in the services changed Compose leaves the running containers alone.',
      '<code>docker compose ls</code> shows the project is called <code>myapp</code>, after its folder, and that it now reads <code>compose.yaml</code>.'
    ]
  },

  code: [
    { label: 'Old (docker-compose.yml)', lang: 'yaml', src: `version: "3.8"          # obsolete: ignored, prints a warning

services:
  web:
    build: .
    ports:
      - "8080:3000"
    depends_on:
      - db
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: example` },
    { label: 'Modern (compose.yaml)', lang: 'yaml', src: `services:                 # required: one entry per container you run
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
      - db-data:/var/lib/postgresql

volumes:                  # optional: named volumes that outlive containers
  db-data:

# networks:               # optional: every service already shares <project>_default
#   backend:` }
  ],

  tips: [
    'Delete <code>version:</code> from every Compose file you touch. <b>Why</b> Compose always validates against the latest Compose Specification whatever the number says, so the line changes nothing except adding a warning to every command.',
    'Name the file <code>compose.yaml</code>. <b>Why</b> it is the preferred default name; <code>docker-compose.yml</code> is only read for backwards compatibility, and if both exist Compose uses <code>compose.yaml</code>, so edits to the other file silently do nothing.',
    'Type <code>docker compose</code>, never <code>docker-compose</code>. <b>Why</b> <code>docker-compose</code> is either the old Python v1 tool, which is no longer maintained, or the standalone binary kept only for backwards compatibility; <code>docker compose</code> is the current plugin that ships with Docker (v2, now v5), and it is what the docs and this guide assume.',
    'You can run <code>docker compose</code> from a subfolder. <b>Why</b> without <code>-f</code> Compose searches the current folder and then its parents for the file, so you do not have to <code>cd</code> back to the project root.',
    'Leave the top-level <code>networks:</code> out until you need more than one network. <b>Why</b> Compose already creates <code>&lt;project&gt;_default</code> and attaches every service, so they reach each other by service name (<code>db</code>) with zero config.',
    'Set <code>name: myapp</code> at the top if the folder name is generic. <b>Why</b> the project name defaults to the folder, so two checkouts both called <code>app</code> would share containers, networks and volumes and trample each other.'
  ],

  commands: [
    { cmd: 'docker compose version', why: 'Confirms you have the Compose plugin and which version. If this fails but <code>docker-compose</code> works, you only have the old v1 tool or a standalone binary, not the plugin.' },
    { cmd: 'docker compose config', why: 'Prints the final file after variables, defaults and extra <code>-f</code> files are merged. Shows exactly what Compose will run, not what you think you wrote.' },
    { cmd: 'docker compose config --quiet', why: 'Only validates and prints nothing on success. Put it in CI so a broken file fails the pipeline before anything starts.' },
    { cmd: 'docker compose -p demo up -d', why: 'Runs the same file under a different project name. Gives you a second, fully separate copy of the stack (own containers, network and volumes) for a quick experiment.' }
  ],

  gotcha: 'Treating <code>version:</code> as a feature switch. Old guides say "use <code>3.8</code> to get feature X" or "<code>2.4</code> for <code>condition:</code> in <code>depends_on</code>". With current Compose the number is ignored: every feature of the Compose Specification is available whatever you write there, and changing it fixes nothing. If a key is rejected, the cause is a typo or a wrong indent, which <code>docker compose config</code> will point at.',

  quiz: [
    { q: 'What does current Compose do with <code>version: "3.8"</code> at the top of the file?',
      options: ['Limits the file to Compose 3.8 features', 'Refuses to start the stack', 'Ignores it and prints a warning that it is obsolete', 'Switches to the legacy v1 engine'],
      answer: 2, why: 'The field is informative only. Compose always validates with the newest schema and warns that the attribute is obsolete, so the fix is to delete the line.' },
    { q: 'A folder holds both <code>compose.yaml</code> and <code>docker-compose.yml</code>. Which one does <code>docker compose up</code> use?',
      options: ['<code>compose.yaml</code>', '<code>docker-compose.yml</code>', 'Both, merged', 'Neither: it asks you to pick with <code>-f</code>'],
      answer: 0, why: '<code>compose.yaml</code> is the canonical name and wins when both exist. Delete the old file so nobody edits the one that is ignored.' },
    { q: 'You did not set <code>name:</code> or <code>-p</code>. Where does the project name (the <code>myapp</code> in <code>myapp-web-1</code>) come from?',
      options: ['The first service in the file', 'A random name Docker picks', 'The image name', 'The folder that contains the Compose file'],
      answer: 3, why: 'By default the project is named after the folder holding the file. <code>-p</code>, <code>COMPOSE_PROJECT_NAME</code> or a top-level <code>name:</code> override it, in that order of priority.' }
  ]
});
