import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import Navbar from "../navbar/Navbar"
import Footer from "../footer/Footer"
import BlogBackdrop from "../blog/BlogBackdrop"
import { posts } from "../blog/posts"
import { CREDITS } from "./credits"

const SITE = "https://www.blendertutoring.com"
const titleOf = Object.fromEntries(posts.map((p) => [p.slug, p.title]))

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: "Image credits", item: `${SITE}/credits` },
  ],
}

const Credits = () => (
  <div className="relative w-full min-h-screen bg-black">
    <Helmet>
      <title>Image Credits | Blender Tutor</title>
      <meta
        name="description"
        content="Every image on Blender Tutor that we did not render ourselves: author, licence and source link, with the article it appears in."
      />
      <link rel="canonical" href={`${SITE}/credits`} />
      <meta property="og:title" content="Image Credits | Blender Tutor" />
      <meta
        property="og:description"
        content="Author, licence and source for every borrowed image on Blender Tutor."
      />
      <meta property="og:url" content={`${SITE}/credits`} />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={`${SITE}/og-image.jpg`} />
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </Helmet>
    <BlogBackdrop />
    <Navbar />
    <main className="relative z-10 max-w-3xl mx-auto px-6 py-24 text-white">
      <h1 className="text-4xl font-bold mb-3">Image credits</h1>
      <p className="text-gray-300 mb-4 leading-relaxed">
        Most images in our articles are renders we made in Blender from the scripts in our
        repository. The ones below are borrowed. Each is used under an open licence, and each
        article also carries the credit under the image.
      </p>
      <p className="text-gray-300 mb-10 leading-relaxed">
        The Blender Manual is published under CC BY-SA 4.0. Where we cropped or converted a
        file for the web, that is the only change.
      </p>
      <ul className="space-y-8">
        {CREDITS.map((c) => (
          <li key={c.file} className="flex flex-col sm:flex-row gap-4 border-t border-white/10 pt-6">
            <img
              src={`/blog-images/${c.file}`}
              alt={c.title}
              loading="lazy"
              className="w-full sm:w-44 h-auto sm:h-28 object-cover rounded-lg border border-white/10"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{c.title}</h2>
              <p className="mt-1 text-sm text-gray-300 leading-relaxed">
                {c.author} /{" "}
                <a href={c.sourceUrl} className="text-orange-400 hover:underline" rel="noopener noreferrer">
                  {c.source}
                </a>
                ,{" "}
                <a href={c.licenceUrl} className="text-orange-400 hover:underline" rel="noopener noreferrer">
                  {c.licence}
                </a>
                .
              </p>
              {c.post && titleOf[c.post] && (
                <p className="mt-1 text-sm text-gray-400">
                  Used in{" "}
                  <Link to={`/blog/${c.post}`} className="text-orange-400 hover:underline">
                    {titleOf[c.post]}
                  </Link>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
    <div className="relative z-10">
      <Footer />
    </div>
  </div>
)

export default Credits
