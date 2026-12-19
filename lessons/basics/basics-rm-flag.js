(function () {
  // closure flag: has a --rm run happened yet (for the "it's not in ps -a" mission)
  let rmRan = false;
  const chip = (k, at, note) => ({ k, name: k, at, note });
  const ps = (v, tone) => ({ label: 'docker ps -a', value: v, tone });

  DKG.lesson({
    id: 'basics-rm-flag',

    lead: 'A container that finishes does not disappear: it waits in <b>exited</b> until you remove it. <code>--rm</code> tells Docker to delete it for you the moment it exits.',
    why: 'Every quick <code>docker run</code> without <code>--rm</code> leaves a stopped container behind. They pile up by the dozen, each holding disk and its name, and <code>docker ps -a</code> turns into a wall of junk that hides the one container you care about.',

    visual: {
      interval: 2000,
      lanes: [
        { label: 'without --rm', type: 'lifecycle', steps: [
          { cmd: 'docker run alpine echo hello', hot: 'run', containers: [chip('4e1a', 'running', 'hello')], meters: [ps(1)] },
          { cmd: '# echo is done: exit code 0', hot: null, containers: [chip('4e1a', 'exited', 'exit 0')], meters: [ps(1, 'warn')] },
          { cmd: 'docker run alpine echo hello   # twice more', hot: 'run', containers: [chip('4e1a', 'exited', 'exit 0'), chip('b2f7', 'exited', 'exit 0'), chip('c90e', 'exited', 'exit 0')], meters: [ps(3, 'bad')] },
          { cmd: 'docker container prune', hot: 'rm', containers: [chip('4e1a', 'removed', 'gone'), chip('b2f7', 'removed', 'gone'), chip('c90e', 'removed', 'gone')], meters: [ps(0, 'good')] },
          { cmd: 'docker run -d --name web nginx', hot: 'run', containers: [chip('web', 'running')], meters: [ps(1)] },
          { cmd: 'docker stop web', hot: 'stop', containers: [chip('web', 'exited', 'exit 0')], meters: [ps(1), { label: 'docker logs web', value: 'works', tone: 'good' }] }
        ] },
        { label: 'with --rm', type: 'lifecycle', steps: [
          { cmd: 'docker run --rm alpine echo hello', hot: 'run', containers: [chip('8d3c', 'running', 'hello')], meters: [ps(1)] },
          { cmd: '# echo is done: exit code 0', hot: null, containers: [chip('8d3c', 'removed', 'auto-removed')], meters: [ps(0, 'good')] },
          { cmd: 'docker run --rm alpine echo hello   # twice more', hot: null, containers: [chip('f1a2', 'removed', 'auto-removed')], meters: [ps(0, 'good')] },
          { cmd: 'docker ps -a   # nothing to prune', hot: null, containers: [], meters: [ps(0, 'good')] },
          { cmd: 'docker run -d --rm --name web nginx', hot: 'run', containers: [chip('web', 'running')], meters: [ps(1)] },
          { cmd: 'docker stop web', hot: null, containers: [chip('web', 'removed', 'gone')], meters: [ps(0), { label: 'docker logs web', value: 'No such container', tone: 'bad' }] }
        ] }
      ],
      captions: [
        'Both lanes run a one-off <code>echo</code> in <code>alpine</code>, which prints "hello" and is done.',
        'Without <code>--rm</code> the finished container waits in <b>exited</b>; with <code>--rm</code> Docker deletes it as soon as it exits.',
        'Two more runs: the left lane now has three stopped containers to clean up, the right lane still has none.',
        'Without <code>--rm</code> you clean up by hand with <code>docker container prune</code>; with it there is nothing left to prune.',
        'A background web server works the same way: <code>-d --rm</code> marks it for removal whenever it stops.',
        'The trade-off on <code>docker stop</code>: without <code>--rm</code> its logs and exit code stay readable, with <code>--rm</code> they are deleted along with the container.'
      ]
    },

    code: [
      { label: 'Without --rm', lang: 'sh', src: `
docker run alpine echo hello      # prints hello, then waits in "exited"
docker run alpine echo hello      # one more leftover
docker ps -a                      # both are still listed
docker container prune            # clean up all stopped containers (asks first)` },
      { label: 'With --rm', lang: 'sh', src: `
docker run --rm alpine echo hello            # prints hello, then deleted
docker run --rm -it alpine sh                # throwaway shell, gone on exit
docker run -d --rm --name web nginx          # deleted when it stops
docker stop web                              # stopped AND removed
docker ps -a                                 # nothing left behind` }
    ],

    tips: [
      'Use <code>--rm</code> for every one-off command: a quick shell, a test, a CLI tool such as <code>docker run --rm alpine ping -c 3 1.1.1.1</code>. <b>Why</b> you never have to clean them up, so <code>docker ps -a</code> shows only containers you actually keep.',
      'Leave <code>--rm</code> off while you debug a container that crashes. <b>Why</b> with <code>--rm</code> it is deleted the instant it exits, taking its logs and exit code with it, so <code>docker logs</code> answers "No such container".',
      '<code>--rm</code> also deletes the container\'s <b>anonymous</b> volumes, but never named ones. <b>Why</b> data in an unnamed volume (for example a database image\'s default data folder) is lost with the container; give the volume a name with <code>-v name:/path</code> to keep it.',
      '<code>--rm</code> and <code>--restart</code> cannot be combined: Docker returns an error. <b>Why</b> one says "delete it when it stops", the other "bring it back when it stops". Long-running services get a restart policy, throwaway runs get <code>--rm</code>.',
      'With <code>-d --rm</code>, the container is removed when it exits <b>or when the Docker daemon stops</b>. <b>Why</b> restarting Docker (or Docker Desktop) wipes those containers, so do not use it for anything you expect to find again.',
      'Already have a pile? <code>docker container prune</code> deletes every stopped container at once. <b>Why</b> faster than <code>docker rm</code> one by one, and it never touches running containers.'
    ],

    commands: [
      { cmd: 'docker run --rm -it alpine sh', why: 'A throwaway shell for poking around. Type <code>exit</code> and the container is gone.' },
      { cmd: 'docker ps -a --filter status=exited', why: 'Lists only stopped containers, so you see the leftovers before you delete them.' },
      { cmd: 'docker container prune --filter "until=24h"', why: 'Removes only stopped containers created more than a day ago, so today\'s crash stays around for debugging.' },
      { cmd: 'docker rm -v old_job', why: 'Removes one stopped container plus its anonymous volumes, the same clean-up <code>--rm</code> would have done.' }
    ],

    gotcha: 'Adding <code>--rm</code> to a container that fails at startup and then wondering why <code>docker ps -a</code> and <code>docker logs</code> show nothing. It crashed and was deleted in the same second. Run it once without <code>--rm</code> (or attached, without <code>-d</code>, so the error prints to your terminal), read the error, then put <code>--rm</code> back.',

    quiz: [
      { q: 'You ran <code>docker run --rm alpine echo hi</code>. What does <code>docker ps -a</code> show for it afterwards?',
        options: ['An exited container with exit code 0', 'A running container', 'Nothing: it was removed when it exited', 'A paused container'],
        answer: 2, why: '<code>--rm</code> deletes the container as soon as its process ends, so it is not listed even with <code>-a</code>.' },
      { q: 'What happens with <code>docker run -d --rm --restart always nginx</code>?',
        options: ['It restarts forever and is removed on stop', 'Docker refuses: <code>--rm</code> and <code>--restart</code> conflict', '<code>--restart</code> wins and <code>--rm</code> is ignored', '<code>--rm</code> wins and <code>--restart</code> is ignored'],
        answer: 1, why: 'The two flags contradict each other (delete on exit vs restart on exit), so combining them is an error. Pick one per container.' },
      { q: 'A <code>--rm</code> container keeps crashing at startup. Why is <code>docker logs</code> no help?',
        options: ['Logs are disabled for alpine', 'You need <code>docker logs -a</code>', 'Crashed containers never write logs', 'The container, and its logs, were deleted when it exited'],
        answer: 3, why: 'Logs belong to the container. With <code>--rm</code> it is removed on exit, so its logs and exit code go too. Drop <code>--rm</code> while debugging.' }
    ],

    sandbox: {
      title: 'Try it: leftovers vs --rm',
      images: ['alpine:latest', 'nginx:latest'],
      suggest: ['docker ps -a', 'docker images', 'help'],
      missions: [
        { text: 'Run a one-off <code>echo hello</code> in <code>alpine</code>, <b>without</b> <code>--rm</code>.', hint: 'docker run alpine echo hello',
          test: (e) => e.ok && e.verb === 'run' && !e.opts.rm && /^alpine/.test(e.args[0] || '') && e.args[1] === 'echo' },
        { text: 'Run it twice more, so there are three leftover alpine containers.', hint: 'docker run alpine echo hello',
          test: (e) => e.ok && e.verb === 'run' && e.sb.containers.filter((c) => !c.rm && /^alpine/.test(c.image)).length >= 3 },
        { text: 'List every container and see the pile in <b>exited</b>.', hint: 'docker ps -a',
          test: (e) => e.ok && e.verb === 'ps' && e.opts.a && e.sb.containers.some((c) => c.status === 'exited' && !c.rm) },
        { text: 'Now run the same <code>echo</code> <b>with</b> <code>--rm</code>.', hint: 'docker run --rm alpine echo hello',
          test: (e) => e.ok && e.verb === 'run' && e.opts.rm && /^alpine/.test(e.args[0] || '') },
        { text: 'Check <code>docker ps -a</code> again: the <code>--rm</code> container is not in the list.', hint: 'docker ps -a',
          test: (e) => { if (e.ok && e.verb === 'run' && e.opts.rm) rmRan = true; return rmRan && e.ok && e.verb === 'ps' && e.opts.a && !e.sb.containers.some((c) => c.rm && /^alpine/.test(c.image)); } },
        { text: 'Run <code>nginx</code> in the background with <code>--rm</code> and the name <code>web</code>.', hint: 'docker run -d --rm --name web nginx',
          test: (e) => e.ok && e.verb === 'run' && e.opts.d && e.opts.rm && e.opts.name === 'web' },
        { text: 'Stop <code>web</code> and watch it go straight to removed.', hint: 'docker stop web',
          test: (e) => e.ok && (e.verb === 'stop' || e.verb === 'kill') && e.args.includes('web') && !e.sb.find('web') },
        { text: 'Try to read <code>web</code>\'s logs. They went with the container.', hint: 'docker logs web',
          test: (e) => !e.ok && e.verb === 'logs' && e.args.includes('web') },
        { text: 'Clean up the leftover alpine containers in one command.', hint: 'docker container prune',
          test: (e) => e.ok && e.verb === 'container-prune' },
        { text: 'Prove the slate is clean: <code>docker ps -a</code> lists nothing.', hint: 'docker ps -a',
          test: (e) => e.ok && e.verb === 'ps' && e.opts.a && e.sb.containers.length === 0 }
      ]
    }
  });
})();
