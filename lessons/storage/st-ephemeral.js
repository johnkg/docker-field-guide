DKG.lesson({
  id: 'st-ephemeral',

  lead: 'Every container gets its own thin <b>writable layer</b> on top of the image. Files the container writes land there. <code>docker stop</code> keeps them, but <code>docker rm</code> deletes the layer and every file in it. A new container starts again from the clean image.',
  why: 'Uploads, a SQLite file or a config change made inside a container live only as long as that container does. You will remove it sooner or later: to update the image, to change a setting, or when <code>docker compose up</code> recreates it. The data goes with it, with no warning and no undo. That is why volumes exist.',

  visual: {
    interval: 2200,
    lanes: [
      { label: 'stop, then start', type: 'mounts', steps: [
        { container: { name: 'web', s: 'running' }, rw: [], mounts: [],
          note: '<code>docker run -d --name web nginx</code>' },
        { rw: [{ name: 'hello.txt', s: 'new' }],
          note: '<code>docker exec web sh -c "echo hi > /usr/share/nginx/html/hello.txt"</code>' },
        { container: { name: 'web', s: 'stopped' }, rw: ['hello.txt'],
          meters: [{ label: 'hello.txt', value: 'kept', tone: 'good' }],
          note: '<code>docker stop web</code>' },
        { container: { name: 'web', s: 'running' }, rw: ['hello.txt'],
          meters: [{ label: 'hello.txt', value: 'still there', tone: 'good' }],
          note: '<code>docker start web</code>: same container, same writable layer.' },
        { container: { name: 'web', s: 'removed' }, rw: [],
          meters: [{ label: 'hello.txt', value: 'deleted', tone: 'bad' }],
          note: 'New nginx version out: <code>docker rm -f web</code> to recreate it.' }
      ] },
      { label: 'rm, then run again', type: 'mounts', steps: [
        { container: { name: 'web', s: 'running' }, rw: [], mounts: [],
          note: '<code>docker run -d --name web nginx</code>' },
        { rw: [{ name: 'hello.txt', s: 'new' }],
          note: '<code>docker exec web sh -c "echo hi > /usr/share/nginx/html/hello.txt"</code>' },
        { container: { name: 'web', s: 'removed' }, rw: [],
          meters: [{ label: 'hello.txt', value: 'deleted', tone: 'bad' }],
          note: '<code>docker rm -f web</code>' },
        { container: { name: 'web', s: 'running' }, rw: [],
          meters: [{ label: 'hello.txt', value: 'gone for good', tone: 'bad' }],
          note: '<code>docker run -d --name web nginx</code>: a fresh copy of the image.' },
        { container: { name: 'web', s: 'running' }, rw: [],
          mounts: [{ k: 'v', type: 'volume', target: '/usr/share/nginx/html', source: 'webdata', files: ['50x.html', 'index.html', { name: 'hello.txt', s: 'new' }], s: 'hot' }],
          meters: [{ label: 'hello.txt', value: 'outside the container', tone: 'good' }],
          note: '<code>docker run -d --name web -v webdata:/usr/share/nginx/html nginx</code>' }
      ] }
    ],
    captions: [
      'Two identical nginx containers; each starts with an empty writable layer on top of the read-only image.',
      'Writing a file inside the container puts it in that container\'s writable layer, and nowhere else.',
      '<code>docker stop</code> only halts the process, so the file is kept; <code>docker rm</code> deletes the container together with its writable layer.',
      '<code>docker start</code> brings back the same container with its file, while <code>docker run</code> makes a new container from the clean image, without it.',
      'Any recreate (new image, changed config) removes the file on the left too; on the right, a volume keeps writes outside the container.'
    ]
  },

  code: [
    { label: 'Lost on rm', lang: 'sh', src: `
docker run -d --name web nginx
docker exec web sh -c "echo hi > /usr/share/nginx/html/hello.txt"

docker diff web           # A /usr/share/nginx/html/hello.txt  (A = added)
docker stop web
docker start web          # hello.txt is still there: same container

docker rm -f web          # container AND its writable layer are deleted
docker run -d --name web nginx
docker exec web ls /usr/share/nginx/html
# 50x.html  index.html     <- hello.txt is gone (output illustrative)` },
    { label: 'Kept in a volume', lang: 'sh', src: `
# Write to a mounted path instead of the writable layer
docker run -d --name web -v webdata:/usr/share/nginx/html nginx
docker exec web sh -c "echo hi > /usr/share/nginx/html/hello.txt"

docker rm -f web          # deletes the container, not the volume
docker run -d --name web -v webdata:/usr/share/nginx/html nginx
docker exec web ls /usr/share/nginx/html
# 50x.html  hello.txt  index.html   (output illustrative)` }
  ],

  tips: [
    'Treat the writable layer as scratch space: temp files and caches only. <b>Why</b> anything there is deleted the next time the container is removed or recreated, which happens on every image update.',
    'Run <code>docker diff &lt;container&gt;</code> before you remove a container you have been working in. <b>Why</b> it lists every file added (<code>A</code>), changed (<code>C</code>) or deleted (<code>D</code>) since it was created, so you see exactly what you would lose.',
    'Rescue a file with <code>docker cp web:/usr/share/nginx/html/hello.txt ./</code>. <b>Why</b> it copies out of a running or stopped container, so it is your last chance before <code>docker rm</code>.',
    'Don\'t use <code>docker commit</code> to "save" a container\'s data into an image. <b>Why</b> the data gets frozen into an image nobody can rebuild from a Dockerfile, and new writes still go to the next container\'s writable layer. Use a volume.',
    'Check <code>docker ps -s</code> now and then. <b>Why</b> the <code>SIZE</code> column is the writable layer; if it keeps growing, the app is storing data (or logs) that will vanish on the next recreate.',
    'Keep write-heavy data such as databases on a volume, not in the writable layer. <b>Why</b> the docs note that writes through the storage driver are slower than a volume\'s native filesystem, so the database is slower <i>and</i> at risk.'
  ],

  commands: [
    { cmd: 'docker diff web', why: 'Shows what the container wrote since it was created. Everything listed lives in the writable layer and dies with <code>docker rm</code>.' },
    { cmd: 'docker ps -s', why: 'Adds a <code>SIZE</code> column: how much data each container keeps in its writable layer.' },
    { cmd: 'docker cp web:/usr/share/nginx/html/hello.txt ./', why: 'Copies a file out of a container to your machine. It works on stopped containers too, so you can save data before removing one.' },
    { cmd: 'docker rm -f web', why: 'Stops and deletes the container and its writable layer. There is no undo, so check <code>docker diff</code> first.' }
  ],

  gotcha: 'It works for weeks: <code>docker stop</code> and <code>docker start</code> keep every file, so the app\'s uploads seem safe. Then you pull a new image (or edit <code>compose.yaml</code>) and run <code>docker compose up -d</code>. Compose removes the old container and creates a new one, and every upload is gone. Some images, like <code>postgres</code>, declare a <code>VOLUME</code>, so Docker quietly puts the data in an unnamed (anonymous) volume. It survives <code>docker rm</code>, but a new <code>docker run</code> won\'t reuse it, and <code>docker rm -v</code> or <code>--rm</code> deletes it. Give it a name: <a href="#/lesson/st-volume-vs-bind">Volume vs bind mount</a>.',

  quiz: [
    { q: 'You write <code>notes.txt</code> inside a container, then run <code>docker stop app</code> and <code>docker start app</code>. Where is <code>notes.txt</code>?',
      options: ['Deleted by <code>docker stop</code>', 'Moved to a volume automatically', 'Still in the container\'s writable layer', 'Back in the image'],
      answer: 2, why: 'Stopping only ends the process. The container and its writable layer stay on disk until <code>docker rm</code>, so <code>docker start</code> finds the file where you left it.' },
    { q: 'Before removing a container, which command lists the files it added or changed?',
      options: ['<code>docker diff app</code>', '<code>docker logs app</code>', '<code>docker image history app</code>', '<code>docker ps -a</code>'],
      answer: 0, why: '<code>docker diff</code> lists changes to the container\'s filesystem since it was created (A added, C changed, D deleted). Those are the files the writable layer holds.' },
    { q: 'An app saves uploads to <code>/app/uploads</code> with no volume. You bump the image tag in <code>compose.yaml</code> and run <code>docker compose up -d</code>. What happens to the uploads?',
      options: ['They are copied into the new container', 'They are kept, because Compose only restarts containers', 'They move into the new image', 'They are lost, because Compose recreates the container'],
      answer: 3, why: 'A changed image means Compose removes the old container and creates a new one. The old writable layer, and every upload in it, is deleted. Mount a volume at <code>/app/uploads</code>.' }
  ]
});
