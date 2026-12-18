import type { NextConfig } from "next";
const api =
  process.env.API_BASE_URL ??
  `http://127.0.0.1:${process.env.API_PORT ?? 8601}`;
  
const nextConfig: NextConfig = {
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  devIndicators: false,
  // The Python API (cascade/api.py) starts Kaggle jobs and keeps results; the browser only ever talks to this app
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
};

export default nextConfig;
