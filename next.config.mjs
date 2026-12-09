import createMDX from '@next/mdx'
import rehypeSlug from 'rehype-slug'

const withMDX = createMDX({
  options: {
    // Every topic heading gets an id derived from its text ("Why buckets collide"
    // becomes #why-buckets-collide), so links can point at a section: the
    // assessment's "Review: <section>" links and any cross-topic link.
    rehypePlugins: [rehypeSlug],
  },
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  pageExtensions: ['js', 'jsx', 'ts', 'tsx', 'md', 'mdx'],
  // A stray package-lock.json in the parent VSCode folder (belongs to an
  // unrelated ops-synthesis.js script) makes Next.js misdetect the
  // workspace root. Pin it explicitly instead of touching that file.
  outputFileTracingRoot: import.meta.dirname,
}

export default withMDX(nextConfig)
