(function () {
  // sample layers and sizes for nginx:latest; illustrative only
  const img = (note) => [
    { k: 1, ins: 'Debian base files', size: '~75 MB', s: '', note },
    { k: 2, ins: 'nginx + its libraries', size: '~115 MB', s: '', note },
    { k: 3, ins: 'config + entrypoint scripts', size: '~10 kB', s: '', note }
  ];
  const rw = (size, note) => ({ k: 9, ins: 'container writable layer', size, s: 'rw', note });
  const shared = { label: 'image copies on disk', value: 1, tone: 'good' };
  const own = (v, tone) => ({ label: 'own changes', value: v, tone });

  DKG.lesson({
    id: 'basics-image-container',

    lead: 'An <b>image</b> is a read-only template: a stack of layers. A <b>container</b> is one running copy of it that adds a thin <b>writable layer</b> on top. One image can back many containers at once.',
    why: 'Mix the two up and you lose work: anything a container writes lives only in its own writable layer, so <code>docker rm</code> deletes it and a fresh container starts clean. It also explains why ten containers from one image do not cost ten times the disk.',

    visual: {
      interval: 2200,
      lanes: [
        { label: 'container web1', type: 'layers', steps: [
          { title: 'nginx:latest (no container yet)', changed: '', foot: 'image only: read-only', layers: img(''), meters: [shared] },
          { title: 'web1', foot: '', layers: img('shared, read-only').concat(rw('0 B')), meters: [shared, own('0 B')] },
          { changed: 'index.html', layers: img('shared, read-only').concat(rw('~2 kB')), meters: [shared, own('~2 kB', 'warn')] },
          { title: 'web1 (removed)', changed: '', foot: 'writable layer deleted with the container', layers: img('still here'), meters: [shared, own('gone', 'bad')] },
          { title: 'web1 (new)', foot: '', layers: img('shared, read-only').concat(rw('0 B', 'fresh, empty')), meters: [shared, own('0 B')] }
        ] },
        { label: 'container web2', type: 'layers', steps: [
          { title: 'nginx:latest (no container yet)', changed: '', foot: 'image only: read-only', layers: img(''), meters: [shared] },
          { title: 'web2', foot: '', layers: img('shared, read-only').concat(rw('0 B')), meters: [shared, own('0 B')] },
          { layers: img('shared, read-only').concat(rw('0 B')), meters: [shared, own('0 B', 'good')] },
          { layers: img('shared, read-only').concat(rw('0 B', 'untouched')), meters: [shared, own('0 B', 'good')] },
          { layers: img('shared, read-only').concat(rw('0 B')), meters: [shared, own('0 B')] }
        ] }
      ],
      captions: [
        '<code>docker pull nginx</code> stores one image: a stack of read-only layers, about 190 MB (sample sizes).',
        '<code>docker run -d --name web1 nginx</code> and again for <code>web2</code>: each container gets its own empty writable layer on top of the same shared image.',
        'Edit <code>index.html</code> inside web1: the file is copied up into web1\'s writable layer, so the image and web2 never see the change.',
        '<code>docker rm -f web1</code> deletes web1 and its writable layer, edit included, while the image and web2 are untouched.',
        'A new <code>docker run --name web1 nginx</code> starts from the image again with an empty writable layer, so the edit is gone for good.'
      ]
    },

    code: [
      { label: 'One image, two containers', lang: 'sh', src: `
docker pull nginx                       # one image, stored once
docker run -d --name web1 nginx         # container 1 on top of it
docker run -d --name web2 nginx         # container 2, same image
docker images                           # the template: still one nginx
docker ps                               # the instances: web1 and web2
docker ps -s                            # SIZE = each container's own writable layer` },
      { label: 'Watch the writable layer', lang: 'sh', src: `
docker exec web1 sh -c 'echo hi > /usr/share/nginx/html/index.html'
docker diff web1                        # C = changed, A = added, D = deleted
docker exec web2 cat /usr/share/nginx/html/index.html   # still the default page
docker rm -f web1                       # writable layer deleted, edit gone
docker run -d --name web1 nginx         # fresh copy of the image again` }
    ],

    tips: [
      'Think <b>class vs object</b>: the image is the class, each container an instance. <b>Why</b> it tells you where a change belongs: fix it in the image (Dockerfile) and every new container gets it; fix it in a container and only that one has it, until it is removed.',
      'Keep data you need in a <b>volume</b> (Storage track), not in the writable layer. <b>Why</b> the writable layer is deleted with the container, so a database there loses everything on the next <code>docker rm</code>.',
      'Use <code>docker diff &lt;container&gt;</code> to see what a container changed. <b>Why</b> it lists every added (A), changed (C) and deleted (D) path, so you spot data that will vanish with the container.',
      'Read <code>docker ps -s</code> carefully: <code>SIZE</code> is the container\'s own data, the <code>virtual</code> number adds the shared image. <b>Why</b> adding up the virtual sizes counts the same image many times and makes disk use look far bigger than it is.',
      '<code>docker rmi</code> refuses to delete an image while a container still uses it, even a stopped one. <b>Why</b> the container\'s files are built on those layers; remove the container first, then <code>docker rmi</code>.'
    ],

    commands: [
      { cmd: 'docker images', why: 'Lists the templates on disk. Pulling or building adds a row here; running a container does not.' },
      { cmd: 'docker ps -a', why: 'Lists the instances, running and stopped. Each row is a separate container with its own writable layer.' },
      { cmd: 'docker diff web1', why: 'Shows every file the container added, changed or deleted since it was created, i.e. what you would lose on <code>docker rm</code>.' },
      { cmd: 'docker ps -s', why: 'Adds a SIZE column: the disk each running container uses on top of its image.' }
    ],

    gotcha: 'Fixing something by hand inside a running container (<code>docker exec</code>, edit a config, install a tool) and thinking it is saved. It lives only in that container\'s writable layer: the next <code>docker rm</code> or a fresh <code>docker run</code> brings back the original. Put the change in the Dockerfile and rebuild, or keep the data in a volume.',

    quiz: [
      { q: 'You start three containers from <code>nginx</code>. Roughly how much disk do the image layers use?',
        options: ['Three times the image size', 'Once the image size, plus each container\'s small writable layer', 'Nothing until a container writes a file', 'Twice the image size'],
        answer: 1, why: 'The read-only image layers are stored once and shared. Each container only adds its own writable layer, which starts at 0 B and grows with what it writes.' },
      { q: 'You edit a file inside container <code>web1</code>. What happens to the image and to <code>web2</code>?',
        options: ['Both get the edit', 'The image changes, web2 gets it on restart', 'The image is rebuilt automatically', 'Nothing: the edit lives only in web1\'s writable layer'],
        answer: 3, why: 'Image layers are read-only. The changed file is copied up into web1\'s own writable layer, so neither the image nor any other container sees it.' },
      { q: 'You run <code>docker rm web1</code> and then <code>docker run --name web1 nginx</code>. Is your earlier edit there?',
        options: ['No: the old writable layer was deleted and the new container starts from the image', 'Yes, because the name is the same', 'Yes, Docker keeps writable layers for a week', 'Only if the container was stopped first'],
        answer: 0, why: 'Removing a container deletes its writable layer. A new container is a fresh copy of the image, whatever its name. Keep data that must survive in a volume.' }
    ]
  });
})();
