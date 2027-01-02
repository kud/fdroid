import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/repo/:file(index-v2\\.json|entry\\.jar|entry\\.json|index-v1\\.jar|index-v1\\.json|index\\.jar|index\\.xml|repo-meta\\.json)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, must-revalidate",
          },
        ],
      },
      {
        source: "/repo/:file(.*\\.apk)",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/beta/repo/:file(index-v2\\.json|entry\\.jar|entry\\.json|index-v1\\.jar|index-v1\\.json|index\\.jar|index\\.xml|repo-meta\\.json)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, must-revalidate",
          },
        ],
      },
      {
        source: "/beta/repo/:file(.*\\.apk)",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
