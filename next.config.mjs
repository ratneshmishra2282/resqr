/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fix "inferred workspace root" warning when there are multiple lockfiles
  outputFileTracingRoot: process.cwd(),

  // Do NOT set output: 'standalone' — the app uses a custom Express server
  // which is incompatible with standalone output mode.
};

export default nextConfig;
