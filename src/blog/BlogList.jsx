import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import { posts } from "./posts"
import Navbar from "../navbar/Navbar"

import Footer from "../footer/Footer"
import BlogBackdrop from "./BlogBackdrop"
const BlogList = () => {
  return (
    <div className="relative w-full min-h-screen bg-black">
      <Helmet>
        <title>Blender Tutorials &amp; Guides — Blender Tutoring Blog</title>
        <meta
          name="description"
          content="Honest, experience-based guides for learning Blender: how long it takes, essential shortcuts, the best addons, and what to make after the donut."
        />
        <link rel="canonical" href="https://www.blendertutoring.com/blog" />
        <meta property="og:title" content="Blender Tutorials &amp; Guides — Blender Tutoring Blog" />
        <meta
          property="og:description"
          content="Honest, experience-based guides for learning Blender from a working tutor."
        />
        <meta property="og:url" content="https://www.blendertutoring.com/blog" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://www.blendertutoring.com/og-image.jpg" />
      </Helmet>
      <BlogBackdrop />
      <Navbar />
      <div className="relative z-10 max-w-3xl mx-auto px-6 py-24 text-white">
        <h1 className="text-4xl font-bold mb-3">Blog</h1>
        <p className="mb-10 text-gray-400">New to the jargon? Try the <Link to="/glossary" className="text-orange-400 hover:underline">Blender glossary</Link>. Something broken? Start at <Link to="/blender-troubleshooting" className="text-orange-400 hover:underline">Blender troubleshooting</Link>. Making game art? Follow the <Link to="/blender-game-art" className="text-orange-400 hover:underline">game art path</Link>. Curious about AI? See <Link to="/blender-ai-tools" className="text-orange-400 hover:underline">Blender and AI tools</Link>.</p>
        {posts.map((post) => (
          <Link
            to={`/blog/${post.slug}`}
            key={post.slug}
            className="group flex gap-5 mb-8 rounded-xl border border-white/10 p-4 transition hover:border-orange-400/40 hover:bg-white/5"
          >
            {post.thumbnail && (
              <img
                // The card is 128x96; post.thumbnail is the 2400px social
                // image. scripts/thumbs.js writes a card-sized copy beside
                // each one, which is what belongs here — og:image still uses
                // the full-size original.
                src={post.thumbnail.replace(/\.(jpg|jpeg|png)$/i, "-thumb.jpg")}
                alt=""
                width="128"
                height="96"
                // Explicit dimensions reserve the space before the file
                // arrives, so the list does not jump as thumbnails load.
                loading="lazy"
                decoding="async"
                className="h-24 w-32 shrink-0 rounded-lg object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold transition group-hover:text-orange-400">
                {post.title}
              </h2>
              <p className="mt-1 text-sm text-gray-400">{post.date}</p>
              <p className="mt-2 text-gray-300">{post.description}</p>
            </div>
          </Link>
        ))}
      </div>
      <div className="relative z-10"><Footer /></div>
    </div>
  )
}

export default BlogList