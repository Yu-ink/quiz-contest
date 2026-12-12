import type { NextConfig } from "next";

// cacheComponents는 켜지 않는다(docs/DESIGN.md 1절).
// 켜면 앞 화면을 <Activity hidden>으로 DOM에 남겨 data-testid가 화면에 겹쳐 생길 수 있다.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
