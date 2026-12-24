import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
// Extra trim on the three-door hardtop, in vehicle coordinates (front -X).
export function hardtop(model, c, mode) {
  if (mode === "Pressure") return;
  let assembly = new T.Group();
  model.add(assembly);
  assembly.scale.set(c.l / 3.985, c.h / 1.855, c.w / 1.82);
  const mat = (color, metalness = 0.35, roughness = 0.29) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const silver = mat("#a5a9b2", 0.74),
    shell = mat("#181a20", 0.18, 0.38),
    trim = mat("#343840"),
    glass = mat("#8898ac", 0.87, 0.12),
    dark = mat("#0b0f16", 0.4, 0.23);
  function add(g, m, x, y, z) {
    let mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    assembly.add(mesh);
    return mesh;
  }
  const box = (x, y, z, l, h, w, r, m) =>
    add(new RoundedBoxGeometry(l, h, w, 3, r), m, x, y, z);
  const ring = (x, y, z, r, d, m) => {
    let g = add(new T.TorusGeometry(r, d, 10, 48), m, x, y, z);
    g.rotation.y = Math.PI / 2;
    return g;
  };
  const disc = (x, y, z, r, d, m) => {
    let g = add(new T.CylinderGeometry(r, r, d, 48), m, x, y, z);
    g.rotation.z = Math.PI / 2;
    return g;
  };
  for (let side of [-1, 1]) {
    box(-0.535, 1.15, 0.854 * side, 0.115, 0.096, 0.15, 0.024, shell);
    box(
      -0.54,
      1.199,
      0.962 * side,
      0.105,
      0.096,
      0.173,
      0.035,
      shell,
    ).rotation.x = -side * 0.42;
    box(
      -0.547,
      1.27,
      1.041 * side,
      0.142,
      0.209,
      0.204,
      0.043,
      shell,
    ).rotation.y = side * 0.19;
    box(
      -0.482,
      1.273,
      1.041 * side,
      0.018,
      0.161,
      0.164,
      0.01,
      glass,
    ).rotation.y = side * 0.19;
    box(-0.018, 0.407, 0.889 * side, 1.38, 0.082, 0.145, 0.025, trim);
    box(-0.018, 0.425, 0.958 * side, 1.34, 0.021, 0.013, 0.006, silver);
    for (let x of [-0.48, 0.45])
      box(x, 0.43, 0.812 * side, 0.08, 0.1, 0.21, 0.012, shell);
    let z = 0.545 * side;
    disc(-1.772, 1.035, z, 0.141, 0.054, dark);
    ring(-1.801, 1.035, z, 0.135, 0.012, trim);
    ring(-1.805, 1.035, z, 0.104, 0.008, silver);
    disc(-1.811, 1.035, z, 0.072, 0.014, glass);
    ring(-1.817, 1.035, z, 0.057, 0.009, trim);
    disc(-1.818, 1.035, z, 0.043, 0.012, dark);
    box(-1.831, 0.96, z, 0.01, 0.012, 0.189, 0.005, silver);
  }
  box(-1.945, 0.435, 0, 0.144, 0.133, 1.055, 0.038, trim);
  box(-1.989, 0.535, 0, 0.072, 0.16, 0.511, 0.024, dark);
  box(-2.024, 0.538, 0, 0.014, 0.108, 0.434, 0.01, silver);
  for (let i = -3; i <= 3; i++) {
    let z = i * 0.108;
    box(-1.789, 0.934, z, 0.051, 0.316, 0.102, 0.029, trim).rotation.z = -0.19;
    box(-1.814, 0.934, z, 0.047, 0.28, 0.069, 0.021, dark).rotation.z = -0.19;
  }
}
