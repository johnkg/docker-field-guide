(function () {
  // names made with "docker create" in the sandbox, so the start-it mission knows which container is new
  const created = new Set();
  const web = (at, note) => ({ k: 'web', name: 'web', at, note });
  const c2 = { k: 'c2', name: '9b1c', at: 'running', note: 'new' };
  const c3 = { k: 'c3', name: 'e07d', at: 'running', note: 'new' };
  const old2 = Object.assign({}, c2, { note: '' }), old3 = Object.assign({}, c3, { note: '' });
  const n = (v, tone) => [{ label: 'containers (ps -a)', value: v, tone }];

  DKG.lesson({
    id: 'basics-run-vs-start',

    lead: '<code>docker run</code> always makes a <b>new</b> container from an image. <code>docker start</code> brings back an <b>existing</b> stopped container, with its files and settings.',
    why: 'Type <code>run</code> when you meant <code>start</code> and you get a fresh, empty container: whatever the old one held (test data, a config you edited) seems to vanish, while the old container quietly sits in <code>exited</code>, using disk and holding its name.',

    visual: {
      interval: 2000,
      steps: [
        { cmd: 'docker run -d --name web nginx', hot: 'run', containers: [web('running')], meters: n(1),
          caption: '<code>run</code> = create + start: Docker makes a new container called <code>web</code> from the image and starts it.' },
        { cmd: 'docker stop web', hot: 'stop', containers: [web('exited', 'exit 0')], meters: n(1),
          caption: '<code>stop</code> ends its process, but <code>web</code> still exists in <b>exited</b>, with its writable layer and settings.' },
        { cmd: 'docker run -d nginx', hot: 'run', containers: [web('exited', 'exit 0'), c2], meters: n(2, 'warn'),
          caption: 'Typing <code>run</code> again does not wake <code>web</code>: it makes a brand-new container with a random name and none of web\'s files.' },
        { cmd: 'docker run -d nginx', hot: 'run', containers: [web('exited', 'exit 0'), old2, c3], meters: n(3, 'bad'),
          caption: 'Every <code>run</code> adds one more container, and the old ones pile up until you remove them.' },
        { cmd: 'docker run -d --name web nginx', hot: null, containers: [web('exited', 'name in use'), old2, old3], meters: n(3, 'bad'),
          caption: '<code>run</code> with the old name fails with a <b>Conflict</b> error, because a stopped container still holds its name.' },
        { cmd: 'docker start web', hot: 'restart', containers: [web('running'), old2, old3], meters: n(3, 'bad'),
          caption: '<code>start</code> revives the same <code>web</code>: same ID, same files, same ports and settings from its first <code>run</code>.' }
      ]
    },

    code: [
      { label: 'run: new container', lang: 'sh', src: `
docker run -d --name web -p 8080:80 nginx   # create + start a NEW container
docker run -d nginx                          # another new one, random name
docker run -d nginx                          # and another: 3 containers now
docker ps -a                                 # see them all` },
      { label: 'start: same container', lang: 'sh', src: `
docker stop web                  # web goes to exited, nothing is deleted
docker start web                 # the SAME container runs again
docker start -a web              # same, but attach to its output
docker restart web               # stop + start in one command
docker create --name api redis   # make a container without starting it
docker start api                 # created -> running` }
    ],

    tips: [
      'Rule of thumb: <code>run</code> once per container, <code>start</code> every time after. <b>Why</b> each extra <code>run</code> leaves another container behind and starts from an empty writable layer.',
      'Flags belong to <code>run</code> (or <code>create</code>), not <code>start</code>: ports, env vars, mounts and the name are fixed when the container is made. <b>Why</b> <code>docker start</code> cannot add <code>-p</code> or <code>-e</code>; to change them you remove the container and <code>run</code> a new one.',
      '<code>docker run</code> = <code>docker create</code> + <code>docker start</code>. <b>Why</b> knowing the split tells you that a container stuck in <b>created</b> was made but never started, for example because its port was taken.',
      'Got a <b>Conflict</b> error on <code>--name</code>? Run <code>docker ps -a</code>. <b>Why</b> the old container is stopped, so plain <code>docker ps</code> hides it; then decide: <code>docker start web</code> to reuse it, or <code>docker rm web</code> to free the name.',
      '<code>docker start</code> runs in the background by default; add <code>-a</code> to see its output. <b>Why</b> unlike <code>run</code>, it does not attach on its own, so a container that fails at once looks silent until you check <code>docker logs</code>.'
    ],

    commands: [
      { cmd: 'docker ps -a', why: 'Shows stopped containers too, so you can see the one you meant to <code>start</code> before typing <code>run</code> again.' },
      { cmd: 'docker start web', why: 'Restarts an existing stopped container with everything it had. Takes several names at once.' },
      { cmd: 'docker restart web', why: 'Stops then starts the same container in one step, e.g. after changing a config file in a mounted folder.' },
      { cmd: 'docker rm web && docker run -d --name web -p 8080:80 nginx', why: 'The way to change ports or env vars: settings are fixed at create time, so replace the container.' }
    ],

    gotcha: 'Running <code>docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=… postgres</code> each morning "to start the database". Each run makes a new container with fresh, empty storage, so yesterday\'s test data seems gone; if the old one is still running, the new one fails with <i>port is already allocated</i>. Use <code>docker start</code> for the existing container (and a volume for the data, Storage track).',

    quiz: [
      { q: 'You stopped <code>web</code> yesterday. Which command gets that same container running again?',
        options: ['<code>docker run web</code>', '<code>docker run --name web nginx</code>', '<code>docker start web</code>', '<code>docker create web</code>'],
        answer: 2, why: '<code>start</code> works on an existing container. <code>run</code> always makes a new one from an image (and with the same name it fails with a Conflict).' },
      { q: 'You run <code>docker run -d nginx</code> three times. How many containers exist?',
        options: ['Three, each with its own name and writable layer', 'One, started three times', 'One running and two errors', 'None until you call start'],
        answer: 0, why: 'Every <code>run</code> creates a new container. With no <code>--name</code>, each gets a random name, so nothing conflicts and they all exist side by side.' },
      { q: 'You want <code>web</code> to publish port 9090 instead of 8080. What works?',
        options: ['<code>docker start -p 9090:80 web</code>', '<code>docker restart web</code>', '<code>docker stop web</code> then <code>docker start web</code>', 'Remove <code>web</code> and <code>run</code> a new one with <code>-p 9090:80</code>'],
        answer: 3, why: 'Ports, env vars and mounts are set when the container is created. <code>start</code> and <code>restart</code> reuse them as they are, so you replace the container.' }
    ],

    sandbox: {
      title: 'Try it: run makes new, start brings back',
      images: ['nginx:latest', 'redis:latest'],
      suggest: ['docker ps -a', 'docker images', 'help'],
      missions: [
        { text: 'Run <code>nginx</code> in the background with the name <code>web</code>.', hint: 'docker run -d --name web nginx',
          test: (e) => e.ok && e.verb === 'run' && e.opts.d && e.opts.name === 'web' },
        { text: 'Stop <code>web</code>.', hint: 'docker stop web',
          test: (e) => e.ok && e.verb === 'stop' && e.args.includes('web') },
        { text: 'Now run <code>nginx</code> again <b>without</b> a name and watch a second chip appear.', hint: 'docker run -d nginx',
          test: (e) => e.ok && e.verb === 'run' && !e.opts.name && /^nginx/.test(e.args[0] || '') },
        { text: 'List <b>every</b> container: there are at least two now.', hint: 'docker ps -a',
          test: (e) => e.ok && e.verb === 'ps' && e.opts.a && e.sb.containers.length >= 2 },
        { text: 'Try <code>run</code> with the name <code>web</code> again and read the error.', hint: 'docker run -d --name web nginx',
          test: (e) => !e.ok && e.verb === 'run' && e.opts.name && !!e.sb.find(e.opts.name) },
        { text: 'Bring the <b>same</b> <code>web</code> back with the right command.', hint: 'docker start web',
          test: (e) => e.ok && e.verb === 'start' && e.args.includes('web') && (e.sb.find('web') || {}).status === 'running' },
        { text: 'Make a <code>redis</code> container called <code>api</code> <b>without starting it</b>.', hint: 'docker create --name api redis',
          test: (e) => { if (e.ok && e.verb === 'create' && e.opts.name) created.add(e.opts.name); return e.ok && e.verb === 'create'; } },
        { text: 'Start the container you just created. Watch it move from created to running.', hint: 'docker start api',
          test: (e) => { if (e.ok && e.verb === 'create' && e.opts.name) created.add(e.opts.name); return e.ok && e.verb === 'start' && e.args.some((a) => created.has(a)); } },
        { text: 'Restart <code>web</code> in one command (stop + start).', hint: 'docker restart web',
          test: (e) => e.ok && e.verb === 'restart' },
        { text: 'Remove the extra unnamed nginx container(s) by their random name (see <code>docker ps -a</code>), so only <code>web</code> and <code>api</code> are left.', hint: 'docker rm -f ',
          test: (e) => e.ok && e.verb === 'rm' && e.sb.containers.length > 0 && e.sb.containers.every((c) => c.name === 'web' || created.has(c.name)) }
      ]
    }
  });
})();
