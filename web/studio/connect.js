import { acquire } from "./collection";
import { files, decode } from "./fleet";
import variants from "./online.json";
import viewers from "./viewers.json";
import { db, norm } from "./creator";
export const networkRows = Object.keys({ ...variants, ...viewers }).sort();
export const capabilities = {
  ai: false,
  cars: false,
  setup: false,
  blender: false,
};
if (/^https?:$/.test(location.protocol)) {
  const refreshCapabilities = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch("/api/status", {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw Error("Service status " + response.status);
        const data = await response.json();
        Object.assign(capabilities, {
          ...data,
          ai: data.ai === true,
          cars: data.cars === true,
        });
        window.dispatchEvent(new Event("aeroforge-capabilities"));
        return;
      } catch {
        if (attempt < 2)
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
      }
    }
  };
  refreshCapabilities();
  window.addEventListener("online", refreshCapabilities);
}
export async function request(path, data) {
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-AeroForge": "studio" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(96000),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.error ||
        "Service unavailable or no matching generation.",
    );
  return res.json();
}
export async function convertModel(buffer, exporting = false) {
  if (!capabilities.blender)
    throw Error(
      "Start AeroForge with Start-AeroForge.cmd on a PC with Blender installed.",
    );
  if (buffer.byteLength > 120 * 1024 * 1024)
    throw Error("Maximum file size is 120 MB.");
  const res = await fetch(
    "/api/" + (exporting ? "export-blend" : "import-blend"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-AeroForge": "studio",
      },
      body: buffer,
      signal: AbortSignal.timeout(170000),
    },
  );
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.error || "Blender is unavailable.",
    );
  return res.arrayBuffer();
}
export function referencesFor(name) {
  return { assets: variants[name] || [], previews: viewers[name] || [] };
}
export async function pullVariant(entry) {
  const buf = await acquire(entry, files);
  const root = await decode(buf);
  return { buf, root };
}
export async function loadGeneration(x, gen) {
  const data = await request("model", { brand: x.brand, name: x.name, gen });
  let res = await fetch(data.url, {
    credentials: "omit",
    signal: AbortSignal.timeout(35000),
  });
  if (!res.ok || Number(res.headers.get("content-length")) > 120000000)
    throw Error("Check model access.");
  let buf = await res.arrayBuffer();
  if (buf.byteLength > 120000000) throw Error("File too large.");
  let root = await decode(buf);
  return { buf, root, watermarked: !!data.watermarked };
}
