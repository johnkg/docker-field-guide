DKG.lesson({
  id: 'basics-ps-logs-inspect',

  lead: 'Three commands answer the three questions you ask about any container: <code>docker ps</code> (<b>is it running?</b>), <code>docker logs</code> (<b>what did it say?</b>) and <code>docker inspect</code> (<b>how is it configured?</b>).',
  why: 'When something "doesn\'t work", guessing costs hours: rebuilding images, restarting Docker, editing code that was fine. Most container problems are answered in under a minute by asking these three in order: it crashed (<code>ps -a</code>), it printed why (<code>logs</code>), and the setting it needed is missing (<code>inspect</code>).',

  visual: {
    interval: 2400,
    steps: [
      { title: 'host', add: [
          { t: 'cmd', text: 'docker ps' },
          { t: 'out', text: 'CONTAINER ID   IMAGE      STATUS          PORTS                  NAMES' },
          { t: 'out', text: '3f2a9c1e8b7d   nginx      Up 2 minutes    0.0.0.0:8080->80/tcp   web' }],
        meters: [{ label: 'is it running?', value: '?', tone: 'warn' }, { label: 'what did it say?', value: '?' }, { label: 'how is it set up?', value: '?' }],
        caption: 'You started <code>web</code> and a Postgres called <code>db</code>, but <code>docker ps</code> lists only <code>web</code>: plain <code>ps</code> shows running containers only.' },
      { add: [
          { t: 'cmd', text: 'docker ps -a' },
          { t: 'out', text: 'CONTAINER ID   IMAGE      STATUS                      PORTS                  NAMES' },
          { t: 'out', text: '3f2a9c1e8b7d   nginx      Up 2 minutes                0.0.0.0:8080->80/tcp   web' },
          { t: 'err', text: '9b1d0e7a2c44   postgres   Exited (1) 2 minutes ago                           db' }],
        meters: [{ label: 'is it running?', value: 'no, exit 1', tone: 'bad' }],
        caption: '<code>ps -a</code> shows every container: <code>db</code> is <b>Exited (1)</b>, so it started and then failed by itself.' },
      { add: [
          { t: 'cmd', text: 'docker logs db' },
          { t: 'err', text: 'Error: Database is uninitialized and superuser password is not specified.' },
          { t: 'err', text: '       You must specify POSTGRES_PASSWORD to a non-empty value for the' },
          { t: 'err', text: '       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".' }],
        meters: [{ label: 'what did it say?', value: 'no password', tone: 'bad' }],
        caption: '<code>logs</code> replays what the main process printed, even after it died, and here it names the exact problem.' },
      { add: [
          { t: 'cmd', text: 'docker inspect -f \'{{.State.ExitCode}} {{json .Config.Env}}\' db' },
          { t: 'out', text: '1 ["PATH=/usr/local/sbin:/usr/local/bin:…","LANG=en_US.utf8"]' }],
        meters: [{ label: 'how is it set up?', value: 'env missing', tone: 'bad' }],
        caption: '<code>inspect -f</code> pulls two fields out of hundreds of lines of JSON and confirms it: exit code 1 and no <code>POSTGRES_PASSWORD</code> in its environment.' },
      { add: [
          { t: 'cmd', text: 'docker rm db' },
          { t: 'out', text: 'db' },
          { t: 'cmd', text: 'docker run -d --name db -e POSTGRES_PASSWORD=secret postgres' },
          { t: 'out', text: '5c8e21f09ad3b7e6…' },
          { t: 'cmd', text: 'docker logs --tail 1 db' },
          { t: 'ok', text: '… database system is ready to accept connections' }],
        meters: [{ label: 'is it running?', value: 'yes', tone: 'good' }, { label: 'what did it say?', value: 'ready', tone: 'good' }, { label: 'how is it set up?', value: 'fixed', tone: 'good' }],
        caption: 'Remove the broken one, run it again with the password, and <code>logs --tail 1</code> confirms the fix in one line (output is illustrative).' }
    ]
  },

  code: [
    { label: 'The three questions', lang: 'sh', src: `
# 1. Is it running?
docker ps                                   # running containers only
docker ps -a                                # all of them; STATUS shows "Exited (code)"
docker ps --filter status=exited            # only the stopped ones

# 2. What did it say?
docker logs db                              # everything it printed so far
docker logs --tail 50 -f web                # last 50 lines, then keep following (Ctrl+C to quit)
docker logs --since 10m -t web              # only the last 10 minutes, with timestamps

# 3. How is it configured?
docker inspect db                           # full JSON: state, env, mounts, network, ports
docker inspect -f '{{.State.Status}}' db    # one field with a Go template
docker inspect -f '{{json .Config.Env}}' db # a whole section as JSON` },
    { label: 'Handy formats', lang: 'sh', src: `
docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"   # only the columns you need
docker ps -q                                                      # just IDs, for scripts
docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' db   # how did it end?
docker inspect -f '{{.LogPath}}' web                              # where the log file lives on the host
docker inspect -f '{{json .Mounts}}' db                           # which volumes and folders are mounted` }
  ],

  tips: [
    'Start every "it doesn\'t work" with <code>docker ps -a</code>. <b>Why</b> a crashed container is exited, not gone, and plain <code>ps</code> hides it, so you would chase the wrong problem.',
    '<code>docker logs</code> still works after the container has stopped. <b>Why</b> the crash message is usually the last thing it printed, and it stays readable until you <code>rm</code> the container.',
    'Add <code>--tail 50</code> (or <code>-n 50</code>) to <code>logs -f</code>. <b>Why</b> without it Docker first replays the whole history, which on a busy server can be millions of lines.',
    'Use <code>--since 10m</code> and <code>-t</code> when hunting an incident. <b>Why</b> you see only the window around the problem, with timestamps to match against other services.',
    'Pick fields with <code>inspect -f</code> instead of scrolling. <b>Why</b> the full output is hundreds of lines; <code>{{.State.Status}}</code> or <code>{{json .Config.Env}}</code> gives the one answer you need, and works in scripts.',
    'Apps must log to stdout and stderr for <code>docker logs</code> to see them. <b>Why</b> <code>logs</code> only captures the main process\'s output; an app that writes to a file inside the container shows an empty log.'
  ],

  commands: [
    { cmd: 'docker ps -a --filter status=exited', why: 'List only stopped containers, so crashed ones stand out.' },
    { cmd: 'docker logs -f --tail 50 web', why: 'Live view of a running container, starting from the last 50 lines. Ctrl+C stops following; the container keeps running.' },
    { cmd: 'docker inspect -f "{{.State.Status}} {{.State.ExitCode}}" db', why: 'State and exit code on one line: the fastest "what happened to it?".' },
    { cmd: 'docker ps --format "table {{.Names}}\\t{{.Status}}"', why: 'A narrow table with just names and status, readable on a small terminal.' }
  ],

  gotcha: 'Debugging a container started with <code>--rm</code>. The moment it crashes it is deleted, and its logs and config go with it: <code>docker logs</code> answers "No such container" and <code>docker inspect</code> "No such object". While you are still figuring out why something fails, run it <i>without</i> <code>--rm</code> so the evidence stays around.',

  quiz: [
    { q: 'A container you started an hour ago is missing from <code>docker ps</code>. What should you run first?',
      options: ['<code>docker ps -a</code>', '<code>docker images</code>', 'Restart Docker', '<code>docker pull</code> the image again'],
      answer: 0, why: 'Plain <code>ps</code> shows only running containers. <code>ps -a</code> shows stopped ones too, with <code>Exited (code)</code> in STATUS, which tells you it crashed and how.' },
    { q: 'You run <code>docker logs -f web</code>, watch for a while, then press Ctrl+C. What happens?',
      options: ['The container stops', 'The logs are cleared', 'The container is paused', 'Only the log stream stops; the container keeps running'],
      answer: 3, why: '<code>logs -f</code> is just a viewer. Ctrl+C ends the viewer in your terminal and does not send anything to the container.' },
    { q: 'Which command prints only the container\'s state, like <code>running</code> or <code>exited</code>?',
      options: ['<code>docker ps -q web</code>', '<code>docker inspect -f \'{{.State.Status}}\' web</code>', '<code>docker logs --tail 1 web</code>', '<code>docker inspect web</code>'],
      answer: 1, why: '<code>-f</code> applies a Go template to the inspect JSON, so you get one field. Plain <code>inspect</code> prints hundreds of lines; <code>ps -q</code> prints IDs; <code>logs</code> prints output.' }
  ],

  sandbox: {
    title: 'Try it: find out why the database died',
    setup: ['docker run -d --name web -p 8080:80 nginx'],
    suggest: ['docker ps', 'docker ps -a', 'docker logs db', 'help'],
    missions: [
      { text: 'Start Postgres in the background, named <code>db</code>, <b>without</b> a password (it will fail, on purpose).', hint: 'docker run -d --name db postgres',
        test: (e) => e.ok && e.verb === 'run' && /^postgres/.test(e.args[0] || '') && e.opts.d && ![].concat(e.opts.e || []).some((x) => /^POSTGRES_PASSWORD=./.test(x)) },
      { text: 'Question 1, is it running? List the running containers. Is <code>db</code> there?', hint: 'docker ps',
        test: (e) => e.ok && e.verb === 'ps' && !e.opts.a },
      { text: 'Show <b>every</b> container and read <code>db</code>\'s exit code in the STATUS column.', hint: 'docker ps -a',
        test: (e) => e.ok && e.verb === 'ps' && e.opts.a },
      { text: 'Question 2, what did it say? Read the crashed container\'s output.', hint: 'docker logs db',
        test: (e) => { const c = e.ok && e.verb === 'logs' && e.sb.find(e.args[0]); return !!c && c.exit === 1; } },
      { text: 'Question 3, how is it configured? Dump its full config.', hint: 'docker inspect db',
        test: (e) => e.ok && e.verb === 'inspect' && !e.opts.f },
      { text: 'Now pull out <b>only</b> the exit code with a format template.', hint: "docker inspect -f '{{.State.ExitCode}}' db",
        test: (e) => e.ok && e.verb === 'inspect' && /State\.ExitCode/.test(String(e.opts.f || '')) },
      { text: 'Remove the broken <code>db</code> so its name is free again.', hint: 'docker rm db',
        test: (e) => e.ok && e.verb === 'rm' && !e.sb.containers.some((c) => /^postgres/.test(c.image) && c.exit === 1) },
      { text: 'Run <code>db</code> again, this time with <code>POSTGRES_PASSWORD</code> set.', hint: 'docker run -d --name db -e POSTGRES_PASSWORD=secret postgres',
        test: (e) => e.ok && e.verb === 'run' && /^postgres/.test(e.args[0] || '') && [].concat(e.opts.e || []).some((x) => /^POSTGRES_PASSWORD=./.test(x)) },
      { text: 'Check the new <code>db</code> with just its <b>last</b> log line.', hint: 'docker logs --tail 1 db',
        test: (e) => { const c = e.ok && e.verb === 'logs' && e.opts.n && e.sb.find(e.args[0]); return !!c && c.status === 'running'; } },
      { text: 'Confirm it is up with a one-field <code>inspect</code> of its status.', hint: "docker inspect -f '{{.State.Status}}' db",
        test: (e) => { const c = e.ok && e.verb === 'inspect' && /State\.Status/.test(String(e.opts.f || '')) && e.sb.find(e.args[0]); return !!c && c.status === 'running'; } }
    ]
  }
});
