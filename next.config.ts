import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  /**
   * App pages are session-specific and rebuilt on every deploy, so an edge or browser
   * cache that stores the HTML serves a page whose script hashes no longer exist. That
   * is what produced blank screens and "Application error" right after a release.
   * Pages must always revalidate with the server; hashed static assets stay cacheable.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-cache, no-store, max-age=0, must-revalidate" }],
        missing: [{ type: "header", key: "next-router-prefetch" }],
      },
      {
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
