// Writes public/blendy-corpus.json: a plain-text search index of every guide and
// glossary term, for the admin panel's Blendy assistant. It is regenerated on every
// build, so Blendy can pick up new posts after each deploy. Public content only.
import { writeFileSync } from 'node:fs'
import { posts } from '../src/blog/posts.js'
import { TERMS } from '../src/glossary/terms.js'

const MAX = 2600

const plain = (md = '') =>
  String(md)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links keep their text
    .replace(/^\s*>\s?/gm, '') // blockquotes
    .replace(/^\s*#{1,6}\s+/gm, '') // heading marks
    .replace(/^\s*\|.*\|\s*$/gm, ' ') // tables
    .replace(/^\s*-{3,}\s*$/gm, ' ')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const out = [
  ...posts.map((p) => ({
    s: p.slug,
    t: p.title,
    d: p.description || '',
    x: plain(p.content).slice(0, MAX),
  })),
  ...TERMS.map((t) => ({
    s: 'glossary',
    g: 1,
    t: t.term,
    d: '',
    x: `${t.term}: ${t.definition}`,
  })),
]

writeFileSync('public/blendy-corpus.json', JSON.stringify(out))
console.log(`blendy-corpus.json — ${posts.length} guides, ${TERMS.length} glossary terms`)
