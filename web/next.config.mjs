/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite compilar en otra carpeta sin pisar la de `npm run dev` si está en marcha
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // no generar AGENTS.md en el repo
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
