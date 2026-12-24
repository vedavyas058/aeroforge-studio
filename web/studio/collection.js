import * as T from "three";
import entries from "./collection.json";
export const catalog = Object.fromEntries(entries.map((e) => [e.name, e]));
export const byId = new Map(entries.map((e) => [e.uid, e]));
const readers = new Map();
window.AeroForgeGLB = (uid, b64) => {
  const accept = readers.get(uid);
  if (!accept) return;
  const raw = atob(b64),
    view = new Uint8Array(raw.length);
  for (let i = 0; i < view.length; i++) view[i] = raw.charCodeAt(i);
  accept(view.buffer);
};
const pending = new Map();
function disk(e) {
  if (!pending.has(e.uid))
    pending.set(
      e.uid,
      localScript(e).finally(() => pending.delete(e.uid)),
    );
  return pending.get(e.uid);
}
function localScript(e) {
  return new Promise((resolve, reject) => {
    let script = document.createElement("script");
    function finish(x) {
      readers.delete(e.uid);
      script.remove();
      clearTimeout(timeout);
      if (x instanceof ArrayBuffer && x.byteLength === e.bytes) resolve(x);
      else reject(Error("Model pack unavailable"));
    }
    const timeout = setTimeout(finish, 18000);
    readers.set(e.uid, finish);
    script.onerror = () => finish();
    script.onload = () => {
      if (readers.has(e.uid)) finish();
    };
    script.src = "./AeroForge-Models/" + e.uid + ".js";
    document.head.append(script);
  });
}
export async function acquire(e, files) {
  // Packed offline model scripts are only present in a local source folder.
  // In the hosted studio skip the guaranteed 18 second script timeout and use
  // the validated catalog source or server proxy directly.
  if (e.local && !/^https?:$/.test(location.protocol))
    try {
      return await disk(e);
    } catch {}
  let saved = await files(e.uid).catch(() => null);
  if (
    saved &&
    saved.byteLength > 20 &&
    new DataView(saved).getUint32(0, true) === 0x46546c67
  )
    return saved;
  const source =
    "https://huggingface.co/datasets/allenai/objaverse/resolve/main/" + e.path;
  const requests = [
    (signal) =>
      fetch(source, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
        credentials: "omit",
      }),
  ];
  if (location.protocol.startsWith("http"))
    requests.push((signal) =>
      fetch("/api/vehicle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: e.uid }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(75000)]),
      }),
    );
  if (e.local)
    document.getElementById("loading").textContent =
      "Local pack missing · Checking online model…";
  const controllers = requests.map(() => new AbortController());
  try {
    return await Promise.any(
      requests.map(async (request, index) => {
        const res = await request(controllers[index].signal);
        if (!res.ok || +res.headers.get("content-length") > 140000000)
          throw Error();
        const buf = await res.arrayBuffer(),
          d = new DataView(buf);
        if (
          buf.byteLength > 140000000 ||
          d.getUint32(0, true) != 0x46546c67 ||
          d.getUint32(8, true) != buf.byteLength
        )
          throw Error();
        const meta = JSON.parse(
          new TextDecoder().decode(
            new Uint8Array(buf, 20, d.getUint32(12, true)),
          ),
        );
        if (!meta.asset?.extras?.source?.includes(e.uid)) throw Error();
        return buf;
      }),
    );
  } catch {
    // Keep the diagnostic below generic; model sources are untrusted input.
  } finally {
    controllers.forEach((controller) => controller.abort());
  }
  throw Error(
    "No usable file from the model pack or online source. Keep AeroForge-Models beside the app or import a GLB.",
  );
}
export function finishMaterials(a, n, key, paint, c) {
  if (key === "xuv" && a.map && c.paint !== paint) {
    a.onBeforeCompile = (shader) => {
      shader.uniforms.bodyTint = { value: new T.Color(c.paint) };
      shader.fragmentShader =
        "uniform vec3 bodyTint;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          "#include <map_fragment>\n float mask=smoothstep(.02,.12,min(diffuseColor.r,diffuseColor.g)-diffuseColor.b);diffuseColor.rgb=mix(diffuseColor.rgb,bodyTint*diffuseColor.r*1.3,mask);",
        );
    };
    a.customProgramCacheKey = () => "xuvColor";
  }
  if (key === "roxx") {
    let setup = {
      Color_M07: ["#202025", 0.04, 0.78],
      Color_M08: ["#23252b", 0.13, 0.55],
      Black_Tinted_Glass: ["#192330", 0.44, 0.15],
      "Silver_-_Less_Glossy": ["#bbbbbe", 0.86, 0.26],
      Rim_Ring_Color: ["#26272b", 0.6, 0.38],
      Roof_Color: ["#16181c", 0.12, 0.52],
      Color_M06: ["#323439", 0.32, 0.38],
      Color_M04: ["#4a4c51", 0.54, 0.35],
    }[n];
    if (setup) {
      a.color.set(setup[0]);
      a.metalness = setup[1];
      a.roughness = setup[2];
    }
  }
  if (key === "thar") {
    if (a.emissiveIntensity) a.emissiveIntensity = 0.1;
    if (a.map && !/(38|42|39)SG/.test(n)) {
      a.onBeforeCompile = (shader) => {
        shader.uniforms.bodyTint = { value: new T.Color(c.paint) };
        shader.fragmentShader =
          "uniform vec3 bodyTint;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            "#include <map_fragment>\n float mask=smoothstep(.04,.16,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));diffuseColor.rgb=mix(diffuseColor.rgb,bodyTint*(diffuseColor.r*1.6),mask);",
          );
      };
      a.customProgramCacheKey = () => "tharColor";
      if (/(2|44|4|3|1)SG/.test(n)) {
        a.metalness = 0.53;
        a.roughness = c.matte ? 0.66 : 0.264;
      }
    }
    if (/39SG/.test(n)) {
      a.color.set(
        ["#acaeba", "#d6d6d6", "#97623e", "#59687f"][c.wheel] || "#acaeba",
      );
      a.metalness = 0.84;
      a.roughness = 0.27;
    }
    if (/41SG/.test(n)) {
      a.color.set("#34465a");
      a.opacity = 0.58;
      a.roughness = 0.12;
      a.metalness = 0.3;
      a.depthWrite = false;
    }
  }
  if (byId.has(key)) {
    if (/^(?:edge_color|edgecolour)/i.test(n)) {
      a.visible = false;
    }
    if (/tire|tyre|rubber|pneu|rezina/i.test(n) && !a.map) {
      a.color.set("#25262a");
      a.metalness = 0.04;
      a.roughness = 0.76;
    }
    if (
      /(?:windshield|windscreen|glass_black|black_tinted_glass)/i.test(n) &&
      !a.map
    ) {
      a.color.set("#1b2633");
      a.metalness = 0.43;
      a.roughness = 0.16;
    }
  }
}

// Model authors use different material names. Look at surface coverage and colour as well.
// Work in the canonical vehicle axes before scaling, ignoring the underbody and wheels.
export function paintSurfaces(root, bounds, size, preferred) {
  const candidates = new Map(),
    tokens =
      /glass|windscreen|window|tire|tyre|rubber|wheel|seat|dash|interior|brake|chrome|decal|mirror|rim|carbon|edge.color|emissive|light|black|leather|logo|caliper|trim|headlamp/i;
  root.traverse((o) => {
    if (
      !o.isMesh ||
      !o.material?.color ||
      o.material.transparent ||
      tokens.test(o.material.name)
    )
      return;
    const m = o.material,
      g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    let box = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    let info = candidates.get(m) || { m, b: new T.Box3(), verts: 0 };
    info.b.union(box);
    info.verts += g.attributes.position.count;
    candidates.set(m, info);
  });
  let scored = [...candidates.values()]
    .map(({ m, b, verts }) => {
      let v = b.getSize(new T.Vector3()).divide(size),
        bottom = (b.min.y - bounds.min.y) / size.y;
      let color = m.color,
        light = Math.max(color.r, color.g, color.b),
        chroma = light - Math.min(color.r, color.g, color.b);
      let direct = preferred.test(m.name || "");
      let score =
        (direct ? 4 : 0) +
        v.x +
        v.y * 0.6 +
        v.z +
        chroma * 1.6 +
        Math.min(0.45, verts / 60000);
      if (
        v.x < 0.54 ||
        v.z < 0.51 ||
        v.y < 0.18 ||
        light < 0.022 ||
        bottom < 0.03
      )
        score -= 3;
      return { m, score };
    })
    .sort((a, b) => b.score - a.score);
  const top = scored[0];
  if (!top || top.score < 1.9) return null;
  // Multipart scans often split the painted shell across several generic materials.
  // Collect broad, body-height surfaces near the best body score while excluding
  // trim, glass, wheels and low underbody pieces above.
  return new Set(
    scored
      .filter(({ m, score }) => {
        const v = candidates.get(m).b.getSize(new T.Vector3()).divide(size);
        return (
          v.x >= 0.28 &&
          v.z >= 0.3 &&
          v.y >= 0.13 &&
          (preferred.test(m.name || "") ||
            score >= Math.max(1.72, top.score - 0.72))
        );
      })
      .map(({ m }) => m),
  );
}
