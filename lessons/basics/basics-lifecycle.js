DKG.lesson({
  id: 'basics-lifecycle',

  lead: 'Every container moves through the same few states: <b>created</b>, <b>running</b>, <b>paused</b>, <b>exited</b> and finally <b>removed</b>. Each docker command is just an arrow between two of them.',
  why: 'Once you can picture the state, the "weird" behaviour stops being weird: a stopped container still uses disk and still holds its name, <code>docker ps</code> hides it, and <code>docker rm</code> refuses while it runs. Most beginner confusion is a container sitting in a state you didn\'t expect.',

  visual: {
    interval: 1900,
    steps: [
      { cmd: 'docker run -d --name web -p 8080:80 nginx', hot: 'run', containers: [{ k: 'web', name: 'web', at: 'running', note: ':8080' }],
        meters: [{ label: 'docker ps', value: 1 }, { label: 'docker ps -a', value: 1 }],
        caption: '<code>run</code> = create + start in one go. The container is <b>running</b> and port 8080 on your machine forwards to port 80 inside.' },
      { cmd: 'docker pause web', hot: 'pause', containers: [{ k: 'web', name: 'web', at: 'paused', note: ':8080' }],
        caption: '<code>pause</code> freezes every process in place. Memory is kept, nothing runs, requests to :8080 just hang.' },
      { cmd: 'docker unpause web', hot: 'unpause', containers: [{ k: 'web', name: 'web', at: 'running', note: ':8080' }],
        caption: '<code>unpause</code> thaws it exactly where it was. No restart, no lost state.' },
      { cmd: 'docker stop web', hot: 'stop', containers: [{ k: 'web', name: 'web', at: 'exited', note: 'exit 0' }],
        meters: [{ label: 'docker ps', value: 0, tone: 'warn' }, { label: 'docker ps -a', value: 1 }],
        caption: '<code>stop</code> asks the main process to shut down. The container is <b>exited</b>, not gone: <code>docker ps</code> hides it, <code>docker ps -a</code> still lists it.' },
      { cmd: 'docker start web', hot: 'restart', containers: [{ k: 'web', name: 'web', at: 'running', note: ':8080' }],
        meters: [{ label: 'docker ps', value: 1 }, { label: 'docker ps -a', value: 1 }],
        caption: '<code>start</code> brings the <i>same</i> container back, with its files and settings. <code>run</code> would have made a new one.' },
      { cmd: 'docker rm -f web', hot: 'rmf', containers: [{ k: 'web', name: 'web', at: 'removed', note: 'gone' }],
        meters: [{ label: 'docker ps', value: 0 }, { label: 'docker ps -a', value: 0, tone: 'good' }],
        caption: '<code>rm -f</code> stops and deletes in one step. Its writable layer is gone, and the name <code>web</code> is free again.' }
    ]
  },

  code: [
    { label: 'Short form', lang: 'sh', src: `
docker run -d --name web -p 8080:80 nginx   # create + start, in the background
docker ps                                   # running containers only
docker ps -a                                # every container, any state
docker pause web && docker unpause web      # freeze, then thaw
docker stop web                             # graceful: SIGTERM, then SIGKILL after 10 s
docker start web                            # same container, back to running
docker rm web                               # delete (must be stopped first)
docker rm -f web                            # stop + delete in one go` },
    { label: 'Management form', lang: 'sh', src: `
docker container run -d --name web -p 8080:80 nginx
docker container ls
docker container ls -a
docker container pause web && docker container unpause web
docker container stop web
docker container start web
docker container rm web
docker container rm -f web` }
  ],

  tips: [
    'Always name long-lived containers with <code>--name</code>. <b>Why</b> you type <code>docker logs web</code> instead of hunting for <code>eager_turing</code> or a hash.',
    'Any unique prefix of the ID works: <code>docker stop 3f2a</code>. <b>Why</b> faster than copying the full 64-character ID.',
    '<code>docker ps -a</code> is the first command when something "disappeared". <b>Why</b> a crashed container is exited, not deleted, and plain <code>ps</code> hides it.',
    'Throwaway runs get <code>--rm</code>. <b>Why</b> otherwise every experiment leaves an exited container behind, holding disk and a name.'
  ],

  commands: [
    { cmd: 'docker ps -a --filter status=exited', why: 'List only stopped containers, e.g. to see what crashed.' },
    { cmd: 'docker inspect -f "{{.State.Status}} {{.State.ExitCode}}" web', why: 'One line answer to "what state is it in and how did it end?" without reading hundreds of lines of JSON.' },
    { cmd: 'docker container prune', why: 'Delete every stopped container at once. It asks first; add <code>-f</code> in scripts.' }
  ],

  gotcha: '<code>docker run alpine</code> "does nothing": its default command is a shell, a shell with no terminal attached reads end-of-input and exits straight away, so the container goes from running to <b>exited (0)</b> in a blink. Give it a terminal (<code>-it</code>) or a real command (<code>alpine sleep 300</code>).',

  quiz: [
    { q: 'You ran <code>docker stop web</code>. Which command still lists it?',
      options: ['<code>docker ps</code>', '<code>docker ps -a</code>', '<code>docker images</code>', 'None: stop deletes it'],
      answer: 1, why: 'Stop moves the container to <b>exited</b>. Plain <code>ps</code> shows only running (and paused) containers; <code>-a</code> shows all of them until you <code>rm</code>.' },
    { q: 'What is the real difference between <code>pause</code> and <code>stop</code>?',
      options: ['None, pause is an alias', 'pause deletes the writable layer', 'pause freezes processes in memory; stop ends them', 'stop keeps the processes in memory'],
      answer: 2, why: 'Pause uses the cgroup freezer: processes stay in memory, just frozen. Stop sends SIGTERM (then SIGKILL) so the processes end and the container is exited.' },
    { q: 'You run <code>docker run --name web nginx</code> but a stopped container called <code>web</code> already exists. What happens?',
      options: ['It reuses the old container', 'Error: the name is already in use', 'It replaces the old one', 'It starts the old one'],
      answer: 1, why: 'Names are unique across <i>all</i> containers, stopped ones included. Remove the old one (<code>docker rm web</code>) or use <code>docker start web</code> to reuse it.' }
  ],

  sandbox: {
    title: 'Try it: drive a container through every state',
    suggest: ['docker ps -a', 'docker images', 'docker logs web', 'help'],
    missions: [
      { text: 'Download the <code>nginx</code> image.', hint: 'docker pull nginx',
        test: (e) => e.sb.images.some((i) => i.repo === 'nginx') },
      { text: 'Run it <b>in the background</b> with a <b>name</b> and publish host port 8080 to container port 80.', hint: 'docker run -d --name web -p 8080:80 nginx',
        test: (e) => e.ok && e.verb === 'run' && e.opts.d && e.opts.name && e.opts.p },
      { text: 'List running containers.', hint: 'docker ps',
        test: (e) => e.ok && e.verb === 'ps' && !e.opts.a },
      { text: 'Freeze it with <code>pause</code>. Watch the chip move.', hint: 'docker pause web',
        test: (e) => e.ok && e.verb === 'pause' },
      { text: 'Thaw it again.', hint: 'docker unpause web',
        test: (e) => e.ok && e.verb === 'unpause' },
      { text: 'Stop it gracefully.', hint: 'docker stop web',
        test: (e) => e.ok && e.verb === 'stop' },
      { text: 'Prove it still exists even though <code>docker ps</code> is empty.', hint: 'docker ps -a',
        test: (e) => e.ok && e.verb === 'ps' && e.opts.a },
      { text: 'Run <code>alpine</code> with no flags or command and watch it exit by itself.', hint: 'docker run alpine',
        test: (e) => e.ok && e.verb === 'run' && /^alpine/.test(e.args[0] || '') && e.args.length === 1 && !(e.opts.i && e.opts.t) },
      { text: 'Delete your stopped nginx container by name.', hint: 'docker rm web',
        test: (e) => e.ok && e.verb === 'rm' && e.args.length > 0 },
      { text: 'Clean up every other stopped container in one command.', hint: 'docker container prune',
        test: (e) => e.ok && e.verb === 'container-prune' }
    ]
  }
});
