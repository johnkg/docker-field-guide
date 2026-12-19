DKG.lesson({
  id: 'prod-build-secrets',

  lead: 'A token passed with <code>ARG</code> or <code>ENV</code>, or written to a file and then <code>rm</code>\'d, stays inside the image. <code>RUN --mount=type=secret</code> hands it to one <code>RUN</code> step and never writes it to a layer.',
  why: 'An image is a stack of layers plus a history, and both ship with every <code>docker push</code>. Anyone who can pull the image can run <code>docker history</code> or unpack a layer and read your npm, git or cloud token. Deleting it in a later step does not help, and once pushed the only fix is to revoke the token.',

  visual: {
    interval: 2200,
    lanes: [
      { label: 'ARG + RUN rm', type: 'layers', steps: [
        { foot: '', title: 'api:1 · build', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'ARG NPM_TOKEN', size: '0 B', s: 'done' },
          { k: 4, ins: 'RUN echo "//…:_authToken=${NPM_TOKEN}" > .npmrc', size: '1 kB', s: 'busted', note: '🔑 token inside' },
          { k: 5, ins: 'RUN npm ci', size: '180 MB', s: 'done' }],
          meters: [{ label: 'secret in image', value: 'yes', tone: 'bad' }] },
        { title: 'api:1 · "clean up"', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'ARG NPM_TOKEN', size: '0 B', s: 'done' },
          { k: 4, ins: 'RUN echo "//…:_authToken=${NPM_TOKEN}" > .npmrc', size: '1 kB', s: 'busted', note: '🔑 token still here' },
          { k: 5, ins: 'RUN npm ci', size: '180 MB', s: 'done' },
          { k: 6, ins: 'RUN rm .npmrc', size: '0 B', s: 'build', note: 'hides it only' }],
          meters: [{ label: 'secret in image', value: 'yes', tone: 'bad' }, { label: 'ls .npmrc', value: 'not found', tone: 'warn' }] },
        { title: 'docker history --no-trunc api:1', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'ARG NPM_TOKEN', size: '0 B', s: 'done' },
          { k: 4, ins: 'RUN echo "//…:_authToken=${NPM_TOKEN}" > .npmrc', size: '1 kB', s: 'busted', note: 'NPM_TOKEN=npm_EXAMPLE' },
          { k: 5, ins: 'RUN npm ci', size: '180 MB', s: 'busted', note: 'NPM_TOKEN=npm_EXAMPLE' },
          { k: 6, ins: 'RUN rm .npmrc', size: '0 B', s: 'busted', note: 'NPM_TOKEN=npm_EXAMPLE' }],
          meters: [{ label: 'docker history', value: 'token shown', tone: 'bad' }] },
        { title: 'docker save api:1 → untar', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'ARG NPM_TOKEN', size: '0 B', s: 'done' },
          { k: 4, ins: 'RUN echo "//…:_authToken=${NPM_TOKEN}" > .npmrc', size: '1 kB', s: 'busted', note: 'leaks: /app/.npmrc' },
          { k: 5, ins: 'RUN npm ci', size: '180 MB', s: 'done' },
          { k: 6, ins: 'RUN rm .npmrc', size: '0 B', s: 'done', note: 'whiteout' }],
          meters: [{ label: 'layer tar', value: 'token readable', tone: 'bad' }] },
        { title: 'registry.example.com/api:1', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'ARG NPM_TOKEN', size: '0 B', s: 'done' },
          { k: 4, ins: 'RUN echo "//…:_authToken=${NPM_TOKEN}" > .npmrc', size: '1 kB', s: 'busted', note: '🔑 pushed' },
          { k: 5, ins: 'RUN npm ci', size: '180 MB', s: 'busted', note: '🔑 in history' },
          { k: 6, ins: 'RUN rm .npmrc', size: '0 B', s: 'done' }],
          meters: [{ label: 'who can read it', value: 'anyone who pulls', tone: 'bad' }] }
      ] },
      { label: '--mount=type=secret', type: 'layers', steps: [
        { foot: '', title: 'api:1 · build', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci', size: '180 MB', s: 'done', note: '🔑 mounted, not saved' }],
          meters: [{ label: 'secret in image', value: 'no', tone: 'good' }] },
        { title: 'api:1 · nothing to clean', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci', size: '180 MB', s: 'done', note: 'gone after this RUN' }],
          meters: [{ label: 'secret in image', value: 'no', tone: 'good' }, { label: 'ls .npmrc', value: 'never there', tone: 'good' }] },
        { title: 'docker history --no-trunc api:1', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci', size: '180 MB', s: 'cached', note: 'id only, no value' }],
          meters: [{ label: 'docker history', value: 'clean', tone: 'good' }] },
        { title: 'docker save api:1 → untar', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci', size: '180 MB', s: 'cached', note: 'no .npmrc' }],
          meters: [{ label: 'layer tar', value: 'nothing found', tone: 'good' }] },
        { title: 'registry.example.com/api:1', layers: [
          { k: 1, ins: 'FROM node:22-slim', size: '220 MB', s: 'done' },
          { k: 2, ins: 'COPY package*.json ./', size: '1 kB', s: 'done' },
          { k: 3, ins: 'RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci', size: '180 MB', s: 'done', note: 'safe to share' }],
          meters: [{ label: 'who can read it', value: 'nobody', tone: 'good' }] }
      ] }
    ],
    captions: [
      'Both builds need an npm token: the left writes it to <code>.npmrc</code> in its own layer, the right mounts it only while <code>npm ci</code> runs.',
      '<code>RUN rm .npmrc</code> only adds a new layer that <i>hides</i> the file, while the layer below still holds the token.',
      '<code>docker history --no-trunc</code> prints the build arg value next to each <code>RUN</code>, while the secret mount records only its id.',
      'Unpack the image with <code>docker save</code> and the old layer hands over <code>.npmrc</code> in plain text, while the right image has no such file anywhere.',
      'Once pushed, everyone who can pull the left image can read the token, while the secret-mount image is safe to share.'
    ]
  },

  code: [
    { label: 'Before', lang: 'dockerfile', src: `FROM node:22-slim
WORKDIR /app
COPY package*.json ./

# Leak 1: the build arg value is saved in the image history
ARG NPM_TOKEN
# Leak 2: this layer keeps .npmrc forever
RUN echo "//registry.npmjs.org/:_authToken=\${NPM_TOKEN}" > .npmrc
RUN npm ci
# Hides the file in a new layer; does not remove it from the one above
RUN rm .npmrc

COPY . .
CMD ["node", "server.js"]` },
    { label: 'After', lang: 'dockerfile', src: `# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
COPY package*.json ./

# The token file exists only while this RUN runs; no layer keeps it.
# required=true fails the build if you forget --secret.
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true \\
    npm ci

COPY . .
USER node
CMD ["node", "server.js"]` },
    { label: 'Build', lang: 'sh', src: `# file secret: your own ~/.npmrc, mounted where the Dockerfile asks
docker build --secret id=npmrc,src=$HOME/.npmrc -t api:1 .

# lint only, no build: flags secret-looking ARG / ENV names
docker build --check .

# prove it: no token in the history
docker history --no-trunc api:1` }
  ],

  tips: [
    'Without <code>target=</code>, a secret mount lands at <code>/run/secrets/&lt;id&gt;</code>. Add <code>target=/root/.npmrc</code> for tools that read a fixed path. <b>Why</b> npm only looks for its config in known places; at the default path it would install without auth and fail on private packages.',
    'Need an env var instead of a file? <code>RUN --mount=type=secret,id=npm_token,env=NPM_TOKEN npm ci</code> (Dockerfile 1.10+, which <code># syntax=docker/dockerfile:1</code> already gives you). Build with <code>--secret id=npm_token,env=NPM_TOKEN</code>. <b>Why</b> the variable exists for that one <code>RUN</code> only, so no layer, history entry or <code>docker inspect</code> ever shows it.',
    'Add <code>required=true</code> to the mount. <b>Why</b> without it a missing <code>--secret</code> is skipped silently, the step runs with no token, and you get a confusing 401 from npm instead of a clear build error.',
    'Run <code>docker build --check .</code> in CI. The <code>SecretsUsedInArgOrEnv</code> check flags <code>ARG</code> / <code>ENV</code> names like <code>TOKEN</code>, <code>PASSWORD</code> or <code>SECRET</code>. Add <code># check=error=true</code> to make a normal build fail on it. <b>Why</b> by default checks are only warnings, and warnings scroll past unread.',
    'Private git dependency? Use <code>RUN --mount=type=ssh git clone git@git.example.com:team/lib.git</code> and build with <code>docker build --ssh default .</code>. Add the host to <code>known_hosts</code> first (e.g. <code>ssh-keyscan</code>). <b>Why</b> the build talks to your SSH agent, so the private key is never copied into a layer.',
    'Compose: list the secret under <code>build.secrets</code> and define it at the top level, e.g. <code>secrets: { npmrc: { file: ${HOME}/.npmrc } }</code>. Its id in the Dockerfile is the secret name. <b>Why</b> <code>docker compose build</code> then passes it exactly like <code>--secret</code>, with no token in <code>compose.yaml</code>.',
    'Put <code>.npmrc</code>, <code>.env</code> and key files in <code>.dockerignore</code>. <b>Why</b> a later <code>COPY . .</code> would copy them into a layer and undo all of this.',
    'Secrets your app needs <i>at run time</i> (database passwords) are a different tool: compose <code>secrets:</code> or your orchestrator. <b>Why</b> build secrets vanish after the build, by design.'
  ],

  commands: [
    { cmd: 'docker build --secret id=npmrc,src=$HOME/.npmrc .', why: 'Hands the file to any <code>RUN --mount=type=secret,id=npmrc</code> step for that step only.' },
    { cmd: 'docker history --no-trunc api:1', why: 'Shows the full command behind every layer, including build arg values. Run it on your own images before someone else does.' },
    { cmd: 'docker inspect -f "{{json .Config.Env}}" api:1', why: 'Lists every <code>ENV</code> baked into the image config. Anything secret here ships with every pull.' },
    { cmd: 'docker build --check .', why: 'Runs the build checks without building and exits non-zero on a violation, so CI catches <code>SecretsUsedInArgOrEnv</code> early.' }
  ],

  gotcha: '"Multi-stage will hide it" is only half true. The final image keeps only the final stage\'s layers and history, so a token used <i>only</i> in a builder stage is not in them. But if the final stage declares that <code>ARG</code> and a <code>RUN</code> uses it, the value is in the final history again, and <code>COPY --from=build</code> can drag a token file across. Build args also appear in <code>max</code>-mode provenance attestations. Use a secret mount and the question goes away.',

  quiz: [
    { q: 'A step wrote the token to <code>.npmrc</code>. You add <code>RUN rm .npmrc</code> right after. Is the token gone from the image?',
      options: ['Yes, the file is deleted', 'Yes, but only on Linux hosts', 'No: the earlier layer still holds the file; <code>rm</code> only hides it in a new layer', 'No, but <code>docker history</code> is the only way to see it'],
      answer: 2, why: 'Layers are read-only and stacked. <code>rm</code> adds a whiteout in a new layer. The layer below still contains <code>.npmrc</code>, and anyone can unpack it from the image.' },
    { q: 'With <code>RUN --mount=type=secret,id=npmrc npm ci</code> (no <code>target</code> or <code>env</code>), where is the secret?',
      options: ['<code>/root/.npmrc</code>', 'In the env var <code>NPMRC</code>', 'Copied into the image at <code>/etc/secrets</code>', '<code>/run/secrets/npmrc</code>, only during that <code>RUN</code>'],
      answer: 3, why: 'The default target is <code>/run/secrets/&lt;id&gt;</code>. That is why npm needs <code>target=/root/.npmrc</code>: at the default path npm never reads it.' },
    { q: 'Your final stage has <code>ARG NPM_TOKEN</code> and <code>RUN npm ci</code> uses it. Does the multi-stage build keep the token out of the image?',
      options: ['No: the value is recorded in the final image\'s history for that <code>RUN</code>', 'Yes, build args never survive a multi-stage build', 'Yes, if you add <code>RUN unset NPM_TOKEN</code>', 'Yes, as long as the registry is private'],
      answer: 0, why: 'Multi-stage only drops <i>other</i> stages. Build args used by a <code>RUN</code> in the final stage show in <code>docker history</code>. A private registry just limits who can read it.' }
  ]
});
