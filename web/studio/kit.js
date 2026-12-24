import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clamp } from "./physics";
// Keep the topology, wheels, textures and fittings of the vehicle through a styling change.
export function restyle(root, c) {
  if (!c.reform || !c.genes) return;
  root.updateMatrixWorld(true);
  let g = c.genes,
    vec = new T.Vector3(),
    L = c.l,
    H = c.h;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    let old = o.geometry,
      p = old.attributes.position,
      copy = old.clone(),
      out = new Float32Array(p.count * 3),
      inv = o.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) {
      vec.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      let u = (vec.x / L) * 2,
        v = vec.y / H,
        roof = clamp((v - 0.485) * 2.3, 0, 1),
        fender = clamp((v - 0.33) * 5, 0, 1) * (1 - roof),
        edge = Math.min(1, u * u * u * u);
      let ridge = Math.exp(-((Math.abs(u) - 0.58) ** 2) * 16);
      vec.x +=
        roof * (g[0] - 0.48) * 0.502 +
        edge * (u > 0 ? (g[3] - 0.44) * 0.23 : (g[4] - 0.5) * 0.19);
      vec.z *=
        1 +
        fender * ridge * (g[5] - 0.26) * 0.182 +
        roof * (g[7] - 0.55) * 0.34;
      vec.y +=
        roof * (0.041 - 0.18 * g[2]) +
        edge * clamp(v * 2, 0, 1) * ((u < 0 ? g[4] : g[11]) - 0.5) * 0.239 +
        ridge * fender * 0.066 * g[5];
      vec.applyMatrix4(inv).toArray(out, i * 3);
    }
    copy.setAttribute("position", new T.BufferAttribute(out, 3));
    copy.computeBoundingSphere();
    copy.computeBoundingBox();
    o.geometry = copy;
    o.userData.sharedGeometry = false;
  });
}
export function kit(root, c, height, hasWing = false, ferrari = false) {
  let m = new T.Group();
  root.add(m);
  m.scale.set(1 / root.scale.x, 1 / root.scale.y, 1 / root.scale.z);
  let l = c.l,
    w = c.w;
  const mat = (color, metalness = 0.6, roughness = 0.31) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
  let black = mat(0x16171c),
    metal = mat(0xc9ced7, 0.93, 0.15),
    soot = mat(0x060609, 0.12, 0.84);
  function add(geo, material, x, y, z) {
    let q = new T.Mesh(geo, material);
    q.position.set(x, y, z);
    m.add(q);
    return q;
  }
  function box(material, x, y, z, l, h, w, ang = 0) {
    let q = add(new RoundedBoxGeometry(l, h, w, 2, 0.009), material, x, y, z);
    q.rotation.z = ang;
    return q;
  }
  if (c.wing) {
    let a = c.wingProfile || {
        color: "#191c24",
        span: 0.995,
        chord: 0.312,
        rise: 0.335,
        curve: [0.78, 0.64, 0.55, 0.5, 0.52, 0.56, 0.53],
      },
      tone = mat(a.color),
      span = w * a.span,
      angle = (c.angle * Math.PI) / 180;
    let tall = /SUV|Hatchback|Pickup|Wagon|Van/.test(c.type);
    let y0 = height * (ferrari ? 0.703 : hasWing ? 0.8 : tall ? 0.821 : 0.615),
      y = Math.max(
        y0 + a.rise + (hasWing ? 0.145 : 0),
        tall ? height + 0.083 : height * 0.79,
      ),
      x = 0.435 * l;
    let rise = (t) => {
      let k = Math.abs(t) * 5.999,
        j = Math.floor(k);
      return (
        (a.curve[6 - j] * (1 - k + j) + a.curve[5 - j] * (k - j) - 0.5) * 0.142
      );
    };
    let geo = new T.BufferGeometry(),
      pos = [],
      ind = [];
    for (let i = 0; i <= 56; i++)
      for (let j = 0; j <= 20; j++) {
        let t = i / 28 - 1,
          theta = (Math.PI * j) / 10,
          d = Math.cos(theta) * 0.5,
          dy = 0.022 * Math.sin(theta) + 0.019 * (0.25 - d * d),
          dx = d * a.chord;
        pos.push(
          x + dx * Math.cos(angle) - dy * Math.sin(angle) + t * t * 0.048,
          y + rise(t) + dx * Math.sin(angle) + dy * Math.cos(angle),
          span * t * 0.5,
        );
        let n = i * 21 + j;
        if (i * j) ind.push(n - 22, n - 1, n, n - 22, n, n - 21);
      }
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(ind);
    geo.computeVertexNormals();
    add(geo, tone, 0, 0, 0).name = "AF_Wing";
    for (let s of [-1, 1]) {
      let z = span * 0.257 * s,
        h = y + rise(0.514) - y0 + 0.116;
      box(black, x - 0.055, y0 - 0.115 + h * 0.5, z, 0.063, h, 0.026, -0.16);
      box(
        tone,
        x + 0.042,
        y + rise(1),
        s * span * 0.5,
        a.chord + 0.043,
        0.135,
        0.021,
        angle,
      );
      box(black, x - 0.091, y0 - 0.104, z, 0.175, 0.022, 0.087);
      for (let d of [-1, 1])
        add(
          new T.CylinderGeometry(0.011, 0.011, 0.019, 8),
          metal,
          x + 0.047 + a.chord * d * 0.36,
          y + rise(1) + d * 0.36 * a.chord * Math.sin(angle),
          s * (span / 2 + 0.008),
        ).rotation.x = Math.PI / 2;
    }
  }
  if (c.exhaust && c.motor != "Electric") {
    let count = ferrari
      ? 4
      : c.tailpipes || (/V8|V10|V12|W16/.test(c.motor) ? 4 : 2);
    for (let j = 0; j < count; j++) {
      let z =
        (j < count / 2 ? -1 : 1) * (0.293 * w + (j % (count / 2)) * 0.119);
      let x = 0.486 * l,
        y = 0.21 + c.height / 1000;
      if (!ferrari) {
        let tall = /SUV|Van|Pickup/.test(c.type);
        if (tall) {
          x = 0.448 * l;
          y = 0.18 * height;
        }
        add(
          new T.CylinderGeometry(0.041, 0.037, 0.434, 24),
          black,
          x - 0.25,
          y,
          z,
        ).rotation.z = -Math.PI / 2;
        box(black, x - 0.148, y + 0.054, z, 0.224, 0.111, 0.124);
      }
      if (ferrari) {
        let inner = j % 2 == 0;
        z = (j < 2 ? -1 : 1) * (inner ? 0.536 : 0.627) * (w / 1.96);
        y = 0.254 * (height / 1.239);
        x = (inner ? 2.071 : 2.041) * (l / 4.71);
        add(
          new T.CylinderGeometry(0.048, 0.045, 0.194, 40, 1, true),
          metal,
          x,
          y,
          z,
        ).rotation.z = -Math.PI / 2;
        add(
          new T.CylinderGeometry(0.044, 0.044, 0.014, 40),
          soot,
          x + 0.087,
          y,
          z,
        ).rotation.z = -Math.PI / 2;
        add(
          new T.TorusGeometry(0.044, 0.004, 8, 40),
          metal,
          x + 0.097,
          y,
          z,
        ).rotation.y = Math.PI / 2;
        continue;
      }
      add(
        new T.CylinderGeometry(0.061, 0.056, 0.249, 40, 1, true),
        metal,
        x,
        y,
        z,
      ).rotation.z = -Math.PI / 2;
      add(
        new T.CylinderGeometry(0.054, 0.054, 0.04, 40),
        soot,
        x + 0.084,
        y,
        z,
      ).rotation.z = -Math.PI / 2;
      add(
        new T.TorusGeometry(0.056, 0.0065, 9, 40),
        metal,
        x + 0.124,
        y,
        z,
      ).rotation.y = Math.PI / 2;
    }
  }
}
