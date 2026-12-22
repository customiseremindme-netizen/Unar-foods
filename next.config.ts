import type { NextConfig } from "next";

/**
 * Security headers applied to every response. Pages get their
 * Content-Security-Policy (with a per-request nonce) from src/proxy.ts;
 * API routes, which only return data, get a policy that allows nothing.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Pages opened from this site can't reach back into it (popups such as payment windows still work).
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  // Classic caching model. Pages that read the database are rendered when
  // visitors open them (the database is not available while building).
  cacheComponents: false,
  poweredByHeader: false,
  // Browser script files are named after their page folder, e.g.
  // "app/(store)/products/[slug]/page". On the live host, real browsers' requests
  // for paths with encoded brackets/parentheses came back "not found", which broke
  // every product page. Plain characters in file names avoid that entirely.
  webpack(config, { isServer, dev }) {
    if (!isServer && !dev) {
      const safe = (name: string) => name.replace(/[()[\]]/g, "_");
      config.output.filename = (data: { chunk?: { name?: string | null; id?: string | number | null } }) =>
        `static/chunks/${safe(String(data.chunk?.name ?? data.chunk?.id ?? "chunk"))}-[contenthash].js`;
      config.output.chunkFilename = (data: { chunk?: { name?: string | null; id?: string | number | null } }) =>
        `static/chunks/${safe(String(data.chunk?.name ?? data.chunk?.id ?? "chunk"))}.[contenthash].js`;
    }
    return config;
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [70, 75, 85],
    // Photo URLs never change once published (uploads get a new id), so keep them 30 days.
    minimumCacheTTL: 2592000,
  },
  serverExternalPackages: ["sharp", "nodemailer", "mysql2"],
  experimental: {
    // Image uploads in the dashboard (photos are pre-shrunk in the browser).
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;
