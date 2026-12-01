/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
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
