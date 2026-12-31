// Writes docs/llms.txt and docs/llms-full.txt from the posts data.
//
// llms.txt is a plain-text map of the site for AI assistants: who it is for,
// what is on it, and where each guide lives. It is generated from posts.js, so
// it cannot drift out of date when a post is added.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { posts } from '../src/blog/posts.js'
import { TERMS } from '../src/glossary/terms.js'

const SITE = 'https://www.blendertutoring.com'
const DIST = 'docs'
const byNewest = [...posts].sort((a, b) => new Date(b.date) - new Date(a.date))
const oneLine = (s = '') => String(s).replace(/\s+/g, ' ').trim()

const head = `# Blender Tutoring

> One-on-one Blender tutoring for 3D modeling and game art, taught by Miki Butler, a senior environment artist. This site also publishes free Blender guides, free tools and a Blender glossary.

## Services
- [Book a free 15-minute call](${SITE}/#packages): a no-pressure intro call to see whether tutoring is a fit.
- [Packages and pricing](${SITE}/#packages): single sessions up to a 16-session Portfolio Scene package.
- [Start here](${SITE}/start): where new students begin.

## Free tools
- [Blender Theme Maker](${SITE}/blender-theme-maker/): design a Blender interface theme in the browser and export an installable .xml.
- [Blender Sprint](${SITE}/sprint/): a timed modelling practice timer with custom minutes and a Hard mode post-mortem.
- [Lava](${SITE}/lava/): a free Blender sculpting add-on with sculpt layers, a tool rack and quick masks.
- [Blender glossary](${SITE}/glossary): ${TERMS.length} plain-English definitions of Blender and 3D terms.
- [Blender troubleshooting](${SITE}/blender-troubleshooting): find the right fix guide by symptom, from shading artifacts to export errors.
- [Blender for game art](${SITE}/blender-game-art): the game-art pipeline in order, from choosing Blender through modelling, UVs, baking, rigging, engine export and portfolio.
- [Blender and AI tools](${SITE}/blender-ai-tools): guides on connecting AI models to Blender, AI 3D generation and its limits, and scripting.
- [All free tools and guides](${SITE}/free)
`

const guideLines = byNewest.map((p) => `- [${oneLine(p.title)}](${SITE}/blog/${p.slug}): ${oneLine(p.description)}`).join('\n')

writeFileSync(join(DIST, 'llms.txt'), `${head}\n## Guides\n${guideLines}\n`)

// Full version: every guide with its date, and the glossary terms inline.
const full =
  `${head}\n## Guides (newest first)\n` +
  byNewest.map((p) => `### ${oneLine(p.title)}\nURL: ${SITE}/blog/${p.slug}\nPublished: ${p.date}\n${oneLine(p.description)}\n`).join('\n') +
  `\n## Glossary\n` +
  [...TERMS].sort((a, b) => a.term.localeCompare(b.term)).map((t) => `- ${t.term}: ${oneLine(t.definition)}`).join('\n') +
  '\n'
writeFileSync(join(DIST, 'llms-full.txt'), full)
console.log(`llms.txt — ${posts.length} guides, ${TERMS.length} glossary terms`)
