import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { kit } from "./kit";
import { silhouette } from "./silhouette";
import * as T from "three";
import { clamp } from "./physics";
const { sin, cos, abs, pow, PI, exp, sqrt } = Math,
  unit = (x) => clamp(x, 0, 1);
export const traits = [
  "Cabin position",
  "Canopy length",
  "Windshield rake",
  "Tail length",
  "Nose height",
  "Fender flare",
  "Shoulder line",
  "Canopy width",
  "Waist pinch",
  "Surface tension",
  "Lamp sweep",
  "Tail cutoff",
];
// Evolve control curves around the brief, independent of the catalog mesh library.
export function evolve(c, text = "", salt = 0, prior) {
  const lower = text.toLowerCase(),
    has = (r) => r.test(lower);
  let seed =
    [...(text + c.name + c.brand)].reduce(
      (v, k) => Math.imul(v ^ k.charCodeAt(0), 16777619),
      2166136261,
    ) ^ Math.imul(salt, 1511);
  let rand = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  let tall = /SUV|Hatchback|Van|Wagon/.test(c.type),
    wedge = has(/stealth|angular|wedge|cyber|blade|sharp|triangle/),
    stream = has(/drop|smooth|sleek|range|low drag|aero|stream|bullet|organic/),
    retro = has(
      /retro|classic|vintage|196|197|old[ -]?(school|style)|heritage|muscle/,
    ),
    rally = has(/trail|off.road|rally|dakar|desert|safari/);
  let target = prior
    ? [...prior]
    : [
        tall ? 0.36 : c.pos == "Mid" ? 0.23 : 0.61,
        tall ? 0.77 : 0.46,
        tall ? 0.31 : 0.68,
        tall ? 0.8 : 0.54,
        tall ? 0.75 : 0.32,
        0.56,
        0.58,
        tall ? 0.8 : 0.48,
        0.55,
        0.54,
        0.57,
        tall ? 0.88 : 0.52,
      ];
  let fix = (i, v) => (target[i] = v);
  if (wedge) {
    fix(2, 0.98);
    fix(4, 0.06);
    fix(6, 0.87);
    fix(9, 0.97);
    fix(10, 0.91);
  }
  if (stream) {
    fix(1, 0.63);
    fix(2, 0.9);
    fix(3, 0.97);
    fix(8, 0.68);
    fix(9, 0.14);
    fix(11, 0.04);
  }
  if (retro) {
    fix(0, 0.79);
    fix(2, 0.23);
    fix(4, 0.71);
    fix(5, 0.84);
    fix(9, 0.09);
    fix(10, 0.02);
  }
  if (has(/aggressive|mean|brutal|angry|menacing|muscular/)) {
    fix(5, 1);
    fix(6, 0.82);
    fix(8, 0.85);
    fix(9, 0.85);
    fix(10, retro ? 0.01 : 0.72);
    fix(4, retro ? 0.75 : 0.12);
    fix(7, 0.37);
  }
  if (rally) {
    fix(4, 0.9);
    fix(5, 0.95);
    fix(7, 0.89);
    fix(11, 0.81);
  }
  if (has(/long hood|long bonnet|muscle|cab rear/)) fix(0, 0.98);
  if (has(/cab.forward|short nose/)) fix(0, 0.04);
  if (has(/bubble|dome|panoramic/)) {
    fix(1, 0.83);
    fix(7, 0.86);
    fix(9, 0.12);
  }
  if (has(/wide|flared|broad/)) fix(5, 0.94);
  if (has(/box|brutal|truck/)) {
    fix(9, 0.98);
    fix(4, 0.96);
    fix(2, 0.125);
    fix(11, 0.93);
  }
  if (has(/long tail|longtail|fastback/)) {
    fix(3, 0.96);
    fix(11, 0.15);
  }
  if (has(/chop|short tail|kamm/)) {
    fix(3, 0.16);
    fix(11, 0.96);
  }
  if (has(/narrow|single.seat|jet/)) fix(7, 0.07);
  if (has(/round light|round head/)) fix(10, 0.01);
  if (has(/led strip|light bar|lightbar/)) fix(10, 0.98);
  if (has(/chiseled|sculpted|blade|faceted/)) {
    fix(9, 0.93);
    fix(6, 0.77);
    fix(8, 0.76);
  }
  if (has(/shooting brake|estate|wagon/)) {
    fix(1, 0.88);
    fix(3, 0.65);
    fix(11, 0.92);
  }
  if (has(/low roof|low.slung|chopped/)) {
    fix(2, 0.86);
    fix(6, 0.79);
  }
  if (has(/tourer|grand touring|grand tour|berlinetta/)) {
    fix(0, 0.83);
    fix(2, 0.76);
    fix(3, 0.82);
    fix(4, 0.38);
    fix(7, 0.63);
    fix(6, 0.61);
  }
  let ideal = target.map((t) =>
    unit(t + (rand() - 0.5) * (prior ? 0.15 : 0.29)),
  );
  function loss(d) {
    let error = d.reduce((v, k, i) => v + (k - ideal[i]) ** 2, 0);
    let separation =
      0.63 * (1 - d[2]) ** 2 +
      0.45 * d[11] ** 2 +
      0.65 * d[4] ** 2 +
      0.13 * d[7];
    let space = Math.max(0, (tall ? 1.1 : 0.53) - d[1] - d[7]);
    return (
      error +
      space ** 2 * 6 +
      separation * (stream ? 0.275 : 0.026) +
      0.095 * (d[5] - d[8]) ** 2 +
      0.15 * Math.pow(Math.max(0, d[4] + d[2] - 0.95), 2) +
      0.1 * Math.pow(Math.max(0, d[8] - 0.66 * d[5] - 0.23), 2) +
      0.14 * Math.pow(Math.max(0, d[3] + d[1] - 1.52), 2) +
      (retro ? 0.34 : 0) * Math.pow(d[0] - 0.79, 2)
    );
  }
  let mutate = (x, y, a) =>
    x.map((v, i) => unit((rand() < 0.5 ? v : y[i]) + a * (rand() - 0.5)));
  let pool = Array.from({ length: 48 }, () => mutate(ideal, ideal, 0.72));
  for (let step = 0; step < 22; step++) {
    pool.sort((a, b) => loss(a) - loss(b));
    for (let j = 5; j < pool.length; j++)
      pool[j] = mutate(
        pool[Math.floor(rand() * 5)],
        pool[Math.floor(rand() * 5)],
        0.42 * (1 - step / 22),
      );
  }
  return pool[0].map((v) => Math.round(v * 1000) / 1000);
}
export function forged(c, text, variant = 0, edit = false) {
  let g = evolve(c, text, variant, edit ? c.genes : null);
  let name = text
    .match(/(?:name it|named|called)\s+["“]?([a-z0-9 -]{2,26})/i)?.[1]
    ?.trim();
  if (/(hypercar|prototype|le mans|wedge|jet)/i.test(text) && !edit) {
    c.h = clamp(c.h - 0.085, 1.12, 1.42);
    c.w = clamp(c.w + 0.065, 1.7, 2.24);
  }
  return {
    ...c,
    name: name || c.name,
    meshID: null,
    original: true,
    cover: false,
    area: null,
    genes: g,
    variant,
    designText: text.slice(0, 500),
    stripe: /stripe|livery/i.test(text) || !!c.stripe,
    matte: /matte|satin/i.test(text) || !!c.matte,
    canards: /canard/i.test(text) || !!c.canards,
  };
}
export function sculpt(car, c, mode, rad) {
  const g = c.genes || evolve(c),
    [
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
  const H = c.h,
    truck = c.type === "Pickup",
    tall = H > 1.62,
    long = /SUV|Hatchback|Wagon|Van/.test(c.type),
    ride = c.height / 1000;
  let hull = new T.Group();
  hull.position.y = ride;
  car.add(hull);
  let paint = new T.MeshPhysicalMaterial({
      color: c.paint,
      metalness: 0.49,
      roughness: c.matte ? 0.55 : 0.286,
      clearcoat: c.matte ? 0.05 : 1,
      clearcoatRoughness: 0.12,
      side: T.DoubleSide,
    }),
    glass = new T.MeshPhysicalMaterial({
      color: c.tint ? 0x050910 : 0x1b2935,
      transparent: true,
      opacity: c.tint ? 0.96 : 0.73,
      depthWrite: false,
      metalness: 0.44,
      roughness: 0.136,
      clearcoat: 0.76,
      side: T.DoubleSide,
    }),
    graphite = new T.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.38,
      metalness: 0.45,
      side: T.DoubleSide,
    }),
    silver = new T.MeshStandardMaterial({
      color: 0x9399a4,
      metalness: 0.85,
      roughness: 0.18,
      side: T.DoubleSide,
    }),
    led = new T.MeshBasicMaterial({ color: 0xc9e5f7, side: T.DoubleSide }),
    red = new T.MeshBasicMaterial({ color: 0xff1234, side: T.DoubleSide });
  function obj(geo, mat, p = [0, 0, 0]) {
    let m = new T.Mesh(geo, mat);
    m.position.set(...p);
    hull.add(m);
    return m;
  }
  function surf(m, fn, n = 30, l = 12) {
    let pos = [],
      ind = [],
      col = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= l; j++) {
        let p = fn(i / n, j / l);
        pos.push(...p);
        if (mode == "Pressure" && m === paint) {
          let [x, y] = p,
            k = unit(
              0.52 -
                (0.51 * y) / H +
                0.79 * exp(-(((x + 2.25) / 0.29) ** 2)) +
                0.51 * exp(-(((x - A) / 0.38) ** 2)),
            );
          col.push(...new T.Color().setHSL(0.67 * (1 - k), 1, 0.49).toArray());
        }
        let a = i * (l + 1) + j;
        if (i * j) ind.push(a - l - 2, a - 1, a, a - l - 2, a, a - l - 1);
      }
    let geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geom.setIndex(ind);
    geom.computeVertexNormals();
    if (col.length) {
      geom.setAttribute("color", new T.Float32BufferAttribute(col, 3));
      m = new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
      });
    }
    return obj(geom, m);
  }
  function line(m, f, r = 0.009, n = 36) {
    let pts = Array.from(
      { length: n + 1 },
      (_, i) => new T.Vector3(...f(i / n)),
    );
    return obj(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), n * 2, r, 6, false),
      m,
    );
  }
  function block(m, p, l, h, w, a = 0) {
    let b = obj(
      new RoundedBoxGeometry(
        l,
        h,
        w,
        3,
        Math.min(0.022, l * 0.4, h * 0.4, w * 0.4),
      ),
      m,
      p,
    );
    b.rotation.z = a;
    return b;
  }
  let ax = 1.36,
    arch = rad + 0.044,
    belt = 0.801 + 0.535 * (H - 1.29) + 0.071 * (shoulder - 0.44),
    floor = tall ? 0.214 : 0.121;
  let A = clamp(-1.42 + 0.713 * shift - 0.24 * length, -1.65, -0.71),
    F = A + 0.44 + 0.662 * rake,
    R = truck
      ? 0.51
      : long
        ? 1.1 + 0.62 * length
        : Math.max(F + 0.38, 0.28 + 0.824 * length),
    B = truck ? 0.83 : long ? 2.14 : Math.min(2.086, R + 0.4 + 0.91 * tail);
  let bell = (x, w) => exp(-((x / w) ** 2)),
    end = (x) => pow(abs(x) / 2.285, 7),
    waist = (x) =>
      0.902 +
      0.03 * tension -
      0.04 * pinch * bell(x, 0.81) +
      (0.026 + 0.041 * flare) * bell(abs(x) - ax, 0.66) -
      (0.207 - 0.156 * tension) * end(x),
    top = (x, z) =>
      belt +
      0.026 * x -
      (0.282 - 0.252 * nose) * pow(Math.max(0, -x / 2.285), 4) -
      (0.243 - 0.225 * cut) * pow(Math.max(0, x / 2.285), 5) +
      (0.082 + 0.064 * flare) *
        bell(abs(x) - ax, 0.675) *
        bell(abs(z) - 0.848, 0.32) -
      (0.048 - 0.021 * tension) * pow(abs(z), 6 + 5 * tension),
    edge = (x, z) => [
      x + (x < 0 ? 1 : -1) * 0.168 * end(x) * z * z,
      top(x, z),
      z * waist(x),
    ];
  let shell = (x, v, s) => {
    let d = abs(abs(x) - ax),
      low = d < arch ? rad + sqrt(arch * arch - d * d) - ride : floor;
    let [a, b, z] = edge(x, s);
    if (d < arch) b = Math.max(b, low + 0.032);
    return [
      a,
      b * (1 - v) + low * v,
      z +
        s *
          (0.012 * sin(PI * v * 2) -
            0.061 * v +
            0.037 * bell(v - 0.16, 0.206) -
            0.052 * pinch * bell(v - 0.66, 0.26) * bell(x, 1.12)),
    ];
  };
  if (!tall && !truck) {
    A = clamp(A - 0.08, -1.54, -0.8);
    F = A + 0.51 + 0.545 * rake;
    R = Math.max(F + 0.48, 0.26 + 0.71 * length);
    B = Math.min(2.0, R + 0.593 + 0.653 * tail);
  }
  if (c.shapeOnly) {
    silhouette(hull, c, mode, {
      A,
      F,
      R,
      B,
      waist,
      top,
      belt,
      rad,
      g,
      floor,
      ride,
    });
    return;
  }
  let canopy = (u, v, s) => {
    let t = 1 - pow(1 - v, 1.21),
      x = A + (F - A) * v + u * (B - A + (R - F - B + A) * v),
      z =
        0.805 -
        (0.263 - 0.17 * wide) * pow(t, 1.22) -
        0.058 * pow(abs(2 * u - 1), 2);
    return [
      x,
      belt +
        0.023 * x -
        0.019 +
        (H - belt - 0.041) * t +
        0.055 * sin(u * PI) * t,
      z * s,
    ];
  };
  const hide = new T.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.65 });
  const seat = new T.MeshStandardMaterial({
    color: c.classic ? 0x75402b : 0x383940,
    roughness: 0.63,
  });
  if (!c.openTop) {
    const dz = H - belt;
    block(
      hide,
      [(A + B) * 0.5, belt - 0.074, 0],
      (B - A) * 0.935,
      0.065,
      1.323,
    );
    block(hide, [A + 0.314, belt + 0.002, 0], 0.31, 0.077, 1.293);
    for (let d of [-1, 1]) {
      let px = Math.min(R - 0.17, 0.315);
      block(
        seat,
        [px, belt + dz * 0.195, d * 0.34],
        0.134,
        dz * 0.57,
        0.377,
        -0.19,
      );
      block(
        seat,
        [px + 0.047, belt + dz * 0.54, d * 0.34],
        0.145,
        dz * 0.225,
        0.232,
        -0.19,
      );
      for (let k of [-1, 1])
        block(
          hide,
          [px - 0.039, belt + dz * 0.216, d * 0.34 + k * 0.171],
          0.123,
          dz * 0.485,
          0.055,
          -0.19,
        );
      line(
        graphite,
        (t) => [A + 0.174 * t, belt + 0.031 + 0.041 * t, d * 0.45 - 0.26 * t],
        0.009,
      );
    }
    const wheel = obj(new T.TorusGeometry(0.139, 0.017, 10, 40), hide, [
      A + 0.47,
      belt + 0.064,
      0.366,
    ]);
    wheel.rotation.y = PI * 0.5;
    wheel.rotation.x = 0.23;
    block(hide, [A + 0.47, belt + 0.065, 0.366], 0.052, 0.069, 0.219);
    block(graphite, [F + 0.029, H - 0.132, 0], 0.058, 0.071, 0.24);
    block(graphite, [F + 0.029, H - 0.084, 0], 0.02, 0.083, 0.022);
  }
  for (let s of [-1, 1]) {
    surf(paint, (u, v) => edge(u * 4.57 - 2.285, s * v), 96, 20);
    surf(paint, (u, v) => shell(u * 4.57 - 2.285, v, s), 364, 24);
    if (c.stripe)
      surf(
        c.stripeColor
          ? new T.MeshStandardMaterial({ color: c.stripeColor })
          : graphite,
        (u, v) => {
          let p = edge(u * 4.57 - 2.285, s * (0.024 + 0.178 * v));
          p[1] += 0.006;
          return p;
        },
        90,
        10,
      );
    if (!c.openTop) {
      surf(glass, (u, v) => canopy(u, v, s), 52, 30);
      let pillar = long ? 0.86 : c.classic ? 0.785 : 0.735;
      surf(
        paint,
        (u, v) => {
          let p = canopy(pillar + (1 - pillar) * u, v, s);
          p[2] += s * 0.007;
          return p;
        },
        24,
        16,
      );
      for (let v of [0, 1])
        line(
          graphite,
          (t) => {
            let p = canopy(t, v, s);
            p[2] += 0.008 * s;
            return p;
          },
          0.013,
        );
      line(
        graphite,
        (t) => {
          let p = canopy(pillar, t, s);
          p[2] += 0.011 * s;
          return p;
        },
        0.012,
      );
      line(
        silver,
        (t) => {
          let p = canopy(t * pillar, 0.025, s);
          p[2] += 0.009 * s;
          return p;
        },
        0.004,
      );
      if (!long)
        line(
          graphite,
          (t) => {
            let p = canopy(0.582 + 0.028 * (1 - t), t, s);
            p[2] += 0.004 * s;
            return p;
          },
          0.013,
        );
      for (let u of [0, 1, ...(long || c.type == "Sedan" ? [0.52] : [])])
        line(
          u == 0 || u == 1 ? paint : graphite,
          (t) => canopy(u, t, s),
          0.025,
        );
      line(paint, (t) => canopy(t, 1, s), 0.018);
    }
    line(graphite, (t) => canopy(t, 0, s), 0.016);
    for (let a of [-ax, ax]) {
      let trimPoint = (t) => {
        let x = a + arch * cos(t * PI);
        let p = shell(x, 1, s);
        p[1] = rad + arch * sin(t * PI) - ride;
        return p;
      };
      line(graphite, trimPoint, 0.014);
      line(
        paint,
        (t) => {
          let x = a + arch * cos(t * PI);
          let p = trimPoint(t);
          p[1] += 0.015;
          p[2] += 0.009 * s;
          return p;
        },
        0.013,
      );
    }
    line(
      c.skirt ? graphite : paint,
      (t) => [-0.95 + t * 1.9, floor + 0.025, s * (0.89 - 0.06 * sin(PI * t))],
      0.05,
    );
    if (c.skirt)
      block(graphite, [0, floor - 0.014, s * 0.889], 2.03, 0.056, 0.158);
    line(
      graphite,
      (t) => shell(0.535 + 0.132 * sin(PI * t), t * 0.948, s),
      0.005,
    );
    line(silver, (t) => shell(0.32 + 0.168 * t, 0.196, s), 0.012);
    if (flare > 0.41 && !c.classic && !tall)
      surf(
        graphite,
        (u, v) => {
          let p = shell(
            0.679 + 0.218 * u - 0.115 * v,
            0.192 + v * (0.49 + 0.23 * u),
            s,
          );
          p[2] += 0.009 * s;
          return p;
        },
        20,
        14,
      );
    let seam = (x, t) => {
      let p = shell(x, t, s);
      p[2] += s * 0.007;
      return p;
    };
    line(
      graphite,
      (t) =>
        seam(-0.865 + 0.066 * t + 0.03 * Math.sin(t * PI), 0.055 + t * 0.85),
      0.004,
    );
    line(
      graphite,
      (t) => seam(-0.8 + 1.34 * t, 0.905 + 0.035 * Math.sin(t * PI)),
      0.004,
    );
    line(
      graphite,
      (t) => seam(0.535 + 0.132 * Math.sin(PI * t), t * 0.904),
      0.004,
    );
    line(
      graphite,
      (t) => {
        let p = edge(
          -2.199 + Math.max(0.78, A + 2.207) * t,
          s * (0.42 + 0.242 * t),
        );
        p[1] += 0.004;
        return p;
      },
      0.004,
    );
    line(
      graphite,
      (t) => {
        let p = edge(-2.199, s * 0.42 * t);
        p[1] += 0.005;
        return p;
      },
      0.004,
    );
    line(
      paint,
      (t) => {
        let p = edge(-2.126 + 1.011 * t, s * (0.477 + 0.16 * t));
        p[1] += 0.005;
        return p;
      },
      0.0075,
    );
    if (!c.classic && !tall)
      for (let j = 0; j < 3; j++) {
        line(
          graphite,
          (t) => {
            let p = shell(0.724 + j * 0.056 + 0.027 * t, 0.24 + 0.35 * t, s);
            p[2] += s * 0.019;
            return p;
          },
          0.011,
        );
      }
    let mx = A + 0.287;
    line(
      graphite,
      (t) => [mx + 0.083 * t, belt + 0.115 * t, s * (0.752 + 0.232 * t)],
      0.026,
    );
    let mirror = obj(new T.SphereGeometry(1, 28, 14), paint, [
      mx + 0.092,
      belt + 0.128,
      1.005 * s,
    ]);
    mirror.scale.set(0.088, 0.056, 0.139);
    let reflector = obj(new T.SphereGeometry(1, 28, 14), silver, [
      mx + 0.161,
      belt + 0.131,
      1.008 * s,
    ]);
    reflector.scale.set(0.021, 0.043, 0.106);
    line(
      led,
      (t) => [
        mx + 0.025 + 0.031 * t,
        belt + 0.128 - 0.006 * t,
        s * (0.995 + 0.112 * t),
      ],
      0.004,
    );
    if (c.vents && !c.classic)
      for (let i = 0; i < 4; i++)
        surf(graphite, (u, v) => {
          let p = edge(-1.865 + i * 0.086 + 0.048 * u, s * (0.166 + 0.275 * v));
          p[1] += 0.008;
          return p;
        });
    if (c.canards)
      for (let i = 0; i < 2; i++)
        block(
          graphite,
          [-1.973, 0.223 + i * 0.11, 0.858 * s],
          0.387,
          0.029,
          0.225,
          0.188,
        );
  }
  for (let a of [-1, 1]) {
    let endFace = (u, v) => {
      let p = edge(2.285 * a, u),
        q = shell(a * 2.285, v, Math.sign(u));
      return [
        p[0] + a * 0.043 * sin(v * PI),
        p[1] * (1 - v) + v * floor,
        u * (a == -1 ? waist(-2.285) : waist(2.285)) +
          (q[2] - Math.sign(u) * waist(a * 2.285)) * abs(u),
      ];
    };
    surf(paint, (u, v) => endFace(2 * u - 1, v), 52, 18);
    let fascia = (u, v) => {
      let p = endFace(u, v);
      p[0] += a * 0.012;
      return p;
    };
    surf(
      graphite,
      (u, v) => fascia((2 * u - 1) * (0.74 + 0.149 * v), 0.51 + 0.47 * v),
      38,
      10,
    );
    for (let k = -15; k <= 15; k++)
      line(
        hide,
        (t) => {
          let p = fascia(k * (0.045 + 0.008 * t), 0.536 + 0.4 * t);
          p[0] += a * 0.009;
          return p;
        },
        0.004,
      );
    for (let j = 0; j < 6; j++)
      line(
        graphite,
        (u) => {
          let p = fascia((2 * u - 1) * 0.77, 0.538 + j * 0.073);
          p[0] += a * 0.008;
          return p;
        },
        0.01,
      );
    if (a == -1 && lamp < 0.19) {
      surf(
        graphite,
        (u, v) => fascia((u - 0.5) * 0.898, 0.106 + v * 0.35),
        24,
        8,
      );
      for (let j = 0; j < 6; j++)
        line(
          j == 0 || j == 5 ? silver : graphite,
          (t) => {
            let p = fascia((t - 0.5) * 0.9, 0.106 + j * 0.07);
            p[0] -= 0.012;
            return p;
          },
          j == 0 || j == 5 ? 0.009 : 0.007,
        );
      for (let j = -8; j <= 8; j++)
        line(
          graphite,
          (t) => {
            let p = fascia(j * 0.052, 0.129 + t * 0.309);
            p[0] -= 0.004;
            return p;
          },
          0.006,
        );
      let p = fascia(0, 0.29);
      block(silver, [p[0] - 0.027, p[1], 0], 0.028, 0.057, 0.087);
    }
    if (a == -1 && lamp >= 0.19) {
      for (let s of [-1, 1]) {
        surf(
          graphite,
          (u, v) => {
            let p = fascia(
              s * (0.648 + 0.264 * u - 0.059 * v),
              0.495 + 0.401 * v,
            );
            p[0] -= 0.016;
            return p;
          },
          18,
          8,
        );
        for (let j = 0; j < 3; j++)
          line(
            graphite,
            (t) => {
              let p = fascia(s * (0.642 + 0.232 * t), 0.572 + j * 0.128);
              p[0] -= 0.032;
              return p;
            },
            0.012,
          );
      }
    }
    for (let s of [-1, 1]) {
      if (lamp < 0.19 && a == -1) {
        for (let k of [0.58, 0.826]) {
          let p = fascia(k * s, 0.28),
            o = obj(
              new T.CylinderGeometry(0.09, 0.084, 0.053, 32),
              graphite,
              p,
            );
          o.rotation.z = PI / 2;
          let lampGlass = obj(new T.SphereGeometry(0.052, 18, 12), silver, [
            p[0] - 0.032,
            p[1],
            p[2],
          ]);
          lampGlass.scale.x = 0.28;
          obj(new T.TorusGeometry(0.084, 0.007, 8, 32), silver, [
            p[0] - 0.025,
            p[1],
            p[2],
          ]).rotation.y = PI / 2;
          obj(new T.TorusGeometry(0.061, 0.009, 8, 36), led, [
            p[0] - 0.032,
            p[1],
            p[2],
          ]).rotation.y = PI / 2;
        }
      } else {
        let path = (u, v) => {
          let p = fascia(
            s *
              ((lamp > 0.79 || a == 1 ? 0 : 0.33) +
                u * (lamp > 0.79 || a == 1 ? 0.97 : 0.64)),
            0.209 + 0.211 * v - 0.104 * u * lamp,
          );
          p[0] += a * 0.009 * v;
          return p;
        };
        surf(graphite, path);
        for (let k of [0, 1])
          line(
            a == 1 ? red : led,
            (u) => {
              let p = path(u, 0.183 + 0.576 * k);
              p[0] += a * 0.013;
              return p;
            },
            k ? 0.006 : 0.012,
          );
      }
    }
  }
  for (let u of c.openTop ? [0] : [0, 1])
    surf(
      glass,
      (t, v) => {
        let p = canopy(u, v, t * 2 - 1);
        p[0] += (u ? 1 : -1) * 0.079 * sin(t * PI);
        p[1] += 0.046 * sin(t * PI);
        return p;
      },
      38,
      24,
    );
  if (!c.openTop)
    surf(
      c.carbon ? graphite : paint,
      (u, t) => {
        let p = canopy(u, 1, t * 2 - 1);
        p[0] += (2 * u - 1) * 0.079 * sin(t * PI);
        p[1] += 0.047 * sin(t * PI);
        return p;
      },
      38,
      24,
    );
  else {
    block(graphite, [0, belt + 0.036, 0], 1.52, 0.088, 1.448);
    for (let j of [-1, 1]) {
      block(
        graphite,
        [0.35, belt + 0.19, j * 0.354],
        0.148,
        0.37,
        0.396,
        -0.15,
      );
      block(graphite, [0.39, belt + 0.417, j * 0.354], 0.132, 0.135, 0.235);
    }
  }
  if (c.split) {
    let path = (u, v) => [
      -2.395 + 0.251 * Math.pow(Math.abs(u * 2 - 1), 3) + 0.32 * v,
      floor - 0.008 - 0.019 * Math.pow(Math.abs(u * 2 - 1), 4),
      1.9 * (u - 0.5),
    ];
    surf(graphite, path, 56, 9);
    line(graphite, (t) => path(t, 0), 0.022, 64);
    for (let s of [-1, 1])
      line(
        silver,
        (t) => [-2.295 + 0.104 * t, floor + 0.17 * t, 0.495 * s],
        0.006,
      );
  }
  if (c.diff)
    for (let j = -4; j <= 4; j++)
      block(
        graphite,
        [2.116, floor - 0.02, 0.152 * j],
        0.461,
        0.111,
        0.019,
        0.16,
      );
  if (c.classic) {
    for (let s of [-1, 1]) {
      line(silver, (t) => shell(-2.23 + 4.46 * t, 0.065, s), 0.012, 82);
      for (let j = 0; j < 3; j++)
        line(
          silver,
          (t) => {
            let p = shell(-0.84 + j * 0.099 + 0.038 * t, 0.19 + 0.285 * t, s);
            p[2] += 0.018 * s;
            return p;
          },
          0.013,
        );
      line(silver, (t) => canopy(t, 0, s), 0.017);
      for (let d of [-1, 1])
        line(
          silver,
          (t) => [
            d * (2.347 - 0.179 * t * t),
            floor + 0.153 + 0.028 * t * t,
            0.889 * s * t,
          ],
          0.033,
        );
    }
    surf(
      paint,
      (u, t) => {
        let p = edge(-1.92 + u * 0.83, (t - 0.5) * 0.468);
        p[1] += 0.059 * (1 - u) * Math.sin(t * Math.PI) + 0.008;
        return p;
      },
      30,
      20,
    );
    block(graphite, [-1.926, top(-1.92, 0) + 0.048, 0], 0.042, 0.053, 0.286);
    for (let s of [-1, 1])
      for (let j = 0; j < 4; j++)
        line(
          graphite,
          (t) => {
            let p = edge(-1.48 + 0.36 * t, s * (0.332 + 0.067 * j));
            p[1] += 0.012;
            return p;
          },
          0.009,
        );
  }
  kit(car, c, H + ride);
  block(graphite, [0, floor + 0.008, 0], 4.43, 0.074, 1.475);
}
