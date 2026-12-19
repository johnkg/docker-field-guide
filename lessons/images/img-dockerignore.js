(function () {
  // sample timings and sizes; the build is a rebuild after a code edit, so npm ci is cached in both lanes
  const bar = (k, label, start, end, kind, note) => ({ k, label, start, end, kind, note });

  DKG.lesson({
    id: 'img-dockerignore',

    lead: 'Put a <code>.dockerignore</code> in the root of the build context and list <code>.git</code>, <code>node_modules</code>, <code>.env</code> and build output. <code>COPY . .</code> then copies only your source: a smaller upload, a smaller image and no secrets inside it.',
    why: '<code>COPY . .</code> means "everything in this folder". Without a <code>.dockerignore</code> that includes hundreds of MB of <code>.git</code> history and <code>node_modules</code>, so every build waits on a big transfer and the image bloats. Worse, your <code>.env</code> with real passwords and API keys gets baked into a layer, and anyone who can pull the image can read it.',

    visual: {
      interval: 2200,
      lanes: [
        { label: 'no .dockerignore', type: 'timeline', steps: [
          { total: 40, unit: 's', cursor: 1,
            bars: [bar('ctx', 'send context', 0, 1, 'net', 'everything')],
            meters: [{ label: 'context', value: '…' }, { label: 'image', value: '…' }] },
          { cursor: 18,
            bars: [bar('ctx', 'send context', 0, 18, 'net', '912 MB sent')],
            meters: [{ label: 'context', value: '912 MB', tone: 'bad' }, { label: 'image', value: '…' }] },
          { cursor: 30,
            bars: [bar('ctx', 'send context', 0, 18, 'net', '912 MB sent'),
                   bar('deps', 'RUN npm ci', 18, 19, 'cache', 'cached'),
                   bar('copy', 'COPY . .', 19, 30, 'bad', '.git, .env, node_modules')],
            meters: [{ label: 'context', value: '912 MB', tone: 'bad' }, { label: 'image', value: '1.3 GB', tone: 'bad' }] },
          { cursor: 40,
            bars: [bar('ctx', 'send context', 0, 18, 'net', '912 MB sent'),
                   bar('deps', 'RUN npm ci', 18, 19, 'cache', 'cached'),
                   bar('copy', 'COPY . .', 19, 30, 'bad', '.git, .env, node_modules'),
                   bar('leak', 'cat .env', 30, 31, 'bad', 'API_KEY=sk_live_…')],
            meters: [{ label: 'image', value: '1.3 GB', tone: 'bad' }, { label: 'secrets in image', value: '.env', tone: 'bad' }] }
        ] },
        { label: 'with .dockerignore', type: 'timeline', steps: [
          { total: 40, unit: 's', cursor: 1,
            bars: [bar('ctx', 'send context', 0, 0.3, 'net', 'rules applied')],
            meters: [{ label: 'context', value: '…' }, { label: 'image', value: '…' }] },
          { cursor: 18,
            bars: [bar('ctx', 'send context', 0, 0.3, 'net', '2 MB sent'),
                   bar('deps', 'RUN npm ci', 0.3, 1.3, 'cache', 'cached'),
                   bar('copy', 'COPY . .', 1.3, 2, 'build', 'src only'),
                   bar('done', 'done', 2, 18, 'idle', 'finished at 2 s')],
            meters: [{ label: 'context', value: '2 MB', tone: 'good' }, { label: 'image', value: '410 MB', tone: 'good' }] },
          { cursor: 30,
            bars: [bar('ctx', 'send context', 0, 0.3, 'net', '2 MB sent'),
                   bar('deps', 'RUN npm ci', 0.3, 1.3, 'cache', 'cached'),
                   bar('copy', 'COPY . .', 1.3, 2, 'build', 'src only'),
                   bar('done', 'done', 2, 30, 'idle', 'finished at 2 s')],
            meters: [{ label: 'context', value: '2 MB', tone: 'good' }, { label: 'image', value: '410 MB', tone: 'good' }] },
          { cursor: 40,
            bars: [bar('ctx', 'send context', 0, 0.3, 'net', '2 MB sent'),
                   bar('deps', 'RUN npm ci', 0.3, 1.3, 'cache', 'cached'),
                   bar('copy', 'COPY . .', 1.3, 2, 'build', 'src only'),
                   bar('done', 'done', 2, 30, 'idle', 'finished at 2 s'),
                   bar('leak', 'cat .env', 30, 31, 'run', 'No such file')],
            meters: [{ label: 'image', value: '410 MB', tone: 'good' }, { label: 'secrets in image', value: 'none', tone: 'good' }] }
        ] }
      ],
      captions: [
        'You edit one file and rebuild; first the client checks the context root for a <code>.dockerignore</code> and starts sending files to the builder.',
        'BuildKit only sends files the build uses, but <code>COPY . .</code> uses <b>everything</b>, so the left uploads 912 MB of <code>.git</code> and <code>node_modules</code> while the right sends 2 MB and is already done.',
        'The left <code>COPY . .</code> writes all of it into a layer, including your host <code>node_modules</code> on top of the one <code>npm ci</code> just built, and the image grows to 1.3 GB.',
        'Anyone who pulls the left image can run <code>cat .env</code> and read your live keys; the right image never had the file (sizes and timings are illustrative).'
      ]
    },

    code: [
      { label: 'No .dockerignore', lang: 'sh', src: `$ docker build --progress=plain -t app:1 .
#1 [internal] load build definition from Dockerfile
#2 [internal] load .dockerignore
#2 transferring context: 2B                 # no file: nothing excluded
#5 [internal] load build context
#5 transferring context: 912.35MB 17.9s     # .git + node_modules + .env
#8 [4/5] COPY . .

$ docker run --rm app:1 cat .env            # baked into the image
API_KEY=sk_live_...` },
      { label: '.dockerignore', lang: 'sh', src: `# .dockerignore  (root of the build context, next to "." in docker build .)
# version control and editor junk
.git
.vscode
*.md

# dependencies and build output: rebuilt inside the image
**/node_modules
dist
coverage

# secrets: never in the context
.env
.env.*
*.pem

# the build files themselves are not needed in the image
Dockerfile
.dockerignore
compose.yaml` },
      { label: 'Allowlist style', lang: 'sh', src: `# .dockerignore: exclude everything, then let back in only what the build needs
*
!package.json
!package-lock.json
!src/
# a later line wins, so re-exclude inside an allowed folder after it
src/**/*.test.js` },
      { label: 'Per Dockerfile', lang: 'sh', src: `# one context, two Dockerfiles: each can have its own ignore file
# named <Dockerfile name>.dockerignore, in the same folder as that Dockerfile
docker/
  api.Dockerfile
  api.Dockerfile.dockerignore      # used instead of the root .dockerignore
  worker.Dockerfile
  worker.Dockerfile.dockerignore

docker build -f docker/api.Dockerfile -t api .` }
    ],

    tips: [
      'The file goes in the <b>root of the build context</b> (the folder you pass as <code>.</code>), not next to a Dockerfile you point at with <code>-f</code>. <b>Why</b> the client only looks there, so a <code>.dockerignore</code> in the wrong folder is silently ignored and everything gets sent.',
      'Write <code>**/node_modules</code>, not just <code>node_modules</code>. <b>Why</b> a plain name only matches at the root of the context, so in a monorepo <code>packages/web/node_modules</code> is still sent and copied.',
      'Always exclude <code>node_modules</code> (or <code>.venv</code>, <code>bin/obj</code>) even if the image installs its own. <b>Why</b> <code>COPY . .</code> after <code>npm ci</code> would lay your host copy over the fresh one; native modules built for Windows or macOS then crash on Linux.',
      'Exclude <code>.git</code>. <b>Why</b> every commit changes files in <code>.git</code>, so <code>COPY . .</code> misses the cache and reruns even when no source changed, and the full history ends up in the image.',
      'Excluding <code>.env</code> does not break Compose. <b>Why</b> Compose reads <code>.env</code> on your machine when it parses <code>compose.yaml</code>; the container gets values through <code>environment:</code>, never from a file inside the image.',
      'Use the allowlist style (<code>*</code> then <code>!src/</code>) for small, well-known builds. <b>Why</b> a new file someone drops in the repo, like a backup or a key, stays out by default instead of slipping into the next image.',
      'For a key the build really needs, use <code>RUN --mount=type=secret</code> (own lesson). <b>Why</b> <code>.dockerignore</code> only keeps files out; a secret you deliberately <code>COPY</code> in is still saved in a layer.'
    ],

    commands: [
      { cmd: 'docker build --progress=plain -t app:1 .', why: 'The <code>transferring context</code> line shows how much was sent. If it is hundreds of MB for a small app, your ignore rules are missing or in the wrong place.' },
      { cmd: 'docker run --rm app:1 ls -la', why: 'Lists what actually landed in the working directory. Look for <code>.git</code>, <code>.env</code> or a stray <code>node_modules</code>.' },
      { cmd: 'docker build -f docker/api.Dockerfile -t api .', why: 'With <code>docker/api.Dockerfile.dockerignore</code> next to it, that file replaces the root one for this build, so each image can ship a different subset of the same repo.' }
    ],

    gotcha: 'Adding <code>.env</code> to <code>.dockerignore</code> <i>after</i> the image was pushed. The rule only affects new builds: every image already in the registry still contains the file, and anyone who pulled one keeps a copy. Rotate the leaked keys, then rebuild and push. Deleting it in a later <code>RUN rm .env</code> does not help either, because the earlier layer still holds it.',

    quiz: [
      { q: 'You run <code>docker build -f build/Dockerfile .</code> from the project root. Where does a plain <code>.dockerignore</code> have to be?',
        options: ['In <code>build/</code>, next to the Dockerfile', 'In the project root, the build context', 'In <code>~/.docker/</code>', 'Anywhere; Docker searches the whole tree'],
        answer: 1, why: 'The client looks for <code>.dockerignore</code> in the root of the context, here <code>.</code>. Only a file named after the Dockerfile (<code>Dockerfile.dockerignore</code>) is read from the Dockerfile\'s own folder.' },
      { q: 'There is no <code>.dockerignore</code>, the Dockerfile has <code>COPY . .</code> and the folder contains <code>.env</code>. What happens?',
        options: ['BuildKit skips dot-files automatically', 'The build fails with a warning about secrets', '<code>.env</code> is sent but discarded after the build', '<code>.env</code> is copied into an image layer that anyone with the image can read'],
        answer: 3, why: '<code>COPY . .</code> copies every file in the context, dot-files included. Once it is in a layer, anyone who can pull the image can read it with <code>cat</code> or by unpacking the layer.' },
      { q: 'Your <code>.dockerignore</code> has the line <code>node_modules</code>. In a monorepo, is <code>apps/web/node_modules</code> excluded?',
        options: ['Yes, a name matches at every depth', 'Yes, but only with BuildKit', 'No: it matches only at the context root; use <code>**/node_modules</code>', 'No: folders cannot be excluded, only files'],
        answer: 2, why: 'Patterns are matched from the context root with Go <code>filepath.Match</code> rules, so a bare name only hits the top level. <code>**</code> matches any number of folders, including none.' }
    ]
  });
})();
