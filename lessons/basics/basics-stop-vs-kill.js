DKG.lesson({
  id: 'basics-stop-vs-kill',

  lead: '<code>docker stop</code> <b>asks</b>: it sends SIGTERM, waits a grace period (10 s by default on Linux), and only then sends SIGKILL. <code>docker kill</code> <b>doesn\'t ask</b>: SIGKILL straight away. The exit code tells you afterwards which of the two actually ended your app.',
  why: 'A clean stop lets your app finish open requests, flush writes to disk and close database connections. A kill cuts all of that off mid-way: half-written files, dropped requests, a database that has to recover on the next start. And if <code>docker stop</code> always takes exactly 10 seconds, your app is ignoring SIGTERM and every deploy is secretly a kill.',

  visual: {
    interval: 2300,
    lanes: [
      { label: 'docker stop web worker', type: 'timeline', steps: [
        { total: 12, unit: 's', cursor: 1,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' }],
          meters: [{ label: 'web exit', value: '–' }, { label: 'worker exit', value: '–' }, { label: 'stop took', value: '–' }] },
        { cursor: 1.3,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wsd', label: 'web drains', start: 1, end: 1.3, kind: 'wait', note: 'SIGTERM' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' },
                 { k: 'wkw', label: 'worker waits', start: 1, end: 1.3, kind: 'idle', note: 'SIGTERM ignored' }] },
        { cursor: 2.5,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wsd', label: 'web drains', start: 1, end: 2.5, kind: 'wait', note: 'exit 0' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' },
                 { k: 'wkw', label: 'worker waits', start: 1, end: 2.5, kind: 'idle', note: 'still running' }],
          meters: [{ label: 'web exit', value: '0', tone: 'good' }, { label: 'worker exit', value: '–' }, { label: 'stop took', value: '…' }] },
        { cursor: 11.2,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wsd', label: 'web drains', start: 1, end: 2.5, kind: 'wait', note: 'exit 0' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' },
                 { k: 'wkw', label: 'worker waits', start: 1, end: 11, kind: 'idle', note: '10 s grace period' },
                 { k: 'kill', label: 'SIGKILL', start: 11, end: 11.2, kind: 'bad', note: 'exit 137' }],
          meters: [{ label: 'web exit', value: '0', tone: 'good' }, { label: 'worker exit', value: '137', tone: 'bad' }, { label: 'stop took', value: '10 s', tone: 'warn' }] },
        { cursor: 12 }
      ] },
      { label: 'docker kill web worker', type: 'timeline', steps: [
        { total: 12, unit: 's', cursor: 1,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' }],
          meters: [{ label: 'web exit', value: '–' }, { label: 'worker exit', value: '–' }, { label: 'requests dropped', value: 0 }] },
        { cursor: 1.3,
          bars: [{ k: 'web', label: 'web', start: 0, end: 1, kind: 'run', note: 'serving' },
                 { k: 'wsd', label: 'web killed', start: 1, end: 1.1, kind: 'bad', note: 'SIGKILL' },
                 { k: 'wk', label: 'worker', start: 0, end: 1, kind: 'run', note: 'busy' },
                 { k: 'wkw', label: 'worker killed', start: 1, end: 1.1, kind: 'bad', note: 'SIGKILL' }],
          meters: [{ label: 'web exit', value: '137', tone: 'bad' }, { label: 'worker exit', value: '137', tone: 'bad' }, { label: 'requests dropped', value: 3, tone: 'bad' }] },
        { cursor: 2.5 },
        { cursor: 11.2 },
        { cursor: 12,
          meters: [{ label: 'web exit', value: '137', tone: 'bad' }, { label: 'worker exit', value: '137', tone: 'bad' }, { label: 'requests dropped', value: 3, tone: 'bad' }] }
      ] }
    ],
    captions: [
      'Both lanes run <code>web</code>, which handles SIGTERM, and <code>worker</code>, whose PID 1 never handles it; at 1 s we stop them on the left and kill them on the right.',
      'Left: <code>stop</code> sends SIGTERM and <code>web</code> starts finishing its open requests; right: <code>kill</code> sends SIGKILL, both die on the spot with exit 137 and in-flight requests are lost.',
      'Left: <code>web</code> is done after 1.5 s and exits with its own code <b>0</b>, while <code>worker</code> carries on as if nothing happened.',
      'Left: the 10 s grace period runs out, Docker sends SIGKILL to <code>worker</code> and it ends with <b>137</b> (128 + signal 9), exactly like a kill, just later.',
      'So <code>docker stop</code> is only as gentle as your app: <code>web</code> stopped cleanly in 1.5 s, <code>worker</code> cost 10 s and still got killed (timings are illustrative).'
    ]
  },

  code: [
    { label: 'Commands', lang: 'sh', src: `
docker stop web                      # SIGTERM, wait up to 10 s, then SIGKILL
docker stop -t 60 db                 # allow 60 s for a slow, clean shutdown
docker stop -s SIGINT app            # send SIGINT first instead of SIGTERM
docker kill web                      # SIGKILL now, no grace period
docker kill -s SIGHUP web            # send any signal, e.g. nginx reloads its config
docker inspect -f '{{.State.ExitCode}}' web   # how did it end? 0, 137, 143...
docker run -d --stop-timeout 30 --name db -e POSTGRES_PASSWORD=example postgres  # longer grace, set once` },
    { label: 'Dockerfile fix', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
COPY . .

# Shell form: /bin/sh -c is PID 1 and does not pass SIGTERM on,
# so docker stop always waits the full grace period, then kills.
# CMD node worker.js

# Exec form: node itself is PID 1 and receives SIGTERM.
# The app still needs a handler: process.on('SIGTERM', shutdown)
CMD ["node", "worker.js"]

# Only if the app needs a different signal to shut down cleanly
# STOPSIGNAL SIGINT` }
  ],

  tips: [
    'Default to <code>docker stop</code>. <b>Why</b> the app gets a chance to finish requests and flush data; <code>kill</code> is for a container that is truly stuck.',
    'Read the exit code: <b>0</b> = the app shut down cleanly, <b>137</b> = ended by SIGKILL (128 + 9), <b>143</b> = ended by SIGTERM itself (128 + 15). <b>Why</b> a stop that ends in 137 means the grace period ran out, so the "graceful" stop was really a kill.',
    'Use exec form <code>CMD ["node", "server.js"]</code>, not shell form. <b>Why</b> in shell form <code>/bin/sh -c</code> is PID 1 and does not pass signals on, so your app never sees SIGTERM.',
    'Handle SIGTERM in your code, or run with <code>--init</code>. <b>Why</b> a process running as PID 1 ignores signals it has no handler for, so even exec form waits the full 10 s; <code>--init</code> adds a tiny init that forwards the signal to your app.',
    'Give slow shutdowns more time: <code>docker stop -t 60 db</code>, <code>--stop-timeout</code> on <code>run</code>, or <code>stop_grace_period</code> in Compose. <b>Why</b> a database still flushing when the 10 s run out gets killed and has to recover on the next start.',
    '<code>docker rm -f</code> uses SIGKILL too. <b>Why</b> it skips the grace period, so do not use it on a container whose data you care about; <code>stop</code> first, then <code>rm</code>.',
    'A 137 you did not cause may be the kernel running out of memory. <b>Why</b> the OOM killer also sends SIGKILL; check <code>docker inspect -f "{{.State.OOMKilled}}" NAME</code> before blaming <code>docker stop</code>.'
  ],

  commands: [
    { cmd: 'docker stop -t 60 db', why: 'Wait up to 60 s instead of 10 before the SIGKILL, so a slow shutdown can finish.' },
    { cmd: 'docker kill -s SIGHUP web', why: '<code>kill</code> can send any signal, not just SIGKILL. nginx reloads its config on SIGHUP without dropping connections.' },
    { cmd: 'docker inspect -f "{{.State.ExitCode}} {{.State.OOMKilled}}" web', why: 'One line telling you how the container ended and whether it ran out of memory.' },
    { cmd: 'docker ps -a --filter exited=137', why: 'Find every container that was ended by SIGKILL, from <code>kill</code>, a timed-out <code>stop</code> or out-of-memory.' }
  ],

  gotcha: '"<code>docker stop</code> is slow, so we use <code>docker kill</code>." The 10 s wait is a symptom: the app is not receiving or not handling SIGTERM (shell-form CMD, or no handler while running as PID 1), so Docker waits out the grace period and kills it anyway. Switching to <code>kill</code> keeps the data loss and only skips the wait. Fix the signal handling and <code>stop</code> takes a second or two.',

  quiz: [
    { q: '<code>docker stop worker</code> always takes about 10 s and the exit code is 137. What is going on?',
      options: ['The container is out of memory', 'Docker is slow to send signals', 'The app never handled SIGTERM, so Docker waited the grace period and sent SIGKILL', 'The app exited cleanly after 10 s of cleanup'],
      answer: 2, why: '10 s is the default grace period and 137 is 128 + 9 (SIGKILL). The app ignored SIGTERM, typically a shell-form CMD or a PID 1 with no signal handler, so the stop ended as a kill.' },
    { q: 'A container exited with code <b>143</b>. What ended it?',
      options: ['The kernel ran out of memory', 'SIGTERM (128 + 15): it was stopped by the signal itself', 'A Docker daemon error', 'The command was not found'],
      answer: 1, why: 'Codes above 128 mean "killed by signal N": 143 − 128 = 15, SIGTERM. The app went down in time but did not exit with its own code. 137 would be SIGKILL; a clean shutdown exits 0.' },
    { q: 'Your database needs up to 45 s to flush to disk when stopped. What should you run?',
      options: ['<code>docker stop -t 60 db</code>', '<code>docker kill db</code>', '<code>docker rm -f db</code>', '<code>docker pause db</code>'],
      answer: 0, why: '<code>-t</code> (<code>--timeout</code>) sets how long <code>stop</code> waits before SIGKILL. <code>kill</code> and <code>rm -f</code> send SIGKILL at once, and <code>pause</code> only freezes the processes.' }
  ]
});
