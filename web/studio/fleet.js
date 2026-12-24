import { wheelLocations, fallbackSurface, vinyl } from "./finish";
import { hardtop } from "./detailing";
import spoilerFaces from "./f599-kit.json";
const wingless = new WeakMap();
import { kit, restyle } from "./kit";
// Car-specific assets, held separately from synthesized studies.
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import packs from "./packed.json";
import {
  catalog,
  byId,
  acquire,
  paintSurfaces,
  finishMaterials,
} from "./collection";
export const specs = {
  "Mahindra Thar": [
    "thar",
    3.985,
    1.82,
    1.855,
    1750,
    130,
    "Inline-4",
    "AWD",
    "#373c49",
    0,
    "^aiStandardSurface(21|33)SG$",
  ],
  "Mahindra Thar Roxx": [
    "roxx",
    4.43,
    1.87,
    1.92,
    1980,
    172,
    "Inline-4",
    "AWD",
    "#526568",
    0,
    "Carpaint_Flakes_White",
  ],
  "Mahindra XUV 3XO": [
    "xuv",
    3.99,
    1.82,
    1.65,
    1320,
    110,
    "Inline-3",
    "FWD",
    "#ddac31",
    0,
    "^paint$",
  ],
  "BMW M5": [
    "m5",
    4.96,
    1.9,
    1.48,
    1870,
    600,
    "V8",
    "AWD",
    "#325399",
    0,
    "CarPaint_Max",
  ],
  "BMW M8": [
    "m8",
    4.87,
    1.91,
    1.36,
    1910,
    617,
    "V8",
    "AWD",
    "#266768",
    0,
    "Paint_Material",
  ],
  "Ferrari 599 GTO": [
    "f599",
    4.71,
    1.96,
    1.33,
    1605,
    661,
    "V12",
    "RWD",
    "#df1e27",
    0,
    "^body[.]002",
  ],
  "BMW M4 Competition": [
    "bmw",
    4.79,
    1.89,
    1.39,
    1725,
    503,
    "Inline-6",
    "RWD",
    "#c6d3e3",
    0,
    "body151|^Mesheszx1Mtl$",
  ],
  "BMW X6 M": [
    "x6",
    4.94,
    2,
    1.69,
    2300,
    606,
    "V8",
    "AWD",
    "#254e99",
    0,
    "^body$",
  ],
  "Ford GT40": [
    "gt40",
    4.07,
    1.78,
    1.04,
    1040,
    410,
    "V8",
    "RWD",
    "#7194bc",
    0,
    "paint",
  ],
  "Bugatti Bolide": [
    "bolide",
    4.76,
    2,
    1.18,
    1460,
    1578,
    "W16",
    "AWD",
    "#225ea2",
    0,
    "paint",
  ],
  "Lancia Rally 037": [
    "lancia",
    3.92,
    1.85,
    1.25,
    1180,
    205,
    "Inline-4",
    "RWD",
    "#d12b36",
    0,
    "Meshpart3Mtl",
  ],
  "Dodge Challenger": [
    "dodge",
    5,
    1.92,
    1.45,
    1870,
    375,
    "V8",
    "RWD",
    "#c52833",
    0,
    "paint",
  ],
  "Tesla Roadster": [
    "tesla",
    4.43,
    2,
    1.22,
    1890,
    800,
    "Electric",
    "AWD",
    "#ef2435",
    0,
    "paint",
  ],
  "Toyota Supra": [
    "supra",
    4.52,
    1.81,
    1.27,
    1570,
    320,
    "Inline-6",
    "RWD",
    "#d55515",
    0,
    "paint",
  ],
  "Ferrari 488 GTB": [
    "ferrari",
    4.57,
    1.95,
    1.21,
    1475,
    661,
    "V8",
    "RWD",
    "#e4192d",
    0,
    "body_color",
  ],
};
for (let k of Object.keys(specs)) if (!packs[specs[k][0]]) delete specs[k];
for (let e of Object.values(catalog)) {
  const [l, w, h, kg, hp, kind, drive, paint, litres, pos] = e.spec;
  specs[e.name] = [
    e.uid,
    l,
    w,
    h,
    kg,
    hp,
    kind,
    drive,
    paint,
    e.turn,
    e.material || "car.?paint|^body([.][0-9]+)?$|^exterior$",
  ];
}
export function bytes(key) {
  const value = packs[key];
  if (value?.startsWith("/AeroForge-Models/"))
    return fetch(value).then((response) => {
      if (!response.ok) throw Error("Car download failed: " + response.status);
      return response.arrayBuffer();
    });
  return Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0)).buffer;
}
export function environment() {
  let d = new RGBELoader().parse(bytes("room")),
    tex = new T.DataTexture(
      d.data,
      d.width,
      d.height,
      T.RGBAFormat,
      T.HalfFloatType,
    );
  tex.colorSpace = T.LinearSRGBColorSpace;
  tex.flipY = true;
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
export function asset(c) {
  return c.meshID || (!c.original && specs[c.brand + " " + c.name]?.[0]) || "";
}
export function tuneSpec(c) {
  let s = specs[c.brand + " " + c.name];
  if (!s) return c;
  let [key, l, w, h, kg, hp, motor, drive, paint] = s;
  let extra = byId.get(key);
  return {
    ...c,
    studioVersion: 3,
    litres: extra?.spec?.[8] || { thar: 2.2, roxx: 2.2, xuv: 1.2 }[key],
    type:
      c.brand === "Hummer"
        ? "SUV"
        : c.name === "L200"
          ? "Pickup"
          : key == "x6"
            ? "SUV"
            : key == "tesla"
              ? "Sports car"
              : c.type,
    l,
    w,
    h,
    kg,
    hp: Math.round(
      hp * (c.trim == "Base" ? 0.87 : c.trim == "Track" ? 1.12 : 1),
    ),
    motor,
    drive,
    paint,
    tyre: "Sport",
    pos:
      extra?.spec?.[9] ||
      (["gt40", "bolide", "ferrari", "lancia"].includes(key) ? "Mid" : "Front"),
    wing: false,
    diff: c.trim == "Track",
    split: c.trim == "Track",
    skirt: c.trim == "Track",
    cover: false,
  };
}
let store;
export async function files(k, body) {
  store ??= new Promise((resolve, reject) => {
    let r = indexedDB.open("AeroForgeModels", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("glbs");
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
  let db = await store;
  return new Promise((resolve, reject) => {
    let tx = db.transaction("glbs", body ? "readwrite" : "readonly"),
      s = tx.objectStore("glbs"),
      r = body ? s.put(body, k) : s.get(k);
    tx.oncomplete = () => resolve(r.result);
    tx.onabort = () => reject(tx.error);
  });
}
export async function decode(buf) {
  if (!buf) throw Error("Mesh missing from this browser");
  let h = new DataView(buf);
  if (
    h.byteLength < 24 ||
    h.getUint32(0, true) != 0x46546c67 ||
    h.getUint32(8, true) != h.byteLength
  )
    throw Error("Choose a valid binary glTF file.");
  let j = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buf, 20, h.getUint32(12, true))),
  );
  if (
    [...(j.buffers || []), ...(j.images || [])].some(
      (m) => m.uri && !m.uri.startsWith("data:"),
    )
  )
    throw Error(
      "External resources are unsupported. Embed textures in the GLB.",
    );
  let loader = new GLTFLoader(
    new T.LoadingManager().setURLModifier((url) => {
      if (!/^(blob:|data:)/.test(url)) throw Error("External file blocked");
      return url;
    }),
  ).setMeshoptDecoder(MeshoptDecoder);
  let root = (await loader.parseAsync(buf, "")).scene;
  root.updateMatrixWorld(true);
  let size = new T.Box3().setFromObject(root, true).getSize(new T.Vector3());
  if (![size.x, size.y, size.z].every((x) => Number.isFinite(x) && x > 0))
    throw Error("Empty model bounds.");
  root.traverse((o) => {
    if (o.isLight) o.visible = false;
  });
  return {
    root,
    alongZ: size.z > size.x,
    bounds: new T.Box3().setFromObject(root, true),
    uid: String(j.asset?.extras?.source || "").match(/[a-f0-9]{32}/)?.[0],
  };
}
export function previewDirection(src) {
  // Compare the upper surfaces near either end. Low hoods usually identify the nose.
  const pos = new T.Vector3(),
    ax = src.alongZ ? "z" : "x",
    min = src.bounds.min,
    max = src.bounds.max;
  const ends = [new Float32Array(16), new Float32Array(16)];
  src.root.traverse((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.position;
    for (
      let j = 0;
      j < a.count;
      j += Math.max(1, Math.floor(a.count / 32000))
    ) {
      pos.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld);
      const x = (pos[ax] - min[ax]) / (max[ax] - min[ax]),
        idx = Math.floor((Math.min(x, 1 - x) - 0.025) * 80);
      if (idx < 0 || idx >= 16) continue;
      const band = ends[+(x > 0.5)];
      band[idx] = Math.max(band[idx], (pos.y - min.y) / (max.y - min.y));
    }
  });
  const [lo, hi] = ends.map((end) => end.reduce((s, q) => s + q, 0));
  return (src.alongZ ? hi > lo : lo > hi) ? 2 : 0;
}
let cache = new Map(),
  sessions = new Map();
export function pinSession(key, source) {
  sessions.set(key, source);
  if (sessions.size > 2) sessions.delete(sessions.keys().next().value);
}
export async function ready(key) {
  if (sessions.has(key)) return sessions.get(key);
  if (!cache.has(key)) {
    let p = (async () => {
      let entry = byId.get(key);
      let buf = packs[key]
        ? await bytes(key)
        : entry
          ? await acquire(entry, files)
          : await files(key);
      let src = await decode(buf);
      if (entry && (!entry.local || buf.byteLength !== entry.bytes)) {
        let v = new T.Box3()
            .setFromObject(src.root, true)
            .getSize(new T.Vector3()),
          a = v.y / Math.max(v.x, v.z),
          b = Math.min(v.x, v.z) / Math.max(v.x, v.z);
        if (a < 0.18 || a > 0.7 || b < 0.29 || b > 0.68)
          throw Error("Unexpected model proportions. Try an alternate source.");
        files(key, buf).catch(() => {});
      }
      return src;
    })();
    if (cache.size >= 3) {
      let [id, old] = cache.entries().next().value;
      cache.delete(id);
      old
        .then(({ root }) =>
          root.traverse((o) => {
            if (o.isMesh) {
              o.geometry?.dispose();
              for (let m of [].concat(o.material || [])) {
                for (let t of Object.values(m)) if (t?.isTexture) t.dispose();
                m.dispose();
              }
            }
          }),
        )
        .catch(() => {});
    }
    cache.set(key, p);
    try {
      await p;
    } catch (e) {
      cache.delete(key);
      throw e;
    }
  }
  return cache.get(key);
}
import { patchMeshes } from "./mesh-parts";
export function fit(src, c, mode) {
  let s = c.meshID ? null : specs[c.brand + " " + c.name],
    root = src.root.clone(),
    pivot = new T.Group(),
    car = new T.Group();
  pivot.add(root);
  pivot.rotation.y =
    (src.alongZ ? -Math.PI / 2 : 0) + ((c.turn ?? (s?.[9] || 0)) * Math.PI) / 2;
  const modelName = s ? c.brand + " " + c.name : "",
    shell = modelName === "Hummer H2";
  // Orient the axes of the three scans before measuring paint bounds and wheel centers.
  pivot.rotation.order = "ZYX";
  pivot.rotation.z =
    ({ "Mitsubishi L200": -0.263, "ZAZ 968": 0.157 }[modelName] || 0) *
    (c.turn != null && c.turn !== s?.[9] ? -1 : 1);
  if (modelName === "Pontiac Gto") pivot.rotation.y += 0.706;
  if (s?.[0] == "x6") {
    let remove = [];
    root.traverse((o) => {
      if (o.material?.name?.includes("M5CompetitionReward")) remove.push(o);
    });
    remove.forEach((o) => o.removeFromParent());
  }
  let bounds = new T.Box3().setFromObject(pivot, true),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  pivot.position.set(-center.x, -bounds.min.y, -center.z);
  if (shell) pivot.position.y += size.x * 0.039;
  car.add(pivot);
  car.scale.setScalar(c.l / size.x);
  let hScale = c.h / (s?.[3] || c.sourceHeight || c.h),
    wScale = c.w / (s?.[2] || c.sourceWidth || c.w);
  car.scale.y *= hScale;
  car.scale.z *= wScale;
  let y = c.height / 1000;
  const re = new RegExp(s?.[10] || "paint|body|shell|exterior", "i");
  let collectionCar = byId.has(s?.[0]) || !!c.meshID;
  if (src.autoPanel === undefined) {
    src.autoPanel = paintSurfaces(root, bounds, size, re);
    if (!src.autoPanel) {
      const fallback = fallbackSurface(root);
      src.autoPanel = fallback ? new Set([fallback]) : new Set();
    }
    root.traverse((o) => {
      if (
        o.isMesh &&
        /^(?:bodypaint|body_paint|carpaint)$/i.test(o.material?.name)
      ) src.autoPanel.add(o.material);
    });
  }
  let materials = new Map();
  function apply(m) {
    if (materials.has(m)) return materials.get(m);
    let a = m.clone(),
      n = m.name || "";
    const index = materials.size;
    const override = c.panelPaint?.[index];
    let match = Number.isInteger(c.paintIndex)
      ? index === c.paintIndex
      : c.paintSlot
        ? c.paintSlot === n
        : collectionCar
          ? src.autoPanel.has(m) || re.test(n)
          : re.test(n) ||
            ((c.fullWrap || c.customPaint || c.stripe || c.matte) &&
              src.autoPanel.has(m));
    if (
      match &&
      a.color &&
      (!collectionCar ||
        c.fullWrap ||
        c.customPaint ||
        c.paintSlot ||
        Number.isInteger(c.paintIndex) ||
        (s && c.paint !== s[8]) ||
        c.matte)
    ) {
      let mapped =
        collectionCar &&
        a.map &&
        !c.paintSlot &&
        !c.livery &&
        !Number.isInteger(c.paintIndex) &&
        !c.fullWrap;
      if (mapped) {
        a.color.set(c.paint);
        a.metalness = 0.3;
        a.roughness = c.matte ? 0.68 : 0.27;
        a.onBeforeCompile = (shader) => {
          shader.uniforms.panelColor = { value: new T.Color(c.paint) };
          shader.fragmentShader =
            "uniform vec3 panelColor;\n" +
            shader.fragmentShader.replace(
              "#include <map_fragment>",
              "#include <map_fragment>\n vec3 pigment=sampledDiffuseColor.rgb;float lum=dot(pigment,vec3(.2126,.7152,.0722));diffuseColor.rgb=panelColor*clamp(.4+lum*.76,.36,1.12);",
            );
        };
        a.customProgramCacheKey = () => "bodyTint";
      } else {
        let q = new T.MeshPhysicalMaterial({
          color: c.paint,
          metalness: 0.62,
          roughness: c.matte ? 0.65 : 0.235,
          clearcoat: c.matte ? 0.08 : 1,
          clearcoatRoughness: 0.105,
          normalMap: a.normalMap,
          side: a.side,
          name: n,
        });
        if (c.livery && a.map) {
          q.map = a.map;
          q.color.set("#ffffff");
        }
        a = q;
      }
    } else if (collectionCar && match && a.color && !a.map) {
      a.metalness = 0.48;
      a.roughness = 0.238;
    }
    if (
      a.color &&
      !Number.isInteger(c.paintIndex) &&
      !(match && (c.fullWrap || (collectionCar && c.customPaint)))
    )
      finishMaterials(a, n, s?.[0], s?.[8], c);
    if (/m8rim0011Mtl/i.test(n) && a.color) {
      a.color.setHex(0x141414);
      a.metalness = 0.05;
      a.roughness = 0.78;
    }
    if (
      c.wheel &&
      /rim1Mtl|alloy|^rim|SsrFormula|Wheel1A|^Wheel1/i.test(n) &&
      a.color
    ) {
      a.color.set(["#484950", "#d0d4d9", "#ce9052", "#6c7891"][c.wheel]);
      a.metalness = 0.72;
      a.roughness = 0.25;
    }
    if (/window|glass_gray/i.test(n) && a.transparent) {
      a.opacity = Math.max(0.47, a.opacity);
      a.depthWrite = false;
      a.roughness = 0.12;
    }
    if (/led111|runninglight|daylight/i.test(n) && a.emissive) {
      a.emissive.set(0xe1f3ff);
      a.emissiveIntensity = 2;
    }
    if (
      c.tint &&
      a.color &&
      /window|glazing|windscreen|windshield|glass|41SG/i.test(n) &&
      !/light|lamp/i.test(n)
    ) {
      a.color.set("#101522");
      a.opacity = 0.9;
      a.roughness = 0.12;
    }
    if (mode == "Pressure") {
      a = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { len: { value: c.l }, ht: { value: c.h } },
        vertexShader:
          "varying vec3 wp; varying vec3 wn;void main(){vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader:
          "varying vec3 wp;varying vec3 wn;uniform float len,ht;void main(){float p=clamp(.36-.4*wp.y/ht+.6*max(0.,-wn.x)*smoothstep(0.,.4,-wp.x/len)+.3*exp(-pow(abs(wp.x/len+.45)*13.,2.)),0.,1.);vec3 a=mix(vec3(.06,.22,.91),vec3(.02,.94,.84),min(p*2.,1.));vec3 b=mix(a,vec3(1.,.06,.015),max(p*2.-1.,0.));gl_FragColor=vec4(b*(.74+.26*abs(wn.y)),1.);}",
      });
    }
    if (override && index !== c.paintIndex && mode !== "Pressure") {
      a = new T.MeshPhysicalMaterial({
        color: override,
        roughness: c.matte ? 0.73 : 0.255,
        metalness: 0.5,
        clearcoat: c.matte ? 0.05 : 0.95,
        side: a.side,
        name: n,
      });
    }
    a.userData = { ...a.userData, paintIndex: index };
    if (match && mode !== "Pressure") {
      if (c.stripe) vinyl(a, c);
      if (c.matte) a.roughness = 0.8;
      if (c.customPaint && a.emissive) a.emissive.set(0);
    }
    materials.set(m, a);
    return a;
  }
  root.traverse((o) => {
    if (o.isLine || o.isPoints) o.visible = false;
    if (!o.isMesh) return;
    if (o.material?.name == "Mesheslivery1Mtl" && !c.livery) o.visible = false;
    // Remove the separate stock wing islands on the 599 when fitting a replacement.
    if (asset(c) === "f599" && c.wing && o.geometry.index) {
      let src = o.geometry,
        remove = spoilerFaces[src.attributes.position.count];
      if (remove) {
        if (!wingless.has(src)) {
          let ids = new Set(remove),
            filtered = [],
            idx = src.index.array;
          for (let i = 0; i < idx.length; i += 3)
            if (!ids.has(idx[i])) filtered.push(idx[i], idx[i + 1], idx[i + 2]);
          let clean = src.clone();
          clean.setIndex(filtered);
          wingless.set(src, clean);
        }
        o.geometry = wingless.get(src);
      }
    }
    o.userData.sharedGeometry = true;
    o.material = Array.isArray(o.material)
      ? o.material.map(apply)
      : apply(o.material);
  });
  let model = new T.Group();
  model.add(car);
  car.position.y = y;
  if (y) {
    car.scale.y *= 1 - y / c.h;
    car.position.y = 0;
  }
  let m = new T.MeshStandardMaterial({
    color: 0x15161a,
    metalness: 0.47,
    roughness: 0.29,
  });
  function box(x, y, z, w, h, d, angle = 0) {
    let a = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    a.position.set(x, y, z);
    a.rotation.z = angle;
    model.add(a);
  }
  let l = c.l,
    w = c.w,
    h = size.y * car.scale.y;
  if (asset(c) === "thar") hardtop(model, c, mode);
  if (shell) {
    // This file contains only the shell. Add tyres beneath its open arches at measured positions.
    const L = size.x,
      axles = [
        [-0.325, 0.092, 0.252, 0.092],
        [0.321, 0.092, 0.252, 0.092],
      ];
    for (let [x, y, z] of axles)
      for (let sign of [-1, 1]) {
        const tyre = new T.Mesh(
          new T.CylinderGeometry(0.092 * L, 0.092 * L, 0.074 * L, 64),
          new T.MeshStandardMaterial({ color: 0x18191c, roughness: 0.82 }),
        );
        tyre.rotation.x = Math.PI / 2;
        tyre.position.set(x * L, y * L, sign * (z - 0.04) * L);
        car.add(tyre);
        const liner = new T.Mesh(
          new T.CylinderGeometry(0.107 * L, 0.107 * L, 0.038 * L, 48),
          new T.MeshStandardMaterial({ color: 0x111217, roughness: 0.93 }),
        );
        liner.rotation.x = Math.PI / 2;
        liner.position.set(x * L, 0.108 * L, sign * 0.148 * L);
        car.add(liner);
        for (let band of [-1, 0, 1]) {
          const tread = new T.Mesh(
            new T.CylinderGeometry(
              0.0929 * L,
              0.0929 * L,
              0.014 * L,
              72,
              1,
              true,
            ),
            tyre.material,
          );
          tread.rotation.x = Math.PI / 2;
          tread.position.copy(tyre.position);
          tread.position.z += band * 0.019 * L;
          car.add(tread);
        }
        for (let side of [-1, 1]) {
          const ring = new T.Mesh(
            new T.TorusGeometry(0.082 * L, 0.01 * L, 10, 64),
            tyre.material,
          );
          ring.position.copy(tyre.position);
          ring.position.z += side * 0.029 * L;
          car.add(ring);
        }
      }
    box(0, 0.097 * l, 0, 0.76 * l, 0.076 * l, 0.305 * l);
    box(0, 0.069 * l, 0, 0.441 * l, 0.037 * l, 0.46 * l);
    wheelFaces(car, { ...c, wheel: c.wheel || 1 }, L, axles);
    model.userData.fittedAxles = 2;
    model.userData.fittedWheelLocations = axles;
    h += 0.039 * c.l;
  } else if (c.wheel || c.rimImage) {
    let preset = !c.meshID && !c.turn && mounts[asset(c)];
    const key = "axles" + (c.turn ?? s?.[9] ?? 0);
    const measured = (src[key] ??= wheelLocations(pivot, size.x));
    let locations = preset
      ? preset.map(([x, y, z]) => {
          const nearest = measured.reduce(
            (best, candidate) =>
              !best || Math.abs(candidate[0] - x) < Math.abs(best[0] - x)
                ? candidate
                : best,
            null,
          );
          return [x, y, z, nearest?.[3] || y * hRadius(c)];
        })
      : measured;
    if (modelName === "Mitsubishi L200")
      locations = [
        [-0.354, 0.082, 0.217, 0.082 * hRadius(c)],
        [0.22, 0.082, 0.217, 0.082 * hRadius(c)],
      ];
    if (modelName === "Pontiac Gto")
      locations = [
        [-0.29, 0.071, 0.206, 0.071 * hRadius(c)],
        [0.262, 0.071, 0.206, 0.071 * hRadius(c)],
      ];
    if (modelName === "ZAZ 968")
      locations = [
        [-0.326, 0.078, 0.253, 0.078 * hRadius(c)],
        [0.212, 0.078, 0.253, 0.078 * hRadius(c)],
      ];
    wheelFaces(car, { ...c, wheel: c.wheel || 1 }, size.x, locations);
    model.userData.fittedAxles = locations.length;
    model.userData.fittedWheelLocations = locations;
  }
  if (c.split) {
    let curve = new T.Shape(),
      z = w * 0.482;
    curve.moveTo(-l * 0.397, -z);
    curve.lineTo(-l * 0.451, -z);
    curve.quadraticCurveTo(-l * 0.513, -z * 0.765, -l * 0.511, 0);
    curve.quadraticCurveTo(-l * 0.513, z * 0.765, -l * 0.451, z);
    curve.lineTo(-l * 0.397, z);
    curve.closePath();
    let blade = new T.Mesh(
      new T.ExtrudeGeometry(curve, {
        depth: 0.021,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 3,
      }),
      new T.MeshStandardMaterial({
        color: 0x090b10,
        roughness: 0.65,
        metalness: 0.12,
      }),
    );
    blade.rotation.x = -Math.PI / 2;
    const lift = /SUV|Pickup|Van/.test(c.type) ? Math.max(0.06, h * 0.105) : 0;
    blade.position.y = 0.068 + lift + y;
    for (let side of [-1, 1])
      box(
        -l * 0.434,
        blade.position.y + 0.079,
        side * w * 0.273,
        0.11,
        0.134,
        0.024,
      );
    model.add(blade);
  }
  if (c.canards)
    for (const d of [-1, 1])
      for (let n = 0; n < 2; n++) {
        const tab = new T.Mesh(
          new T.BoxGeometry(l * 0.071, 0.017, w * 0.112),
          m,
        );
        tab.position.set(
          -l * 0.447,
          0.145 + n * 0.067 + h * 0.039,
          d * w * 0.436,
        );
        tab.rotation.set(d * 0.11, d * 0.44, 0.18);
        model.add(tab);
      }
  if (c.diff)
    for (let j = -3; j <= 3; j++)
      box(l * 0.45, 0.15 + y, 0.141 * j, 0.55, 0.118, 0.023, 0.14);
  if (c.skirt)
    for (let k of [-1, 1])
      box(0, 0.088 + y, w * 0.469 * k, l * 0.39, 0.055, 0.104);
  restyle(model, c);
  if (c.meshID) patchMeshes(root, c, mode);
  kit(model, c, h, asset(c) === "bolide", asset(c) === "f599");
  return model;
}

// Axle centers and outer faces in vehicle-length units, measured from the packed artwork.
const mounts = {
  bmw: [
    [-0.3203, 0.079, 0.1941],
    [0.2755, 0.077, 0.2001],
  ],
  bolide: [
    [-0.288, 0.071, 0.218],
    [0.293, 0.073, 0.221],
  ],
  dodge: [
    [-0.2955, 0.073, 0.1862],
    [0.2653, 0.077, 0.1914],
  ],
  f599: [
    [-0.3082, 0.07, 0.1997],
    [0.2596, 0.07, 0.1997],
  ],
  gt40: [
    [-0.2361, 0.077, 0.1945],
    [0.3261, 0.081, 0.2031],
  ],
  lancia: [
    [-0.2836, 0.075, 0.2339],
    [0.3367, 0.075, 0.2343],
  ],
  m5: [
    [-0.3252, 0.071, 0.1928],
    [0.2783, 0.073, 0.1898],
  ],
  m8: [
    [-0.3037, 0.073, 0.1966],
    [0.2768, 0.074, 0.1953],
  ],
  supra: [
    [-0.2684, 0.072, 0.205],
    [0.2781, 0.076, 0.2107],
  ],
  tesla: [
    [-0.317, 0.07, 0.1975],
    [0.3145, 0.074, 0.2005],
  ],
  x6: [
    [-0.319, 0.073, 0.2015],
    [0.2807, 0.07, 0.2025],
  ],
};
export function rimOptions(c) {
  return asset(c)
    ? ["Original", "Silver five", "Bronze mesh", "Titanium six"]
    : null;
}
function hRadius(c) {
  if (asset(c) === "f6e0921650fb4ebbb21554251479cf26") return 0.6;
  return /SUV|Pickup|Van/.test(c.type) ? 0.626 : 0.736;
}
function wheelFaces(car, c, L, locations) {
  if ((!c.wheel && !c.rimImage) || !rimOptions(c)) return;
  const tone = new T.MeshStandardMaterial({
      color: c.rimColor || [0, 0xd3d7dd, 0xdd9b4b, 0x818b9b][c.wheel],
      metalness: 0.87,
      roughness: 0.26,
    }),
    black = new T.MeshStandardMaterial({
      color: 0x131417,
      roughness: 0.6,
      metalness: 0.5,
    });
  const count = [0, 5, 9, 6][c.wheel] || 0,
    fork = c.wheel == 2;
  const photo = c.rimImage
    ? new T.MeshBasicMaterial({
        map: new T.TextureLoader().load(c.rimImage),
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      })
    : null;
  if (photo) {
    photo.map.colorSpace = T.SRGBColorSpace;
    photo.userData.rimPhoto = true;
  }
  for (let [x, y, z, tireRadius] of locations)
    for (let side of [-1, 1]) {
      let g = new T.Group();
      car.add(g);
      g.position.set(
        (x + (x < 0 ? c.frontDX || 0 : c.rearDX || 0) / 1000) * L,
        (y + (c.hubDY || 0) / 1000) * L,
        side * (z + (c.offsetZ || 0) / 1000) * L,
      );
      g.rotation.y = side < 0 ? Math.PI : 0;
      g.scale.setScalar(
        L *
          (tireRadius || y * (asset(c) == "gt40" ? 0.644 : hRadius(c))) *
          0.76 *
          ((c.wheelSize || 100) / 100),
      );
      function add(geo, mat, depth) {
        let a = new T.Mesh(geo, mat);
        a.position.z = depth;
        g.add(a);
        return a;
      }
      add(new T.CylinderGeometry(1, 1, 0.056, 60), black, -0.014).rotation.x =
        Math.PI / 2;
      add(new T.TorusGeometry(0.96, 0.04, 8, 64), tone, 0.024);
      add(new T.TorusGeometry(0.872, 0.009, 6, 60), tone, 0.025);
      add(
        new T.TorusGeometry(0.545, 0.112, 6, 48),
        new T.MeshStandardMaterial({
          color: 0x3f4146,
          metalness: 0.67,
          roughness: 0.55,
        }),
        -0.084,
      );
      if (photo) {
        let face = add(new T.CircleGeometry(0.84, 64), photo, 0.052);
        if (side < 0) face.rotation.y = Math.PI;
      }
      for (let i = 0; i < count && !photo; i++)
        for (let branch of fork ? [-1, 1] : [0]) {
          let a = (i * 2 * Math.PI) / count + branch * 0.079;
          let spoke = add(
            new T.BoxGeometry(
              fork ? 0.061 : c.wheel == 1 ? 0.183 : 0.138,
              0.848,
              0.059,
            ),
            tone,
            0.045,
          );
          spoke.position.set(-Math.sin(a) * 0.548, Math.cos(a) * 0.548, 0.049);
          spoke.rotation.z = a + branch * 0.22 + (fork ? 0 : 0.14);
          spoke.rotation.x = -0.05;
        }
      add(
        new T.CylinderGeometry(0.22, 0.22, 0.09, 30),
        tone,
        0.075,
      ).rotation.x = Math.PI / 2;
      add(
        new T.CylinderGeometry(0.11, 0.11, 0.025, 30),
        black,
        0.121,
      ).rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        let angle = (i * Math.PI * 2) / 5,
          bolt = add(
            new T.CylinderGeometry(0.028, 0.028, 0.028, 6),
            black,
            0.122,
          );
        bolt.rotation.x = Math.PI / 2;
        bolt.position.x = 0.166 * Math.cos(angle);
        bolt.position.y = 0.166 * Math.sin(angle);
      }
    }
}
