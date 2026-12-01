import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app runs fully in the browser, so it is exported as a static site (folder: out).
  output: "export",
};

export default nextConfig;
