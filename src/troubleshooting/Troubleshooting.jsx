import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import Navbar from "../navbar/Navbar"
import Footer from "../footer/Footer"
import BlogBackdrop from "../blog/BlogBackdrop"
import BlogCTA from "../blog/BlogCTA"
import { posts } from "../blog/posts"
import { PROBLEM_GROUPS, PROBLEM_FAQ } from "./problems"

const SITE = "https://www.blendertutoring.com"
const URL = `${SITE}/blender-troubleshooting`
const TITLE = "Blender Troubleshooting: Fix Common Problems Fast"
const DESC =
  "Find your Blender problem by symptom: black patches, missing textures, noisy renders, lag, DLSS, bad rig deformation and export errors, each with a fix guide."

const titleOf = Object.fromEntries(posts.map((p) => [p.slug, p.title]))
const allItems = PROBLEM_GROUPS.flatMap((g) => g.items).filter((i) => titleOf[i.slug])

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
          name: item.symptom,
          url: `${SITE}/blog/${item.slug}`,
        })),
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: PROBLEM_FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blender Troubleshooting", item: URL },
      ],
    },
  ],
}

const Troubleshooting = () => (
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
      <h1 className="text-4xl font-bold mb-3">Blender Troubleshooting</h1>
      <p className="text-gray-300 mb-8 leading-relaxed">
        Start with what you can see going wrong. Each symptom below links to the guide that
        explains the usual causes in the order worth checking. Not sure of a word? The{" "}
        <Link to="/glossary" className="text-orange-400 hover:underline">
          Blender glossary
        </Link>{" "}
        explains it in plain English.
      </p>
      <nav aria-label="Jump to a group" className="flex flex-wrap gap-2 mb-10">
        {PROBLEM_GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:border-orange-400/40 hover:text-orange-400"
          >
            {g.title}
          </a>
        ))}
        <a
          href="#faq"
          className="px-3 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:border-orange-400/40 hover:text-orange-400"
        >
          Quick answers
        </a>
      </nav>

      {PROBLEM_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="mb-12 scroll-mt-24">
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
                    <h3 className="text-lg font-semibold text-white">{item.symptom}</h3>
                    <p className="mt-1 text-gray-300 leading-relaxed">{item.cause}</p>
                    <span className="mt-2 inline-block text-orange-400 text-sm">
                      Read the fix: {titleOf[item.slug]} →
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <section id="faq" className="mb-12 scroll-mt-24">
        <h2 className="text-2xl font-bold text-orange-400 mb-5">Quick answers</h2>
        <dl className="space-y-6">
          {PROBLEM_FAQ.map((f) => (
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
        Still stuck? Share your screen on a free 15-minute call and we will look at your real
        file together.
      </p>
      <BlogCTA />
    </main>
    <div className="relative z-10">
      <Footer />
    </div>
  </div>
)

export default Troubleshooting
