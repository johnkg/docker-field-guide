/* Lesson template. NOT loaded by index.html.
   To write a lesson:
   1. Copy to lessons/<track>/<id>.js  (id must match an entry in lessons/manifest.js)
   2. Add <script src="lessons/<track>/<id>.js"></script> to index.html under its track comment
   3. Title, level, version, visual type and "interactive" come from the manifest; this file holds the content only.
   4. Check it: node tools/check.js lessons/<track>/<id>.js
   Fields marked html accept inline HTML (<code>, <b>, <i>, <a>, <br>). Escape < as &lt; inside them.
   Code src fields are raw text (the highlighter escapes them). Languages: sh, dockerfile, yaml, json. */
DKG.lesson({
  id: 'img-layer-cache-order',

  lead: 'One sentence: what this lesson shows.',                          // html
  why: 'Plain-language reason: what breaks, slows, leaks or costs without it.', // html, required (house rule)

  visual: {                       // DKG.Player spec. Start from a demo in js/lab.js
    lanes: [                      // 2+ lanes for A vs B; or one lane: { steps: [...] } and the manifest's visual is used
      { label: 'COPY . . first', type: 'layers', steps: [ /* { title, changed, layers, meters, caption } */ ] },
      { label: 'deps first', type: 'layers', steps: [ ] }
    ],
    captions: [ 'Step 1 caption', 'Step 2 caption' ]   // html, one per step (else each step's own caption)
  },

  sandbox: {                      // ONLY if the manifest entry has interactive: true. See the header of js/sandbox.js
    title: 'Try it: …',
    images: ['nginx:latest'],     // optional: pre-pulled images
    suggest: ['docker ps -a'],    // optional: chips that fill the prompt
    missions: [                   // 4–10; text is html; test(e) gets { verb, opts, args, ok, line, sb }
      { text: 'List every container.', hint: 'docker ps -a', test: (e) => e.ok && e.verb === 'ps' && e.opts.a }
    ]
  },

  code: [                         // 1 entry = plain block; 2+ = tabs + side-by-side toggle
    { label: 'Before', lang: 'dockerfile', src: `FROM node:22-slim
COPY . .
RUN npm ci` },
    { label: 'After', lang: 'dockerfile', src: `FROM node:22-slim
COPY package*.json ./
RUN npm ci
COPY . .` }
  ],

  tips: [ 'Short trick. <b>Why</b> one line.' ],                         // html each

  commands: [                     // optional
    { cmd: 'docker build --check .', why: 'Lint the Dockerfile before building.' }
  ],

  gotcha: 'The mistake people actually make.',                            // html, optional

  quiz: [                         // 3 per lesson; vary the correct index. q, options and why are html
    { q: 'Question?', options: ['A', 'B', 'C', 'D'], answer: 1, why: 'Reason the answer is right.' }
  ]
});
