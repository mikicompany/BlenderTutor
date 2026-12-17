import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import Navbar from "../navbar/Navbar"
import Footer from "../footer/Footer"
import BlogBackdrop from "../blog/BlogBackdrop"
import BlogCTA from "../blog/BlogCTA"
import { posts } from "../blog/posts"
import { TERMS } from "./terms"
import { trackEvent } from "../lib/tracking"

const SITE = "https://www.blendertutoring.com"
const idOf = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const titleOf = Object.fromEntries(posts.map((p) => [p.slug, p.title]))

const sorted = [...TERMS].sort((a, b) => a.term.localeCompare(b.term))
const letters = [...new Set(sorted.map((t) => t.term[0].toUpperCase()))]

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "DefinedTermSet",
      "@id": `${SITE}/glossary`,
      name: "Blender Glossary",
      url: `${SITE}/glossary`,
      hasDefinedTerm: sorted.map((t) => ({
        "@type": "DefinedTerm",
        name: t.term,
        description: t.definition,
        url: `${SITE}/glossary#${idOf(t.term)}`,
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blender Glossary", item: `${SITE}/glossary` },
      ],
    },
  ],
}

const Glossary = () => (
  <div className="relative w-full min-h-screen bg-black">
    <Helmet>
      <title>Blender Glossary: Plain-English Terms for 3D Artists</title>
      <meta
        name="description"
        content="Plain-English definitions of the Blender and 3D terms beginners hit first: edge loop, UV seam, pole, n-gon, retopology, texel density and more."
      />
      <link rel="canonical" href={`${SITE}/glossary`} />
      <meta property="og:title" content="Blender Glossary: Plain-English Terms for 3D Artists" />
      <meta
        property="og:description"
        content="Short, plain definitions of the Blender and 3D terms beginners hit first, each linked to a full guide."
      />
      <meta property="og:url" content={`${SITE}/glossary`} />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={`${SITE}/og-image.jpg`} />
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
    <BlogBackdrop />
    <Navbar />
    <main className="relative z-10 max-w-3xl mx-auto px-6 py-24 text-white">
      <h1 className="text-4xl font-bold mb-3">Blender Glossary</h1>
      <p className="text-gray-300 mb-8 leading-relaxed">
        The words you run into in the first few months of Blender, in plain English. Each one
        links to the guide that covers it properly.
      </p>
      <nav aria-label="Jump to letter" className="flex flex-wrap gap-2 mb-10">
        {letters.map((l) => (
          <a
            key={l}
            href={`#letter-${l}`}
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-white/10 text-sm text-gray-300 hover:border-orange-400/40 hover:text-orange-400"
          >
            {l}
          </a>
        ))}
      </nav>
      {letters.map((l) => (
        <section key={l} id={`letter-${l}`} className="mb-10 scroll-mt-24">
          <h2 className="text-2xl font-bold text-orange-400 mb-4">{l}</h2>
          <dl className="space-y-6">
            {sorted
              .filter((t) => t.term[0].toUpperCase() === l)
              .map((t) => (
                <div key={t.term} id={idOf(t.term)} className="scroll-mt-24">
                  <dt className="text-lg font-semibold">{t.term}</dt>
                  <dd className="mt-1 text-gray-300 leading-relaxed">
                    {t.definition}
                    {t.tool && (
                      <>
                        {" "}
                        <a href={t.tool.href} onClick={() => trackEvent("glossary_tool_click", { tool: t.tool.name, term: t.term })} className="text-orange-400 hover:underline whitespace-nowrap">
                          Free tool: {t.tool.name} →
                        </a>
                      </>
                    )}
                    {t.guide && titleOf[t.guide] && (
                      <>
                        {" "}
                        <Link to={`/blog/${t.guide}`} className="text-orange-400 hover:underline whitespace-nowrap">
                          Read the guide →
                        </Link>
                      </>
                    )}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
      <BlogCTA />
    </main>
    <div className="relative z-10">
      <Footer />
    </div>
  </div>
)

export default Glossary
