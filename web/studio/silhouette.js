// One continuous loft from nose to tail. Cross sections carry the beltline,
// canopy, sill and wheel relief so editing the proportions keeps them aligned.
import * as T from "three";
const { abs, exp, cos, sin, pow, PI, hypot } = Math;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const gauss = (x, s) => exp(-((x / s) ** 2));
export function silhouette(
  parent,
  c,
  mode,
  { A, F, R, B, waist, top, belt, rad, g, floor, ride },
) {
  const [
    shift,
    length,
    rake,
    tail,
    nose,
    flare,
    shoulder,
    wide,
    pinch,
    tension,
    lamp,
    cut,
  ] = g;
  const N = 384,
    M = 120,
    stride = M * 2,
    positions = [],
    colors = [],
    indices = [];
  const paint = new T.Color(c.paint),
    glass = new T.Color(c.tint ? 0x09131b : 0x16242e),
    rubber = new T.Color(0x13151b),
    rim = new T.Color(c.rimColor || 0x46505b),
    stripe = new T.Color(c.stripeColor || 0x131920),
    accent = new T.Color();
  const ax = 1.36,
    arch = rad + 0.025;
  for (let i = 0; i <= N; i++) {
    const x = 4.57 * (i / N - 0.5),
      end = pow(abs(x) / 2.285, 8);
    const slope = (v) => {
      const p = clamp(v);
      return p * 0.68 + smooth(p) * 0.32;
    };
    const hood = slope((x - A) / (F - A)),
      deck = slope((B - x) / (B - R));
    const roof = hood * deck;
    const flareX = gauss(abs(x) - ax, 0.47);
    const width = waist(x),
      dx = abs(abs(x) - ax),
      under = dx < rad ? rad - Math.sqrt(rad * rad - dx * dx) - ride : floor;
    const minY = Math.min(floor, under);
    const axis = top(x, 0),
      peak = Math.max(top(x, 0.85), rad * 2 + 0.072 - ride - 1.5 * dx * dx);
    const roofY =
      axis +
      (c.h - ride - axis - 0.045 + 0.045 * gauss(x - (F + R) / 2, 0.62)) * roof;
    const w = 0.48 + 0.125 * wide;
    for (let j = 0; j < stride; j++) {
      const side = j <= M ? 1 : -1,
        t = Math.min(j, stride - j) / M;
      let z,
        y,
        px = x,
        colour = paint;
      if (t <= 0.39) {
        const u = t / 0.39;
        const r = smooth((u - 0.57) / 0.43);
        const wind =
          slope((x - A - 0.08 * u) / Math.max(0.1, F - A - 0.05)) *
          slope((B - x - 0.09 * u) / Math.max(0.1, B - R - 0.04));
        const cabin = wind * (1 - pow(clamp(u), 5.6 + 3 * tension));
        z = u * width * (0.94 - 0.045 * roof * (1 - wide));
        y =
          top(x, u * 0.94) +
          (peak - top(x, 0.85)) * r +
          (roofY - axis) * ((1 - r * 0.08) * (1 - pow(u, 5.6)));
        y -= 0.035 * roof * u * u;
        const window =
          smooth((x - A - 0.12) / 0.14) *
          smooth((B - x - 0.16 - (c.classic ? 0.12 : 0)) / 0.15);
        if (
          window > 0.18 &&
          cabin > 0.025 &&
          u < 0.937 &&
          (u > w + 0.027 * roof ||
            x < F + 0.018 - 0.09 * u * u ||
            x > R - 0.005 + 0.082 * u * u)
        )
          colour = glass;
        if (c.stripe && u > 0.055 && u < 0.195) colour = stripe;
      } else if (t <= 0.86) {
        let v = (t - 0.39) / 0.47;
        const start = top(x, 0.94) + (peak - top(x, 0.85)) - 0.035 * roof;
        y = start + (minY - start) * v;
        const depth = (0.94 - 0.045 * roof * (1 - wide) - 0.965) * exp(-v * 19);
        z =
          width *
          (0.965 +
            depth +
            0.042 * gauss(v - 0.14, 0.19) -
            0.044 * pinch * gauss(v - 0.62, 0.23) * gauss(x, 0.9) -
            0.068 * pow(v, 5));
        z += 0.025 * gauss(v - 0.22, 0.061) * (0.35 + flareX);
        const d = hypot(dx, y - rad + ride);
        z +=
          0.013 * gauss(d - arch - 0.018, 0.037) -
          0.083 * smooth((arch + 0.012 - d) / 0.074);
        if (d < arch) {
          colour = rubber;
        } else if (v > 0.9) colour = rubber;
      } else {
        const v = (t - 0.86) / 0.14;
        z = width * 0.897 * (1 - v);
        y = minY + 0.045 * sin(v * PI);
        colour = rubber;
      }
      px -=
        Math.sign(x) *
        end *
        (0.138 * z * z + 0.078 * pow(Math.max(0, 1 - (y - minY) / 0.21), 2));
      const cap = smooth(Math.min(i, N - i) / 14);
      z *= 0.91 + 0.09 * cap;
      y = 0.5 * (peak + minY) + (y - 0.5 * (peak + minY)) * (0.8 + 0.2 * cap);
      if (mode === "Pressure") {
        const p = clamp(
          0.38 -
            (0.29 * y) / c.h +
            0.64 * gauss(x + 2.285, 0.3) +
            0.32 * gauss(x - A, 0.29),
        );
        colour = accent.setHSL((1 - p) * 0.66, 0.85, 0.5);
      }
      positions.push(px, y, z * side);
      colors.push(colour.r, colour.g, colour.b);
      const a = i * stride + j,
        b = i * stride + ((j + 1) % stride);
      if (i > 0) indices.push(a - stride, b - stride, a, a, b - stride, b);
    }
  }
  for (const rear of [false, true]) {
    const start = rear ? stride * N : 0,
      dir = rear ? 1 : -1;
    const ring = (k) => start + ((k + stride) % stride);
    const a = Math.round(M * 0.39),
      b = Math.round(M * 0.86);
    for (let k = 0; k < M; k++) {
      if (k >= a && k < b) continue;
      const u = ring(k),
        v = ring(k + 1),
        p = ring(-k),
        q = ring(-k - 1);
      if (rear) indices.push(u, v, p, v, q, p);
      else indices.push(u, p, v, v, p, q);
    }
    const rows = 72,
      cols = 92,
      first = positions.length / 3;
    for (let row = 0; row <= rows; row++)
      for (let col = 0; col <= cols; col++) {
        const v = row / rows,
          u = (2 * col) / cols - 1,
          edge = abs(u),
          k = a + v * (b - a),
          j = Math.min(Math.floor(k), b - 1);
        const get = (d) =>
          positions[3 * ring(j) + d] * (1 - (k - j)) +
          positions[3 * ring(j + 1) + d] * (k - j);
        const cutout =
          smooth((v - 0.5) / 0.07) *
          smooth((0.9 - v) / 0.07) *
          smooth((0.79 - 0.09 * v - edge) / 0.06);
        const lightY = 0.285 - 0.077 * edge ** 2;
        const slit = abs(v - lightY) < 0.069 && edge < 0.905;
        const bulge = 0.045 * sin(v * PI) * (1 - u * u);
        const relief =
          (cutout > 0.01 ? -0.036 * cutout : slit ? -0.014 : 0) * sin(PI * v);
        positions.push(
          get(0) + dir * (bulge + relief),
          get(1) + 0.023 * u * u * sin(PI * v),
          u * get(2),
        );
        let surface = paint;
        if (cutout > 0.32) surface = row % 5 === 0 ? rim : rubber;
        if (v > 0.93) surface = rubber;
        if (slit)
          surface =
            abs(v - lightY) < 0.023 && (rear || edge > 0.44)
              ? accent.setHex(rear ? 0xe5071b : 0xe2f8ff)
              : glass;
        if (mode === "Pressure")
          surface = accent.setHex(rear ? 0x00c6c8 : 0xf84224);
        colors.push(surface.r, surface.g, surface.b);
        const h = first + row * (cols + 1) + col,
          l = h - cols - 1;
        if (row && col) {
          if (rear) indices.push(l - 1, l, h, h, h - 1, l - 1);
          else indices.push(l - 1, h, l, h, l - 1, h - 1);
        }
      }
  }
  // Recess the circular studies into the side surface. Each band shares the
  // same vertex buffer as the body, including in GLB and Blender exports.
  for (const sign of [-1, 1])
    for (const axle of [-ax, ax]) {
      const rings = [
        [0.001, 0.926],
        [0.109, 0.93],
        [0.126, 0.932],
        [0.157, 0.922],
        [0.164, 0.922],
        [0.617, 0.937],
        [0.668, 0.94],
        [0.689, 0.94],
        [0.712, 0.935],
        [0.73, 0.932],
        [0.746, 0.934],
        [0.766, 0.936],
        [0.815, 0.945],
        [0.923, 0.942],
        [0.978, 0.924],
        [1, 0.886],
        [1, 0.723],
      ];
      const first = positions.length / 3,
        n = 144;
      for (let k = 0; k < rings.length; k++)
        for (let j = 0; j < n; j++) {
          const [r, depth] = rings[k],
            t = (j * PI * 2) / n;
          positions.push(
            axle + rad * r * cos(t),
            rad * (1 + r * sin(t)) - ride,
            depth * sign,
          );
          let col =
            k >= 11
              ? rubber
              : k === 2 || k === 7 || k === 9
                ? accent.setHex(0xa8b1b9)
                : rim;
          const v = k === 4 || k === 5 ? (j % 12 < 3 ? 1.2 : 0.16) : 1;
          colors.push(col.r * v, col.g * v, col.b * v);
          const a = first + k * n + j,
            b = first + k * n + ((j + 1) % n);
          if (k > 0) {
            if (sign > 0) indices.push(a - n, a, b, b, b - n, a - n);
            else indices.push(a - n, b, a, b, a - n, b - n);
          }
        }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.43,
      roughness: c.matte ? 0.6 : 0.265,
      clearcoat: c.matte ? 0.03 : 0.83,
      clearcoatRoughness: 0.14,
      side: T.DoubleSide,
    }),
  );
  mesh.name = "Project One silhouette";
  parent.add(mesh);
}
