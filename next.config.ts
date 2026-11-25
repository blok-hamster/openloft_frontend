import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  turbopack: {
    // Pin Turbopack to the frontend directory so parent lockfiles (e.g. in $HOME)
    // never pull the workspace root out of this package.
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
