import type { NextConfig } from "next";

const config: NextConfig = {
  // The workspace packages ship TypeScript source. @strix/db runs only in route handlers (accounts, the
  // engine forwarder); its SQLite driver stays an external Node module.
  transpilePackages: ["@strix/shared", "@strix/db"],
  reactStrictMode: true,
  devIndicators: false,
};

export default config;
