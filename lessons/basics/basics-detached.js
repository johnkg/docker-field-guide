DKG.lesson({
  id: 'basics-detached',

  lead: '<code>-d</code> runs a container in the <b>background</b> and hands your prompt straight back. <code>-it</code> wires your keyboard and a terminal <b>into</b> the container so you get its shell. Neither one decides how long the container lives: its main process does.',
  why: 'Pick the wrong one and it looks broken. Run a server without <code>-d</code> and it ties up your terminal and stops when you press Ctrl+C. Run <code>alpine</code> without <code>-it</code> and it "does nothing": the shell finds no terminal, exits at once and leaves an exited container behind.',

  visual: {
    interval: 2200,
    lanes: [
      { label: 'docker run -d', type: 'terminal', steps: [
        { title: 'host', add: [
          { t: 'cmd', text: 'docker run -d --name web nginx' },
          { t: 'out', text: '3f2a9c1e8b7d40c1a6e2…' },
          { t: 'dim', text: '(prompt is back at once)' }] },
        { add: [
          { t: 'cmd', text: 'docker ps' },
          { t: 'out', text: 'NAMES  IMAGE  STATUS' },
          { t: 'ok', text: 'web    nginx  Up 6 seconds' }] },
        { add: [
          { t: 'cmd', text: 'docker logs web' },
          { t: 'out', text: '… Configuration complete; ready for start up' },
          { t: 'out', text: '… start worker processes' }] },
        { add: [
          { t: 'cmd', text: 'docker run alpine' },
          { t: 'dim', text: '(no output, prompt is back)' },
          { t: 'cmd', text: 'docker ps -a --filter ancestor=alpine' },
          { t: 'warn', text: 'eager_curie  alpine  Exited (0) 2 seconds ago' }] },
        { add: [
          { t: 'cmd', text: 'docker run -d alpine' },
          { t: 'out', text: '9b1d0e7a2c44f3e8…' },
          { t: 'cmd', text: 'docker ps -a --filter ancestor=alpine' },
          { t: 'warn', text: 'jolly_hopper  alpine  Exited (0) 1 second ago' },
          { t: 'warn', text: 'eager_curie  alpine  Exited (0) 9 seconds ago' }] }
      ] },
      { label: 'docker run -it', type: 'terminal', steps: [
        { title: 'host', add: [
          { t: 'cmd', text: 'docker run -it --name box alpine' },
          { t: 'out', text: '/ # ' }] },
        { add: [
          { t: 'out', text: '/ # ps' },
          { t: 'out', text: 'PID   USER   COMMAND' },
          { t: 'ok', text: '    1 root   /bin/sh' },
          { t: 'out', text: '    7 root   ps' }] },
        { add: [
          { t: 'dim', text: '(Ctrl+P, Ctrl+Q: detach)' },
          { t: 'cmd', text: 'docker ps' },
          { t: 'out', text: 'NAMES  IMAGE   STATUS' },
          { t: 'ok', text: 'box    alpine  Up 40 seconds' }] },
        { add: [
          { t: 'cmd', text: 'docker attach box' },
          { t: 'out', text: '/ # exit' },
          { t: 'cmd', text: 'docker ps -a --filter name=box' },
          { t: 'warn', text: 'box  alpine  Exited (0) 1 second ago' }] },
        { add: [
          { t: 'cmd', text: 'docker run -dit --name bg alpine' },
          { t: 'out', text: '5c8e21f09ad3b7e6…' },
          { t: 'cmd', text: 'docker ps --filter name=bg' },
          { t: 'ok', text: 'bg  alpine  Up 3 seconds' }] }
      ] }
    ],
    captions: [
      'Left: <code>-d</code> starts nginx in the background, prints the container ID and gives the prompt back; right: <code>-it</code> drops you into alpine\'s shell, so the prompt is now <i>inside</i> the container.',
      'Left: <code>docker ps</code> shows <code>web</code> running with nobody attached; right: <code>ps</code> inside shows your shell is <b>PID 1</b>, the process the container lives and dies with.',
      'Left: a detached container still keeps its output, and <code>docker logs</code> reads it any time; right: Ctrl+P then Ctrl+Q detaches you and leaves the shell, and the container, running.',
      'Left: plain <code>docker run alpine</code> starts a shell with no terminal, it reads end-of-input and exits 0 at once; right: re-attach and type <code>exit</code>, PID 1 ends, so the container is exited too.',
      'Left: <code>-d</code> does not keep alpine alive, it still exits at once; right: <code>-dit</code> gives the shell a terminal to wait on <i>and</i> runs it in the background, so it stays up (output is illustrative).'
    ]
  },

  code: [
    { label: 'Background service', lang: 'sh', src: `
docker run -d --name web -p 8080:80 nginx   # start in the background, print the ID
docker logs -f web                          # watch its output; Ctrl+C stops watching, not nginx
docker exec -it web sh                      # open a second shell inside the running container
docker stop web                             # stop it when you are done` },
    { label: 'Interactive shell', lang: 'sh', src: `
docker run -it --rm alpine                  # shell inside alpine; removed when you exit
docker run -it --name box alpine            # same, but kept after exit
#   Ctrl+P, Ctrl+Q                          # detach, shell keeps running
docker attach box                           # back into the same shell (PID 1)
docker run -dit --name bg alpine            # shell that waits in the background
docker run alpine echo hi                   # no -it needed: a command that just runs and ends` }
  ],

  tips: [
    'Servers get <code>-d</code>. <b>Why</b> your terminal is free again and Ctrl+C no longer takes your web server down with it, and the output is still there in <code>docker logs</code>.',
    '<code>-it</code> is two flags: <code>-i</code> keeps stdin open, <code>-t</code> gives the container a terminal. <b>Why</b> with only <code>-t</code> you see a prompt you cannot type into; with only <code>-i</code> you can type but get no prompt or line editing.',
    'Leave an <code>-it</code> session with Ctrl+P then Ctrl+Q, not <code>exit</code>. <b>Why</b> <code>exit</code> (or Ctrl+D) ends the shell, the shell is PID 1, so the whole container stops.',
    'Use <code>docker exec -it NAME sh</code> to look inside a running container. <b>Why</b> it starts a <i>new</i> shell beside the app, so leaving it with <code>exit</code> does not stop anything.',
    'Throwaway shells get <code>--rm</code>: <code>docker run -it --rm alpine</code>. <b>Why</b> otherwise every quick experiment leaves an exited container behind, holding disk and a name.',
    'Without <code>-d</code> your terminal is attached to the app, and Ctrl+C sends it SIGINT. <b>Why</b> that is handy for a quick test, but it means the app stops when you stop watching.'
  ],

  commands: [
    { cmd: 'docker run -d --name web -p 8080:80 nginx', why: 'The normal way to start a long-running service: background, named and reachable on port 8080.' },
    { cmd: 'docker logs -f web', why: 'See what a detached container is printing, live. Ctrl+C ends the follow, the container keeps running.' },
    { cmd: 'docker exec -it web sh', why: 'Get a shell inside a container that is already running, without restarting it.' },
    { cmd: 'docker attach box', why: 'Reconnect your terminal to the main process of a container you detached from. Careful: <code>exit</code> or Ctrl+C here can stop it.' }
  ],

  gotcha: '<code>docker run -d alpine</code> and then "why is it exited?". <code>-d</code> only frees your terminal; a container lives exactly as long as its main process. alpine\'s main process is a shell, and a shell with no terminal exits straight away, background or not. Give it a terminal (<code>-dit</code>) or a long-running command (<code>alpine sleep 300</code>).',

  quiz: [
    { q: 'You run <code>docker run alpine</code>. It returns at once and <code>docker ps</code> is empty. Why?',
      options: ['The alpine image is broken', 'Its shell had no terminal, read end-of-input and exited 0', 'Containers need <code>-d</code> to start', 'Docker deletes containers with no name'],
      answer: 1, why: 'alpine\'s default command is <code>/bin/sh</code>. Without <code>-it</code> there is no terminal and no input, so the shell exits with code 0 and the container is <b>exited</b>. <code>docker ps -a</code> still lists it.' },
    { q: 'You are in a shell from <code>docker run -it --name box alpine</code>. How do you get back to your host and leave the container running?',
      options: ['Type <code>exit</code>', 'Press Ctrl+C', 'Press Ctrl+D', 'Press Ctrl+P, then Ctrl+Q'],
      answer: 3, why: 'Ctrl+P Ctrl+Q is the detach sequence for containers started with <code>-i</code> and <code>-t</code>. <code>exit</code> and Ctrl+D end the shell, which is PID 1, so the container stops.' },
    { q: 'What does <code>-d</code> actually change?',
      options: ['It restarts the container if it crashes', 'It deletes the container when it exits', 'It only frees your terminal; the container still stops when its main process ends', 'It gives the container a terminal'],
      answer: 2, why: '<code>-d</code> runs the container in the background and prints its ID. Restarts come from <code>--restart</code>, auto-removal from <code>--rm</code>, and a terminal from <code>-t</code>.' }
  ]
});
