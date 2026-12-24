import * as T from "three";
import { clamp, paints } from "./physics";

export function measure(src, l) {
  const { x, y, z } = src.bounds.getSize(new T.Vector3());
  const length = Math.max(x, z);
  return { l, w: (l * Math.min(x, z)) / length, h: (l * y) / length };
}
export function cleanEdit(o) {
  let d = {};
  if (o && typeof o === "object") {
    if (typeof o.hidden === "boolean") d.hidden = o.hidden;
    if (typeof o.alias === "string" && o.alias.trim())
      d.alias = o.alias.trim().slice(0, 48);
    if (/^#[0-9a-f]{6}$/i.test(o.color)) d.color = o.color;
    for (const k of [
      "x",
      "y",
      "z",
      "pitch",
      "roll",
      "yaw",
      "scale",
      "sx",
      "sy",
      "sz",
    ]) {
      const n = o[k];
      if (Number.isFinite(n))
        d[k] = ["x", "y", "z"].includes(k)
          ? clamp(n, -2500, 2500)
          : k.startsWith("s")
            ? clamp(n, 0.25, 3)
            : clamp(n, -180, 180);
    }
  }
  return d;
}
export function patchMeshes(root, car, mode) {
  let id = 0;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const label = [
      o.parent?.name,
      o.name,
      ...[].concat(o.material || []).map((m) => m.name),
    ].filter(Boolean);
    const name = Array.from(new Set(label)).join(" / ").slice(0, 126) || "Mesh";
    o.userData.studioID = ++id;
    const d = car.meshEdits?.[id];
    o.userData.studioName = d?.alias ? d.alias + " / " + name.slice(-52) : name;
    if (d?.alias) o.name = d.alias;
    if (!d) return;
    if (d.hidden) o.visible = false;
    if (d.color && mode !== "Pressure") {
      const paint = (m) =>
        new T.MeshPhysicalMaterial({
          name: m.name,
          color: d.color,
          side: m.side,
          metalness: 0.53,
          roughness: car.matte ? 0.63 : 0.24,
          clearcoat: 0.7,
          normalMap: m.normalMap,
          userData: { ...m.userData },
        });
      o.material = Array.isArray(o.material)
        ? o.material.map(paint)
        : paint(o.material);
    }
    const {
      x = 0,
      y = 0,
      z = 0,
      pitch = 0,
      yaw = 0,
      roll = 0,
      scale = 1,
      sx = 1,
      sy = 1,
      sz = 1,
    } = d;
    if (
      x ||
      y ||
      z ||
      pitch ||
      yaw ||
      roll ||
      scale !== 1 ||
      sx !== 1 ||
      sy !== 1 ||
      sz !== 1
    ) {
      const geometry = o.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const p = geometry.boundingBox
        .getCenter(new T.Vector3())
        .applyMatrix4(o.matrixWorld);
      const rotation = new T.Quaternion().setFromEuler(
        new T.Euler(
          (roll * Math.PI) / 180,
          (yaw * Math.PI) / 180,
          (pitch * Math.PI) / 180,
        ),
      );
      const m = new T.Matrix4().compose(
        p.clone().add(new T.Vector3(x, y, z).multiplyScalar(0.001)),
        rotation,
        new T.Vector3(sx, sy, sz).multiplyScalar(scale),
      );
      m.multiply(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z))
        .multiply(o.matrixWorld)
        .premultiply(o.matrixWorld.clone().invert());
      if (o.userData.sharedGeometry) o.geometry = geometry.clone();
      o.userData.sharedGeometry = false;
      o.geometry.applyMatrix4(m);
    }
  });
}
export function partIndex(group) {
  const list = [];
  group?.traverse((o) => {
    const { studioID: id, studioName: name } = o.userData;
    if (o.isMesh && Number.isInteger(id)) list.push({ id, name });
  });
  return list;
}
export function orderParts(list, text, selected) {
  const terms = text.toLowerCase().match(/[a-z]{3,}/g) || [];
  const ids = new Set(
    Array.from(
      text.matchAll(/(?:#|(?:mesh|part|object)\s*#?)(\d+)\b/gi),
      (m) => +m[1],
    ),
  );
  const score = (v) =>
    ids.has(v.id)
      ? 110
      : v.id === selected
        ? 100
        : terms.filter((t) =>
            v.name.toLowerCase().includes(t.replace(/s$/, "")),
          ).length;
  return list
    .map((x) => [x, score(x)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 120)
    .map(([x]) => ({
      id: x.id,
      name:
        x.name.length > 80
          ? x.name.slice(0, 34) + " " + x.name.slice(-45)
          : x.name,
    }));
}
export function localPartEdits(text, list, prior = {}) {
  const s = text.toLowerCase().trim();
  const picked = Array.from(
    s.matchAll(/(?:#|(?:mesh|part|object)\s*#?)(\d+)\b/g),
    (m) => +m[1],
  );
  let matches = list.filter((v) => picked.includes(v.id));
  if (!picked.length) {
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const q = norm(s);
    const aliases = list.filter(
      (item) =>
        prior[item.id]?.alias &&
        norm(prior[item.id].alias).length > 2 &&
        q.includes(norm(prior[item.id].alias)),
    );
    let best = 0;
    for (const item of list) {
      const tokens = item.name
        .split(" / ")
        .map(norm)
        .filter(
          (n) =>
            n.length >= 4 &&
            !/^(scene|object|mesh|body|material|node|root|group|carpaint|paint|glass|black|white|wheel|chrome)\d*$/.test(
              n,
            ),
        );
      const n = Math.max(
        0,
        ...tokens.map((x) => (q.includes(x) ? x.length : 0)),
      );
      if (n > best) {
        best = n;
        matches = [];
      }
      if (n && n === best) matches.push(item);
    }
    if (aliases.length) matches = aliases;
  }
  if (!matches.length) return [];
  let d = {};
  if (/\b(hide|remove|delete|disable)\b/.test(s)) d.hidden = true;
  if (/\b(show|unhide|restore|enable)\b/.test(s)) d.hidden = false;
  let color =
    s.match(/#[0-9a-f]{6}\b/i)?.[0] ||
    Object.entries(paints).find(([label]) =>
      new RegExp("\\b" + label.toLowerCase().split(" ").at(-1) + "\\b").test(s),
    )?.[1];
  if (color) d.color = color;
  let scale =
    s.match(
      /(?:scale|resize|enlarge|shrink|bigger|smaller|larger|grow|increase|reduce|widen|stretch)[^\d#]*([\d.]+)\s*(%|x)/,
    ) || s.match(/([\d.]+)\s*(%)\s*(?:larger|smaller|bigger|wider|taller)/);
  if (scale) {
    let n = Number(scale[1]);
    d[/widen|wider/.test(s) ? "sz" : /taller/.test(s) ? "sy" : "scale"] =
      scale[2] === "x"
        ? n
        : /\b(by|grow|bigger|larger|smaller|shrink|reduce|increase|wider|taller)\b/.test(
              s,
            )
          ? 1 + ((/smaller|shrink|reduce/.test(s) ? -1 : 1) * n) / 100
          : n / 100;
  }
  const distance = s.match(/(-?[\d.]+)\s*(mm|cm|m)\b/);
  if (distance) {
    let n = +distance[1] * { mm: 1, cm: 10, m: 1000 }[distance[2]];
    if (/up|raise|lift|higher/.test(s)) d.y = n;
    else if (/lower|down/.test(s)) d.y = -n;
    else if (/forward|front/.test(s)) d.x = -n;
    else if (/back|rear/.test(s)) d.x = n;
    else if (/right|outward/.test(s)) d.z = n;
    else if (/left|inward/.test(s)) d.z = -n;
  }
  const angle = s.match(/(-?[\d.]+)\s*(?:°|deg)/);
  if (angle)
    d[/yaw|turn/.test(s) ? "yaw" : /roll/.test(s) ? "roll" : "pitch"] =
      +angle[1];
  if (/\breset\b/.test(s))
    return matches.map(({ id }) => ({ id, reset: true }));
  if (!Object.keys(d).length) return [];
  return matches.map(({ id }) => {
    let edit = { id, ...d };
    if (distance && !/\bto\b/.test(s))
      for (const k of ["x", "y", "z"])
        if (k in edit) edit[k] += prior[id]?.[k] || 0;
    return edit;
  });
}
export function applyEdits(c, edits, list) {
  const valid = new Set(list.map((v) => v.id)),
    out = { ...c.meshEdits };
  let applied = 0;
  for (const e of edits) {
    if (!valid.has(e?.id)) continue;
    const d = cleanEdit(e);
    if (e.reset === true) delete out[e.id];
    else if (Object.keys(d).length) out[e.id] = { ...out[e.id], ...d };
    else continue;
    applied++;
  }
  if (applied) c.meshEdits = out;
  return applied;
}
