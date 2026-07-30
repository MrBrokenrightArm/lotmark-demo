/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The front-end talks ONLY to the BFF /api/v1 contract (Plan Part 0 §0.3 D-1/D-2).
  // In demo mode those routes are served in-process (app/api/v1/*). In prod, set
  // NEXT_PUBLIC_API_BASE to the real BFF origin — no component code changes (the swap seam).
};

export default nextConfig;
