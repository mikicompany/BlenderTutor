// Pulls question/answer pairs out of a post's "## FAQ" section so BlogPost can
// emit FAQPage structured data. The section format used across posts is:
//
//   ## FAQ
//
//   **Question?**
//   Answer text...
//
// Returns [] when there is no FAQ section or fewer than two usable pairs.

function plain(text) {
  return String(text || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\(([^)]*)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

export function faqFromContent(content) {
  const lines = String(content || "").split("\n")
  const start = lines.findIndex((l) => /^##+\s.*(faq|frequently)/i.test(l))
  if (start < 0) return []
  const pairs = []
  let q = null
  let a = []
  const flush = () => {
    if (q) {
      const answer = plain(a.join(" "))
      if (q.length >= 8 && answer.length >= 20) pairs.push({ q, a: answer })
    }
    q = null
    a = []
  }
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i].trim()
    if (/^##+\s/.test(l) || l === "---") break
    const m = l.match(/^\*\*(.+?)\*\*\s*(.*)$/)
    if (m && (!m[2] || /\?$/.test(m[1].trim()))) {
      flush()
      q = plain(m[1])
      if (m[2]) a.push(m[2])
    } else if (q && l) {
      a.push(l)
    }
  }
  flush()
  return pairs.length >= 2 ? pairs : []
}

export function faqJsonLd(content) {
  const pairs = faqFromContent(content)
  if (!pairs.length) return null
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pairs.map((p) => ({
      "@type": "Question",
      name: p.q,
      acceptedAnswer: { "@type": "Answer", text: p.a },
    })),
  }
}
