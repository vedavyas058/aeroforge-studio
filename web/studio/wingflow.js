import * as T from "three";
const measured = new WeakMap();
// Sample the attached blade in world space so custom, photo-fit and resized kits share the same flow field.
function geometry(group) {
  if (measured.has(group)) return measured.get(group);
  group.updateMatrixWorld(true);
  let foil = group.getObjectByName("AF_Wing");
  if (!foil) return null;
  const points = foil.geometry.attributes.position;
  let blade = (i, j) =>
    new T.Vector3()
      .fromBufferAttribute(points, i * 21 + j)
      .applyMatrix4(foil.matrixWorld);
  let stations = Array.from({ length: 57 }, (_, i) => {
    let lead = blade(i, 10),
      tail = blade(i, 0);
    return {
      center: lead.clone().lerp(tail, 0.5),
      chord: lead.distanceTo(tail),
      aoa: Math.atan2(tail.y - lead.y, tail.x - lead.x),
    };
  });
  const width = stations[56].center.z - stations[0].center.z;
  // Estimate the upper silhouette, excluding the add-on assembly.
  let heights = new Float32Array(161),
    pt = new T.Vector3();
  group.traverse((o) => {
    if (
      !o.isMesh ||
      !o.visible ||
      o.parent === foil.parent ||
      !o.geometry?.attributes?.position
    )
      return;
    let p = o.geometry.attributes.position;
    for (
      let i = 0;
      i < p.count;
      i += Math.max(1, Math.floor(p.count / 25000))
    ) {
      pt.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      let k = Math.round((pt.x + 4) * 20);
      if (k >= 0 && k < heights.length && Math.abs(pt.z) < width * 0.48)
        heights[k] = Math.max(heights[k], pt.y);
    }
  });
  let roof = (x) => {
    let result = 0;
    for (let i = 0; i < heights.length; i++)
      if (heights[i] > 0)
        result = Math.max(
          result,
          heights[i] - 1.21 * Math.pow(Math.abs(i / 20 - 4 - x), 1.54),
        );
    return result;
  };
  const result = { stations, width, roof };
  measured.set(group, result);
  return result;
}
export function traceWing(group, c, flow, streaks, yaw, mode, speed) {
  let g = geometry(group);
  if (!g) return;
  if (mode === "Pressure") {
    const foil = group.getObjectByName("AF_Wing");
    const factor = Math.min(1, Math.abs(c.angle) / 22);
    if (foil && !foil.geometry.attributes.color) {
      const colors = [];
      for (let i = 0; i <= 56; i++)
        for (let j = 0; j <= 20; j++) {
          const theta = (j * Math.PI) / 10,
            upper = Math.sin(theta);
          const strength = Math.min(
            1,
            0.37 + 0.42 * factor + 0.18 * Math.abs(Math.cos(theta)),
          );
          const pressure =
            0.47 +
            Math.sign(upper) *
              strength *
              (0.4 + 0.09 * Math.cos(theta)) *
              (1 - (0.25 * Math.abs(i - 28)) / 28);
          colors.push(
            ...new T.Color()
              .setHSL(0.65 * (1 - pressure), 0.99, 0.49)
              .toArray(),
          );
        }
      foil.geometry.setAttribute(
        "color",
        new T.Float32BufferAttribute(colors, 3),
      );
      foil.material = new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        toneMapped: false,
      });
    }
  }
  let cross = Math.tan((yaw * Math.PI) / 180),
    v = speed / 3.6;
  function add(points, color, strength) {
    const geo = new T.BufferGeometry().setFromPoints(points);
    const path = new T.Line(
      geo,
      new T.LineBasicMaterial({
        color,
        transparent: true,
        opacity: strength,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    flow.add(path);
    const geo2 = geo.clone();
    const pulse = new T.Line(
      geo2,
      new T.LineBasicMaterial({
        color: 0xfff8cd,
        transparent: true,
        opacity: 0.98,
        toneMapped: false,
      }),
    );
    flow.add(pulse);
    streaks.push(pulse);
  }
  for (let i of [3, 9, 16, 23, 30, 37, 44, 50, 54]) {
    const { center: q, chord, aoa } = g.stations[i];
    for (let side of [-1, 1]) {
      let pts = [],
        minGap = q.y - g.roof(q.x);
      if (side < 0 && minGap < 0.085) continue;
      for (let j = 0; j <= 170; j++) {
        const dx =
            (j / 170) * (mode === "Wake" ? 3.65 : 5.9) -
            (mode === "Wake" ? 0.04 : 2.65),
          x = q.x + dx,
          u = dx / chord,
          t = Math.max(0, u - 0.5);
        const bend = Math.tan(aoa) * chord * Math.max(-0.5, Math.min(0.5, u));
        const offset =
          side * (0.052 + 0.064 * (1 - Math.exp(-Math.abs(u) * 0.29)));
        const approach = Math.max(0, -u - 0.4);
        let y =
          q.y +
          offset +
          bend +
          (1 - Math.exp(-t * 0.5)) * (0.045 + 0.91 * aoa) * Math.cos(aoa);
        y += 0.022 * Math.sin(dx * 11 + i * 0.51) * Math.min(1, t * 0.11);
        let roof = g.roof(x);
        if (approach > 0) {
          let w = Math.min(1, approach * 0.61);
          w = w * w * (3 - 2 * w);
          y +=
            w *
            (Math.max(0, roof + 0.046 + Math.max(side, 0) * 0.09 - y) +
              Math.min(0.045, approach * 0.012));
        }
        let z = q.z + cross * dx;
        pts.push(new T.Vector3(x, y, z));
      }
      add(pts, side > 0 ? 0xffb24e : 0x37eddb, mode === "Wake" ? 0.42 : 0.84);
    }
  }
  for (let side of [-1, 1]) {
    let { center: q, chord, aoa } = g.stations[side > 0 ? 56 : 0];
    for (let k = 0; k < 3; k++) {
      let pts = [];
      for (let j = 0; j <= 170; j++) {
        const t = (3.8 * j) / 170,
          phi = (k * 2 * Math.PI) / 3 + side * t * (7.2 + aoa * 5);
        let r =
          0.042 +
          (0.064 + 0.28 * Math.sin(aoa)) *
            (1 - Math.exp(-2 * t)) *
            Math.min(1, v / 40);
        pts.push(
          new T.Vector3(
            q.x + 0.5 * chord + t,
            q.y +
              0.5 * chord * Math.sin(aoa) +
              r * Math.cos(phi) +
              aoa * t * 0.33,
            q.z + cross * t + r * Math.sin(phi),
          ),
        );
      }
      add(pts, 0xff904a, mode === "Wake" ? 0.87 : 0.5);
    }
  }
}

export function topSurface(group, x) {
  return geometry(group)?.roof(x) || 0;
}
