import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import Navbar from "../navbar/Navbar"
import Footer from "../footer/Footer"
import BlogBackdrop from "../blog/BlogBackdrop"
import BlogCTA from "../blog/BlogCTA"
import { posts } from "../blog/posts"
import { GAME_ART_STAGES, GAME_ART_FAQ } from "./gameArtGuides"

const SITE = "https://www.blendertutoring.com"
const URL = `${SITE}/blender-game-art`
const TITLE = "Blender for Game Art: The Pipeline, Step by Step"
const DESC =
  "The Blender game-art pipeline in order: modelling, topology, UVs, baking, rigging, engine export and portfolio. Practical guides from a working game artist."

const titleOf = Object.fromEntries(posts.map((p) => [p.slug, p.title]))
const allItems = GAME_ART_STAGES.flatMap((g) => g.items.flatMap((i) => [i, ...(i.also || [])])).filter((i) => titleOf[i.slug])

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": URL,
      name: TITLE,
      url: URL,
      description: DESC,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: allItems.map((item, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: titleOf[item.slug],
          url: `${SITE}/blog/${item.slug}`,
        })),
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: GAME_ART_FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blender for Game Art", item: URL },
      ],
    },
  ],
}

const chip =
  "px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:border-orange-400/40 hover:text-orange-400"

const GameArt = () => (
  <div className="relative w-full min-h-screen bg-black">
    <Helmet>
      <title>{TITLE}</title>
      <meta name="description" content={DESC} />
      <link rel="canonical" href={URL} />
      <meta property="og:title" content={TITLE} />
      <meta property="og:description" content={DESC} />
      <meta property="og:url" content={URL} />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={`${SITE}/og-image.jpg`} />
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
    <BlogBackdrop />
    <Navbar />
    <main className="relative z-10 max-w-3xl mx-auto px-6 py-24 text-white">
      <h1 className="text-4xl font-bold mb-3">Blender for Game Art</h1>
      <p className="text-gray-300 mb-8 leading-relaxed">
        From a first model to an engine-ready asset, in the order a game artist actually works.
        Each stage links to guides written by a working game artist, so you can follow the whole
        path or jump to the stage you are stuck on.
      </p>
      <nav aria-label="Jump to a stage" className="flex flex-wrap gap-2 mb-10">
        {GAME_ART_STAGES.map((g, n) => (
          <a key={g.id} href={`#${g.id}`} className={chip}>
            {n + 1}. {g.title}
          </a>
        ))}
        <a href="#faq" className={chip}>
          Quick answers
        </a>
      </nav>

      {GAME_ART_STAGES.map((g, n) => (
        <section key={g.id} id={g.id} className="mb-12 scroll-mt-24">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-500 mb-1">Stage {n + 1}</p>
          <h2 className="text-2xl font-bold text-orange-400 mb-1">{g.title}</h2>
          <p className="text-gray-400 mb-5">{g.intro}</p>
          <ul className="space-y-4">
            {g.items
              .filter((i) => titleOf[i.slug])
              .map((item) => (
                <li key={item.slug}>
                  <Link
                    to={`/blog/${item.slug}`}
                    className="block rounded-xl border border-white/10 p-4 transition hover:border-orange-400/40 hover:bg-white/5"
                  >
                    <h3 className="text-lg font-semibold text-white">{item.question}</h3>
                    <p className="mt-1 text-gray-300 leading-relaxed">{item.summary}</p>
                    <span className="mt-2 inline-block text-orange-400 text-sm">
                      Read the guide: {titleOf[item.slug]} →
                    </span>
                  </Link>
                  {item.also &&
                    item.also
                      .filter((a) => titleOf[a.slug])
                      .map((a) => (
                        <Link
                          key={a.slug}
                          to={`/blog/${a.slug}`}
                          className="mt-1 block px-4 text-sm text-orange-400 hover:underline"
                        >
                          Also: {titleOf[a.slug]} →
                        </Link>
                      ))}
                </li>
              ))}
          </ul>
        </section>
      ))}

      <section id="faq" className="mb-12 scroll-mt-24">
        <h2 className="text-2xl font-bold text-orange-400 mb-5">Quick answers</h2>
        <dl className="space-y-6">
          {GAME_ART_FAQ.map((f) => (
            <div key={f.q}>
              <dt className="text-lg font-semibold">{f.q}</dt>
              <dd className="mt-1 text-gray-300 leading-relaxed">
                {f.a}{" "}
                {titleOf[f.slug] && (
                  <Link to={`/blog/${f.slug}`} className="text-orange-400 hover:underline whitespace-nowrap">
                    Read the guide →
                  </Link>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-gray-300 leading-relaxed mb-4">
        Want a path built around your own project and engine? Share your screen on a free
        15-minute call and we will look at what you are making.
      </p>
      <BlogCTA />
    </main>
    <div className="relative z-10">
      <Footer />
    </div>
  </div>
)

export default GameArt
