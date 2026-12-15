import type { NextConfig } from "next";

const config: NextConfig = {
  // Hosted under a path (test.deviction.tech/strix): NEXT_PUBLIC_BASE_PATH=/strix at build time. Empty here.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/+$/, "") || undefined,
  // The workspace packages ship TypeScript source. @strix/db runs only in route handlers (accounts, the
  // engine forwarder); its SQLite driver stays an external Node module.
  transpilePackages: ["@strix/shared", "@strix/db"],
  reactStrictMode: true,
  devIndicators: false,
};

export default config;
