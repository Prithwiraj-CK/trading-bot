import type { NextConfig } from "next";

/**
 * Next.js configuration for web-v2 app.
 * Transpiles workspace packages for monorepo compatibility.
 */
const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx"],
  typedRoutes: true,
  reactCompiler: true,
  transpilePackages: [
    "@trade-bot/types",
    "@trade-bot/api",
    "@trade-bot/db",
    "@trade-bot/utils",
    "@trade-bot/logger",
    "@trade-bot/redis",
  ],
  // Turbopack config (for dev mode - Next.js 16 default)
  // Empty config silences the warning about webpack config with Turbopack
  turbopack: {},
  // Webpack config (for build mode and when --webpack flag is used)
  webpack: (config) => {
    // Resolve .js imports to .ts files for workspace packages
    // This allows TypeScript files with .js extensions in imports to be resolved correctly
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
  images: {
    remotePatterns: [
      {
        // Polymarket profile images from S3
        protocol: "https",
        hostname: "polymarket-upload.s3.us-east-2.amazonaws.com",
        pathname: "/**",
      },
      {
        // DiceBear avatar fallback
        protocol: "https",
        hostname: "api.dicebear.com",
        pathname: "/**",
      },
    ],
  },
  // Proxy API routes to the API server
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
    return [
      {
        source: "/api/auth/:path*",
        destination: `${apiUrl}/api/auth/:path*`,
      },
      {
        source: "/trpc/:path*",
        destination: `${apiUrl}/trpc/:path*`,
      },
    ];
  },
};

export default nextConfig;
