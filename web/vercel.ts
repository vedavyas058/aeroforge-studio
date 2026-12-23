import type { VercelConfig } from "@vercel/config/v1";

// Only expose the studio, model assets and production APIs at the Vercel origin.
const url = new URL(
  process.env.AEROFORGE_RENDER_URL || "https://unconfigured.invalid",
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
  rewrites: [
    { source: "/", destination: origin + "/" },
    { source: "/AeroForge-Pro.html", destination: origin + "/" },
    {
      source: "/AeroForge-Models/:file",
      destination: origin + "/AeroForge-Models/:file",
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
