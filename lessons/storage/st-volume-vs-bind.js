DKG.lesson({
  id: 'st-volume-vs-bind',

  lead: 'Two ways to keep files outside a container: a <b>named volume</b> is a folder Docker creates and manages for you; a <b>bind mount</b> maps a folder you already have (like <code>./site</code>) into the container. Both survive <code>docker rm</code>.',
  why: 'Anything a container writes to its own writable layer is deleted with the container. Put a database there and <code>docker rm</code> wipes your data. Pick the wrong kind of mount and you get the opposite pain: code edits that never reach the container, or a host folder that hides the files your image needs.',

  visual: {
    interval: 2200,
    lanes: [
      { label: 'named volume', type: 'mounts', steps: [
        { container: { name: 'db', s: 'running' }, rw: [],
          mounts: [{ k: 'v', type: 'volume', target: '/var/lib/postgresql', source: 'pgdata', files: [{ name: '18/docker/', s: 'new' }], s: 'hot' }],
          note: '<code>docker run -d --name db -e POSTGRES_PASSWORD=example -v pgdata:/var/lib/postgresql postgres:18</code>' },
        { mounts: [{ k: 'v', type: 'volume', target: '/var/lib/postgresql', source: 'pgdata', files: ['18/docker/', { name: 'orders (table)', s: 'new' }], s: 'hot' }],
          note: 'Postgres saves a new table.' },
        { mounts: [{ k: 'v', type: 'volume', target: '/var/lib/postgresql', source: 'pgdata', files: ['18/docker/', 'orders (table)'] }],
          note: 'No folder in your project to open. Look with <code>docker exec db ls /var/lib/postgresql</code>.' },
        { container: { name: 'db', s: 'removed' },
          mounts: [{ k: 'v', type: 'volume', target: '/var/lib/postgresql', source: 'pgdata', files: ['18/docker/', 'orders (table)'] }],
          meters: [{ label: 'data', value: 'kept', tone: 'good' }],
          note: '<code>docker rm -f db</code>: the volume is untouched.' },
        { container: { name: 'db2', s: 'running' },
          mounts: [{ k: 'v', type: 'volume', target: '/var/lib/postgresql', source: 'pgdata', files: ['18/docker/', 'orders (table)'], s: 'hot' }],
          meters: [{ label: 'data', value: 'all there', tone: 'good' }],
          note: '<code>docker run -d --name db2 -e POSTGRES_PASSWORD=example -v pgdata:/var/lib/postgresql postgres:18</code>' }
      ] },
      { label: 'bind mount', type: 'mounts', steps: [
        { container: { name: 'web', s: 'running' }, rw: [],
          mounts: [{ k: 'b', type: 'bind', target: '/usr/share/nginx/html', source: './site', files: ['index.html'], s: 'hot' }],
          note: '<code>docker run -d --name web -v ./site:/usr/share/nginx/html nginx</code>' },
        { mounts: [{ k: 'b', type: 'bind', target: '/usr/share/nginx/html', source: './site', files: ['index.html', { name: 'hello.txt', s: 'new' }], s: 'hot' }],
          note: '<code>docker exec web sh -c "echo hi > /usr/share/nginx/html/hello.txt"</code>' },
        { mounts: [{ k: 'b', type: 'bind', target: '/usr/share/nginx/html', source: './site', files: [{ name: 'index.html', s: 'new' }, 'hello.txt'], s: 'hot' }],
          note: 'You save <code>index.html</code> in your editor. The next request gets the new page.' },
        { container: { name: 'web', s: 'removed' },
          mounts: [{ k: 'b', type: 'bind', target: '/usr/share/nginx/html', source: './site', files: ['index.html', 'hello.txt'] }],
          meters: [{ label: 'files', value: 'kept', tone: 'good' }],
          note: '<code>docker rm -f web</code>: <code>./site</code> is untouched.' },
        { container: { name: 'web2', s: 'running' },
          mounts: [{ k: 'b', type: 'bind', target: '/usr/share/nginx/html', source: './site', files: ['index.html', 'hello.txt'], s: 'hot' }],
          meters: [{ label: 'files', value: 'all there', tone: 'good' }],
          note: '<code>docker run -d --name web2 -v ./site:/usr/share/nginx/html nginx</code>' }
      ] }
    ],
    captions: [
      'Each container starts with a mount: <code>pgdata</code> lives in Docker\'s own storage area, while <code>./site</code> is a folder in your project.',
      'When the container writes under the mount path, the file lands in the store on the right, not in the writable layer.',
      'You edit a file on the host: the bind mount shows it at once, but a volume has no project folder, so you look inside it through a container.',
      '<code>docker rm -f</code> deletes the container and its writable layer, yet both stores keep every file.',
      'A new container mounts the same source and carries on exactly where the old one stopped.'
    ]
  },

  code: [
    { label: 'docker run', lang: 'sh', src: `
# Named volume, short form (Docker creates pgdata on first use)
docker run -d --name db -e POSTGRES_PASSWORD=example \\
  -v pgdata:/var/lib/postgresql postgres:18

# Same, long form: --mount names every part
docker run -d --name db -e POSTGRES_PASSWORD=example \\
  --mount type=volume,src=pgdata,dst=/var/lib/postgresql postgres:18

# Bind mount, short form (relative host paths work since Engine 23)
docker run -d --name web -p 8080:80 -v ./site:/usr/share/nginx/html nginx

# Same, long form, read-only
docker run -d --name web -p 8080:80 \\
  --mount type=bind,src=./site,dst=/usr/share/nginx/html,readonly nginx

# Look after volumes
docker volume ls
docker volume inspect pgdata    # "Mountpoint" = where Docker keeps the files
docker volume rm pgdata         # deletes the data for good` },
    { label: 'compose.yaml', lang: 'yaml', src: `
services:
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: example   # demo only
    volumes:
      - pgdata:/var/lib/postgresql          # named volume
  web:
    image: nginx
    ports:
      - "8080:80"
    volumes:
      - ./site:/usr/share/nginx/html:ro     # bind mount, read-only

volumes:
  pgdata:   # declared here, so "docker compose down -v" deletes it` }
  ],

  tips: [
    'Use a <b>named volume</b> for databases and other data the app owns. <b>Why</b> it survives <code>docker rm</code>, works the same on every OS, and you can\'t delete it by tidying up your project folder.',
    'Use a <b>bind mount</b> for source code while developing. <b>Why</b> you save in your editor and the container sees the change straight away, with no rebuild.',
    'Prefer <code>--mount</code> over <code>-v</code>, especially in scripts. <b>Why</b> the docs recommend it because it is explicit; and with a mistyped host path <code>-v</code> quietly creates an empty folder, while a <code>--mount</code> bind fails with an error you can see.',
    'Add <code>:ro</code> (or <code>readonly</code> with <code>--mount</code>) when the container only reads. <b>Why</b> a bug or an attacker inside the container cannot change or delete your files.',
    '<code>docker volume prune</code> removes only anonymous volumes; <code>docker volume prune -a</code> also removes unused <i>named</i> ones. <b>Why</b> one extra flag turns a safe clean-up into deleting a stopped database.',
    'On Windows, keep bind-mounted code inside the WSL filesystem, not under <code>/mnt/c</code>. <b>Why</b> it is much faster and file-change events reach the container, so hot reload works. See <a href="#/lesson/st-wsl-perf">Bind mounts on Windows &amp; WSL</a>.'
  ],

  commands: [
    { cmd: 'docker volume ls', why: 'List every volume. Volumes outlive containers, so old ones pile up here and use disk.' },
    { cmd: 'docker volume inspect pgdata', why: 'Shows the driver, labels and where the data lives, so you know which volume a project really uses.' },
    { cmd: 'docker run --rm -v pgdata:/data alpine ls -la /data', why: 'Peek inside a volume with a throwaway container. Volumes have no folder in your project to open.' },
    { cmd: 'docker volume rm pgdata', why: 'Deletes the volume and its data for good. Docker refuses while any container, even a stopped one, still uses it.' }
  ],

  gotcha: 'Mounting over a folder the image already filled behaves differently for each type. An <b>empty named volume</b> gets a copy of the image\'s files first. A <b>bind mount</b> just hides them. So <code>-v ./app:/app</code> on an image that ran <code>npm ci</code> into <code>/app</code> hides <code>node_modules</code>, and the app fails with "Cannot find module". Mount only the folder you edit (e.g. <code>./src:/app/src</code>). Also, <code>docker compose down</code> keeps named volumes, but <code>down -v</code> deletes them, and your database with them.',

  quiz: [
    { q: 'A container started with <code>-v pgdata:/var/lib/postgresql</code> is removed with <code>docker rm -f db</code>. Where is the database data now?',
      options: ['Deleted along with the container', 'Still in the volume <code>pgdata</code>', 'Moved into a <code>./pgdata</code> folder in your project', 'Kept in memory until Docker restarts'],
      answer: 1, why: 'A volume is separate from the container. <code>rm</code> deletes only the container and its writable layer; removing the volume is a separate step (<code>docker volume rm</code>).' },
    { q: 'Your image runs <code>npm ci</code> into <code>/app</code>. You start it with <code>-v ./app:/app</code> and get "Cannot find module". Why?',
      options: ['The volume copied stale files over the new ones', '<code>npm ci</code> needs network access at runtime', '<code>-v</code> makes every file read-only', 'The bind mount hides the image\'s <code>/app</code>, including <code>node_modules</code>'],
      answer: 3, why: 'A bind mount obscures whatever the image had at that path. Your host folder has no <code>node_modules</code>, so the app can\'t find its packages. Mount only the folder you edit.' },
    { q: 'Which command deletes the data in a compose project\'s named volume <code>pgdata</code>?',
      options: ['<code>docker compose down -v</code>', '<code>docker compose down</code>', '<code>docker compose stop</code>', '<code>docker volume prune</code> (no flags)'],
      answer: 0, why: '<code>down -v</code> removes named volumes declared under <code>volumes:</code>. Plain <code>down</code> and <code>stop</code> keep them, and <code>volume prune</code> without <code>-a</code> removes only anonymous volumes.' }
  ]
});
