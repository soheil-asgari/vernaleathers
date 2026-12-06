/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // @imgly/background-removal-node (product-image bg removal) ships native
  // addons (its own sharp + onnxruntime) that must stay external, not bundled.
  serverExternalPackages: ["@imgly/background-removal-node"],
  // Uploads are validated to <8MB per file in src/lib/storage.ts; the default
  // 1MB server-action body limit rejects most camera photos with HTTP 400.
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  async redirects() {
    return [
      { source: "/mens-bags", destination: "/men", permanent: true },
      { source: "/womens-bags", destination: "/women", permanent: true },
      { source: "/categories/mens-bags", destination: "/men", permanent: true },
      { source: "/categories/womens-bags", destination: "/women", permanent: true },
    ];
  },
};

export default nextConfig;
