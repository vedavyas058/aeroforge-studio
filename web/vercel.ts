import type { VercelConfig } from "@vercel/config/v1";

// Only expose the studio, model assets and production APIs at the Vercel origin.
const url = new URL(
  process.env.AEROFORGE_RENDER_URL || "https://aeroforge-studio.onrender.com",
);
if (
  url.protocol !== "https:" ||
  !/^[a-z0-9-]+\.onrender\.com$/.test(url.hostname) ||
  url.port ||
  url.username ||
  url.password ||
  url.pathname !== "/" ||
  url.search ||
  url.hash
)
  throw Error(
    "Set AEROFORGE_RENDER_URL to the HTTPS root of your Render service.",
  );
const origin = url.origin;
export const config: VercelConfig = {
  framework: null,
  outputDirectory: "public",
  buildCommand:
    "npm ci --prefix studio && npm run build --prefix studio && node prepare.cjs",
  headers: [
    { source: "/AeroForge-Models/:name([a-f0-9]{24}).:ext", headers: [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
    ] }
  ],
  rewrites: [
    { source: "/AeroForge-Pro.html", destination: "/index.html" },
    {
      source: "/AeroForge-Models/:file.js",
      destination: origin + "/AeroForge-Models/:file.js",
    },
    ...["status", "design", "vehicle", "generations", "model"].map(
      (method) => ({
        source: "/api/" + method,
        destination: origin + "/api/" + method,
      }),
    ),
    { source: "/healthz", destination: origin + "/healthz" },
  ],
};
