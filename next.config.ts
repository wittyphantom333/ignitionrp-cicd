import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3', 'ssh2', 'bcryptjs'],
};

export default nextConfig;
