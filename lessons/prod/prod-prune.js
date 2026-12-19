DKG.lesson({
  id: 'prod-prune',

  lead: '<code>docker system df</code> shows what is eating your disk: images, containers, volumes and build cache. Each <code>prune</code> command then deletes one kind of leftover, and it pays to know exactly which kind before you press <b>y</b>.',
  why: 'Docker cleans up very little on its own. Every rebuild of the same tag leaves the old image behind as <code>&lt;none&gt;:&lt;none&gt;</code>, every finished container keeps its writable layer, and the build cache grows until BuildKit\'s garbage collector hits its limit (20 GB by default on Docker Desktop). Weeks later the disk is full and builds fail with "no space left on device". Pruning fixes it, but the bigger flags (<code>-a</code>, <code>--volumes</code>) also delete images you still want and volumes that may hold data.',

  visual: {
    interval: 2300,
    steps: [
      { title: 'docker build -t shop .', changed: '', foot: 'images 231 MB · build cache 192 MB', layers: [
          { k: 'base', ins: 'FROM node:22-slim', size: '200 MB', s: 'done', note: 'shared' },
          { k: 'deps', ins: 'RUN npm ci', size: '19 MB', s: 'done', note: 'shared' },
          { k: 'b1', ins: 'COPY . .   (build 1)', size: '12 MB', s: 'done', note: 'shop:latest' },
          { k: 'cache', ins: '# build cache', size: '192 MB', s: 'cached', note: 'build cache' }],
        meters: [{ label: 'disk used', value: '423 MB' }],
        caption: 'The first build of <code>shop</code> writes the shared base layers, one small code layer, and build cache that makes the next build fast.' },
      { title: 'docker build -t shop .  ×2 more', changed: 'src/app.js', foot: 'images 255 MB · build cache 216 MB · 1 stopped container', layers: [
          { k: 'base', ins: 'FROM node:22-slim', size: '200 MB', s: 'done', note: 'shared' },
          { k: 'deps', ins: 'RUN npm ci', size: '19 MB', s: 'done', note: 'shared' },
          { k: 'b1', ins: 'COPY . .   (build 1)', size: '12 MB', s: 'dim', note: '<none> dangling' },
          { k: 'b2', ins: 'COPY . .   (build 2)', size: '12 MB', s: 'dim', note: '<none> dangling' },
          { k: 'b3', ins: 'COPY . .   (build 3)', size: '12 MB', s: 'done', note: 'shop:latest' },
          { k: 'ctr', ins: '# stopped container: test-run', size: '48 kB', s: 'rw', note: 'exited' },
          { k: 'cache', ins: '# build cache', size: '216 MB', s: 'cached', note: 'build cache' }],
        meters: [{ label: 'disk used', value: '471 MB', tone: 'warn' }, { label: 'dangling images', value: 2, tone: 'bad' }],
        caption: 'Each rebuild moves the <code>shop:latest</code> tag to the new image, and the old ones stay on disk as nameless, dangling <code>&lt;none&gt;:&lt;none&gt;</code> images.' },
      { title: 'docker system df', changed: '', foot: 'TYPE · TOTAL · ACTIVE · SIZE · RECLAIMABLE', layers: [
          { k: 'base', ins: 'FROM node:22-slim', size: '200 MB', s: 'done', note: 'reclaimable' },
          { k: 'deps', ins: 'RUN npm ci', size: '19 MB', s: 'done', note: 'reclaimable' },
          { k: 'b1', ins: 'COPY . .   (build 1)', size: '12 MB', s: 'dim', note: '<none> dangling' },
          { k: 'b2', ins: 'COPY . .   (build 2)', size: '12 MB', s: 'dim', note: '<none> dangling' },
          { k: 'b3', ins: 'COPY . .   (build 3)', size: '12 MB', s: 'done', note: 'reclaimable' },
          { k: 'ctr', ins: '# stopped container: test-run', size: '48 kB', s: 'rw', note: 'reclaimable' },
          { k: 'cache', ins: '# build cache', size: '216 MB', s: 'cached', note: 'reclaimable' }],
        meters: [{ label: 'Images reclaimable', value: '255 MB (100%)', tone: 'warn' }, { label: 'Build Cache reclaimable', value: '216 MB', tone: 'warn' }],
        caption: '<code>docker system df</code> adds it up per type, and RECLAIMABLE counts every image no container uses, so it includes <code>shop:latest</code>, not just the dangling ones.' },
      { title: 'docker image prune && docker container prune', changed: '', foot: 'images 231 MB · build cache 216 MB', layers: [
          { k: 'base', ins: 'FROM node:22-slim', size: '200 MB', s: 'done', note: 'shared' },
          { k: 'deps', ins: 'RUN npm ci', size: '19 MB', s: 'done', note: 'shared' },
          { k: 'b3', ins: 'COPY . .   (build 3)', size: '12 MB', s: 'done', note: 'shop:latest' },
          { k: 'cache', ins: '# build cache', size: '216 MB', s: 'cached', note: 'build cache' }],
        meters: [{ label: 'disk used', value: '447 MB', tone: 'warn' }, { label: 'dangling images', value: 0, tone: 'good' }],
        caption: '<code>image prune</code> drops the two dangling images but frees only their own 12 MB code layers, because <code>shop:latest</code> still shares the base, and <code>container prune</code> drops the stopped container.' },
      { title: 'docker builder prune', changed: '', foot: 'images 231 MB · build cache 0 B', layers: [
          { k: 'base', ins: 'FROM node:22-slim', size: '200 MB', s: 'done', note: 'shared' },
          { k: 'deps', ins: 'RUN npm ci', size: '19 MB', s: 'done', note: 'shared' },
          { k: 'b3', ins: 'COPY . .   (build 3)', size: '12 MB', s: 'done', note: 'shop:latest' }],
        meters: [{ label: 'disk used', value: '231 MB', tone: 'good' }, { label: 'next build', value: 'cold, slower', tone: 'warn' }],
        caption: '<code>builder prune</code> clears the unused build cache (here, all of it), which is often the biggest win, paid for with a slower next build.' },
      { title: 'docker image prune -a', changed: '', foot: 'images 0 B · build cache 0 B', layers: [],
        meters: [{ label: 'disk used', value: '0 B', tone: 'good' }, { label: 'shop:latest', value: 'deleted', tone: 'bad' }],
        caption: '<code>image prune -a</code> deletes every image no container uses, including the <code>shop:latest</code> you were about to run, so the next run has to rebuild from scratch.' }
    ]
  },

  sandbox: {
    title: 'Try it: clean up a cluttered disk',
    images: ['redis:latest'],
    setup: [
      'docker build -t shop .',
      'docker run -d --name shop-v1 shop',
      'docker stop shop-v1',
      'docker build -t shop .',
      'docker build -t shop .',
      'docker run -d --name web -p 8080:3000 shop'
    ],
    suggest: ['docker system df', 'docker images', 'docker ps -a', 'help'],
    missions: [
      { text: 'Somebody built <code>shop</code> a few times, tried an old version, and pulled <code>redis</code> for later. See what is using the disk, per type.', hint: 'docker system df',
        test: (e) => e.ok && e.verb === 'df' },
      { text: 'List <i>all</i> images: plain <code>docker images</code> hides dangling ones. Spot the <code>&lt;none&gt;</code> rows: old builds of <code>shop</code> that lost their name.', hint: 'docker images -a',
        test: (e) => e.ok && e.verb === 'images' },
      { text: 'Delete the dangling images with the safe prune (no <code>-a</code>). Check the shelf: one <code>&lt;none&gt;</code> survives, because a stopped container still uses it.', hint: 'docker image prune',
        test: (e) => e.ok && e.verb === 'image-prune' && !e.opts.a },
      { text: 'Remove every stopped container in one go. That frees the old <code>shop-v1</code> and the image it was holding.', hint: 'docker container prune',
        test: (e) => e.ok && e.verb === 'container-prune' },
      { text: 'Run the safe image prune again until no <code>&lt;none&gt;</code> image is left.', hint: 'docker image prune -f',
        test: (e) => e.ok && e.verb === 'image-prune' && !e.opts.a && !e.sb.images.some((i) => i.dangling) },
      { text: 'Prune the build cache. Compare the reclaimed space with what the image prunes freed.', hint: 'docker builder prune',
        test: (e) => e.ok && e.verb === 'builder-prune' && e.sb.buildCache === 0 },
      { text: 'See what <code>-a</code> adds: it deletes every image no container uses. Watch <code>redis:latest</code> leave the shelf, while <code>shop:latest</code> stays only because <code>web</code> runs it.', hint: 'docker image prune -a',
        test: (e) => e.ok && e.verb === 'image-prune' && e.opts.a },
      { text: 'Pay the price of <code>-a</code>: download <code>redis</code> again.', hint: 'docker pull redis',
        test: (e) => e.ok && e.verb === 'pull' && /^redis/.test(e.args[0] || '') },
      { text: 'Edit-and-rebuild once more: build <code>shop</code> again. The old image goes <code>&lt;none&gt;</code>, but <code>web</code> keeps running it.', hint: 'docker build -t shop .',
        test: (e) => e.ok && e.verb === 'build' },
      { text: 'Use the everyday one-shot: stopped containers, dangling images and build cache, without the prompt and <b>without</b> <code>-a</code> or <code>--volumes</code>.', hint: 'docker system prune -f',
        test: (e) => e.ok && e.verb === 'system-prune' && e.opts.f && !e.opts.a && !e.opts.volumes }
    ]
  },

  code: [
    { label: 'Look first', lang: 'sh', src: `
docker system df                            # size and RECLAIMABLE per type
docker system df -v                         # the same, one line per image, container, volume, cache record
docker images --filter dangling=true        # only the <none>:<none> leftovers (plain docker images hides them)
docker ps -a --filter status=exited         # stopped containers still holding disk` },
    { label: 'Safe cleanup', lang: 'sh', src: `
docker container prune                      # stopped containers
docker image prune                          # dangling images only
docker builder prune                        # dangling build cache; -a for all unused (next build is slower)

# or all three (plus unused networks) in one go
docker system prune

# keep anything from the last day
docker image prune --filter "until=24h"
docker builder prune --filter until=24h` },
    { label: 'Deep clean (careful)', lang: 'sh', src: `
# every image no container uses, tagged or not: you will re-pull and rebuild
docker image prune -a

# everything above + unused images + all build cache
docker system prune -a

# ...and anonymous volumes no container uses: data in them is gone for good
docker system prune -a --volumes` }
  ],

  tips: [
    'Start every cleanup with <code>docker system df</code>. <b>Why</b> it tells you which type is big (often the build cache), so you prune that one instead of wiping images you still use.',
    'A <b>dangling</b> image is one with no tag that no container uses: the old copy left behind when you rebuild a tag. <b>Why</b> nothing can refer to it by name any more, so <code>docker image prune</code> can delete it without breaking anything.',
    'Pruning a dangling image often frees much less than its listed SIZE. <b>Why</b> it shares its base layers with the newer build; only its own layers are deleted, the shared ones stay as long as any image uses them.',
    '<code>docker image prune -a</code> deletes every image no container uses, including base images and tools you pulled on purpose. <b>Why</b> the next <code>run</code> or <code>build</code> has to download them again: slow, metered, or impossible offline.',
    '<code>docker builder prune</code> clears dangling build cache (<code>-a</code>: all unused cache). Add <code>--filter until=24h</code> to keep what was used in the last day. <b>Why</b> without cache the next build re-runs <code>npm ci</code> and every other step from scratch.',
    'On <code>image</code>, <code>container</code> and <code>system prune</code>, <code>--filter "until=24h"</code> only removes things <i>created</i> more than 24 hours ago. <b>Why</b> it leaves today\'s experiments alone, which makes it a safe line for a nightly cron job.',
    '<code>--volumes</code> on <code>system prune</code> removes only <b>anonymous</b> volumes no container uses; named ones need <code>docker volume prune -a</code>. <b>Why</b> volumes are where databases keep their data, so Docker never deletes them unless you ask. (Deleting a compose project\'s volumes with <code>docker compose down -v</code> is its own lesson.)',
    'On Docker Desktop, images, containers and volumes live inside one virtual disk file. <b>Why</b> <code>system df</code> measures inside that file; after a prune the file on your host can take a few minutes to shrink, and some tools show its maximum size instead of its real size.'
  ],

  commands: [
    { cmd: 'docker system df', why: 'One table: how much images, containers, volumes and build cache use, and how much of it is RECLAIMABLE.' },
    { cmd: 'docker images --filter dangling=true', why: 'Lists only the <code>&lt;none&gt;:&lt;none&gt;</code> leftovers, so you see what <code>docker image prune</code> will delete before you run it.' },
    { cmd: 'docker image prune', why: 'Deletes dangling images only. Safe: nothing that has a name or is used by a container.' },
    { cmd: 'docker container prune --filter "until=24h"', why: 'Deletes stopped containers older than a day, together with any files written inside them.' },
    { cmd: 'docker builder prune', why: 'Frees dangling build cache (add <code>-a</code> for all unused cache), usually the biggest item. The price is one slow, cold build.' },
    { cmd: 'docker system prune -f', why: 'Stopped containers, unused networks, dangling images and unused build cache in one go, no prompt. Leaves tagged images and all volumes alone.' }
  ],

  gotcha: 'Pasting <code>docker system prune -a --volumes -f</code> from a forum to "free some space". It removes stopped containers first, so the images and anonymous volumes they used become "unused" a moment later and go too. A database container you stopped last week (the official <code>postgres</code> image stores its data in an anonymous volume unless you pass <code>-v</code>) loses its data, every base image is re-downloaded, and the next build starts with no cache. Run <code>docker system df</code>, then prune only the type that is big.',

  quiz: [
    { q: 'You rebuilt <code>shop</code> three times with <code>-t shop</code>. <code>docker images -a</code> now shows two <code>&lt;none&gt; &lt;none&gt;</code> rows. What are they?',
      options: ['Corrupted builds that failed half-way', 'The older <code>shop</code> images: the tag moved to the newest build and left them nameless (dangling)', 'The build cache, listed as images', 'Stopped containers made from <code>shop</code>'],
      answer: 1, why: 'A tag points at one image. Rebuilding moves it to the new image, and the old one keeps its layers but loses its name. <code>docker image prune</code> removes these once no container uses them.' },
    { q: 'You pulled <code>redis:latest</code> for later and have not run it yet. Which command deletes it?',
      options: ['<code>docker image prune</code>', '<code>docker container prune</code>', '<code>docker builder prune</code>', '<code>docker image prune -a</code>'],
      answer: 3, why: 'Plain <code>image prune</code> only removes dangling images, and <code>redis:latest</code> has a tag. <code>-a</code> removes every image no container uses, tagged or not, so you would have to pull it again.' },
    { q: 'You run <code>docker system prune --volumes</code>. Your named volume <code>pgdata</code> is not used by any container. What happens to it?',
      options: ['It is kept: <code>--volumes</code> only removes anonymous volumes', 'It is deleted, with every other unused volume', 'It is kept only because you did not add <code>-f</code>', 'It is moved to a trash folder you can restore from'],
      answer: 0, why: 'Since named volumes usually hold data on purpose, <code>--volumes</code> only prunes anonymous ones. Deleting unused named volumes takes <code>docker volume prune -a</code>, and there is no undo.' }
  ]
});
