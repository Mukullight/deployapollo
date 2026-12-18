import type { NextConfig } from "next";
const api =
  process.env.API_BASE_URL ??
  `http://127.0.0.1:${process.env.API_PORT ?? 8401}`;

const nextConfig: NextConfig = {
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  devIndicators: false,
  // dashboard.py starts runs and keeps the results; the browser only ever talks to this app
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
};

export default nextConfig;
