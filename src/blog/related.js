import { posts } from "./posts.js"

// Picks the "Read next" articles for a post by TOPIC, not by publish order.
//
// It used to be the next three posts by date, which linked a UV guide to
// whatever happened to be published after it. Internal links are one of the
// few ranking signals fully in our control, and they carry the most weight when
// the two pages are actually about the same thing.
//
// Deterministic on purpose: same posts in, same links out, so the link graph
// does not shuffle between builds. No randomness, no dates-as-"now".
//
// How it works
//   1. Each post becomes a weighted bag of words: title x3, description x2,
//      slug x2, section headings x1.
//   2. Words are weighted TF-IDF, so "blender" (in every post) counts for
//      almost nothing while "retopology" or "uv" count for a lot.
//   3. Posts are ranked by cosine similarity. Posts the article ALREADY links
//      to in its body are down-weighted (not removed): the block prefers new
//      links, but a clearly related post still beats a weak new one.
//   4. Coverage guarantee: a post nobody links to is swapped into the list of
//      its closest neighbour, so no article is ever left an orphan.

const STOP = new Set(
  (
    "a an and are as at be but by can do does for from get got had has have how i if in into is it its " +
    "just like make makes more most my no not of on one or our out over so than that the their them then " +
    "there these they this to too up use used using want was we what when where which who why will with " +
    "you your yours really actually every very also about after before between should could would any all " +
    "blender tutoring guide guides complete beginners beginner tips honest 2026 2025 vs versus"
  ).split(" ")
)

const WEIGHT = { title: 3, description: 2, slug: 2, heading: 1 }
// A post already linked in the article body keeps this share of its similarity.
const REPEAT_PENALTY = 0.55

// Light stemming so "unwrapping" / "unwrap" / "unwraps" meet: good enough for
// 60-odd articles, and deliberately dumb so it cannot surprise us.
function stem(w) {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3)
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y"
  if (w.length > 4 && w.endsWith("es")) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1)
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2)
  return w
}

function tokens(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !/^\d+$/.test(w) && (w.length > 2 || w === "uv") && !STOP.has(w))
    .map(stem)
}

function headingsOf(content) {
  return String(content || "")
    .split("\n")
    .filter((l) => /^#{2,3}\s/.test(l))
    .map((l) => l.replace(/^#{2,3}\s+/, ""))
    .join(" ")
}

function bodyLinks(content) {
  const out = new Set()
  const re = /\]\((?:https?:\/\/(?:www\.)?blendertutoring\.com)?\/blog\/([a-z0-9-]+)\/?(?:#[^)]*)?\)/g
  let m
  while ((m = re.exec(String(content || "")))) out.add(m[1])
  return out
}

function compute() {
  const N = posts.length
  const tf = posts.map((p) => {
    const v = new Map()
    const add = (text, wt) => tokens(text).forEach((t) => v.set(t, (v.get(t) || 0) + wt))
    add(p.title, WEIGHT.title)
    add(p.description, WEIGHT.description)
    add(p.slug.replace(/-/g, " "), WEIGHT.slug)
    add(headingsOf(p.content), WEIGHT.heading)
    return v
  })

  const df = new Map()
  tf.forEach((v) => v.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)))
  const vec = tf.map((v) => {
    const o = new Map()
    let norm = 0
    v.forEach((c, t) => {
      const w = c * (Math.log((N + 1) / ((df.get(t) || 0) + 1)) + 1)
      o.set(t, w)
      norm += w * w
    })
    norm = Math.sqrt(norm) || 1
    o.forEach((w, t) => o.set(t, w / norm))
    return o
  })
  const sim = (i, j) => {
    let s = 0
    const [a, b] = vec[i].size < vec[j].size ? [vec[i], vec[j]] : [vec[j], vec[i]]
    a.forEach((w, t) => {
      const x = b.get(t)
      if (x) s += w * x
    })
    return s
  }

  const slugIndex = new Map(posts.map((p, i) => [p.slug, i]))
  const linked = posts.map((p) => bodyLinks(p.content))
  const newer = (i, j) => (posts[j].date || "").localeCompare(posts[i].date || "") // newer first

  // Rank neighbours for each post by similarity (repeats of body links down-weighted).
  const ranked = posts.map((p, i) => {
    const others = []
    for (let j = 0; j < N; j++) if (j !== i) others.push(j)
    const adj = (j) => sim(i, j) * (linked[i].has(posts[j].slug) ? REPEAT_PENALTY : 1)
    return others.sort((a, b) => adj(b) - adj(a) || newer(a, b) || posts[a].slug.localeCompare(posts[b].slug))
  })

  const COUNT = 3
  const picks = ranked.map((r) => r.slice(0, COUNT))

  // Coverage guarantee: nobody may be an orphan (no inbound from body links or picks).
  const inbound = () => {
    const c = new Array(N).fill(0)
    posts.forEach((_, i) => {
      linked[i].forEach((s) => {
        const j = slugIndex.get(s)
        if (j !== undefined && j !== i) c[j]++
      })
      picks[i].forEach((j) => c[j]++)
    })
    return c
  }
  for (let pass = 0; pass < 5; pass++) {
    const c = inbound()
    const orphans = c.map((n, i) => (n === 0 ? i : -1)).filter((i) => i >= 0)
    if (!orphans.length) break
    orphans.forEach((o) => {
      // closest posts to the orphan, best first
      const hosts = []
      for (let j = 0; j < N; j++) if (j !== o) hosts.push(j)
      hosts.sort((a, b) => sim(o, b) - sim(o, a) || posts[a].slug.localeCompare(posts[b].slug))
      for (const h of hosts) {
        if (picks[h].includes(o)) break
        // replace h's weakest pick, as long as that pick keeps at least one other inbound link
        const cc = inbound()
        for (let k = picks[h].length - 1; k >= 0; k--) {
          if (cc[picks[h][k]] > 1) {
            picks[h][k] = o
            return
          }
        }
      }
    })
  }
  return picks
}

let CACHE = null
export function relatedPosts(post, count = 3) {
  if (!CACHE) CACHE = compute()
  const i = posts.findIndex((p) => p.slug === post.slug)
  if (i < 0) return []
  return CACHE[i].slice(0, count).map((j) => posts[j])
}
