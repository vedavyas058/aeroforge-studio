import { routeFor } from "./course";
export const shapes = {
  "Sports car": [4.57, 1.9, 1.3, 1460, 420, 0.313, 0.058, "Flat-6", "RWD"],
  Supercar: [4.7, 2.02, 1.15, 1520, 690, 0.326, 0.16, "V10", "AWD"],
  Coupe: [4.62, 1.86, 1.39, 1540, 335, 0.29, 0.02, "V6", "RWD"],
  Sedan: [4.85, 1.85, 1.47, 1610, 225, 0.265, -0.03, "Inline-4", "FWD"],
  Hatchback: [4.02, 1.77, 1.51, 1190, 140, 0.318, -0.06, "Inline-4", "FWD"],
  SUV: [4.78, 1.96, 1.8, 2060, 295, 0.352, -0.05, "V6", "AWD"],
  Pickup: [5.45, 2.05, 1.87, 2310, 380, 0.41, -0.03, "V8", "AWD"],
  Wagon: [4.85, 1.9, 1.52, 1720, 280, 0.302, -0.02, "Inline-6", "AWD"],
  Van: [5.03, 2.02, 2.04, 2220, 165, 0.39, -0.02, "Inline-4", "FWD"],
};
export const paints = {
  "GT Silver": "#bfc2c9",
  "Arctic White": "#f4f6ff",
  "Jet Black": "#22252c",
  "Guards Red": "#f42632",
  "Racing Yellow": "#ffc213",
  "Shark Blue": "#2069ed",
  "Python Green": "#1fa66e",
  Ultraviolet: "#904cd8",
  Orange: "#ff650d",
  Pink: "#ff66a5",
  Gold: "#cd9437",
  Bronze: "#a86137",
  Teal: "#008c95",
  Cyan: "#00ccef",
  Grey: "#626573",
  Navy: "#17294e",
  Lime: "#a3de22",
  Maroon: "#8b1324",
};
export const rims = ["Weissach", "Monoblock", "Aurum", "Apex"];
export const parts = {
  split: ["Front splitter", 1250, 3],
  wing: ["Rear wing", 3100, 8],
  diff: ["Rear diffuser", 1500, 4],
  skirt: ["Side skirts", 850, 4],
  flat: ["Flat floor", 1000, 7],
  vents: ["Hood vents", 440, -1],
  carbon: ["Carbon body", 9300, -110],
  turbo: ["Turbocharger", 3400, 18],
  twin: ["Twin turbo", 6800, 28],
  cool: ["Intercooler", 950, 7],
  intake: ["Sport intake", 370, -1],
  ecu: ["ECU tune", 700, 0],
  exhaust: ["Race exhaust", 1400, -8],
  brake: ["Carbon brakes", 4600, -12],
  spring: ["Coilovers", 1600, -3],
  lsd: ["Limited-slip diff", 1850, 6],
  clutch: ["Race clutch", 920, 1],
  nitro: ["Nitrous boost", 1100, 10],
  supercharger: ["Supercharger", 4600, 22],
  pump: ["Fuel pump", 440, 2],
  injectors: ["Injectors", 620, 1],
  radiator: ["Race radiator", 730, 3],
  oil: ["Oil cooler", 580, 3],
  headers: ["Headers", 850, -3],
  brace: ["Strut brace", 470, 3],
  canards: ["Canards", 390, 1],
};
export const base = (type = "Sports car") => {
  let [l, w, h, kg, hp, cd, cl, motor, drive] = shapes[type];
  return {
    type,
    l,
    w,
    h,
    kg,
    hp,
    cd,
    cl,
    motor,
    drive,
    brand: "AeroForge",
    name: "Apex GT",
    pos: ["Supercar"].includes(type) ? "Mid" : "Front",
    paint: paints["GT Silver"],
    wheel: 0,
    height: 0,
    angle: 10,
    tyre: "Street",
    tc: 2,
    abs: true,
    esc: true,
    launch: true,
    camber: 1,
    pressure: 32,
    stiff: 50,
    splitAWD: 50,
    seed: 0,
    trim: "Sport",
  };
};
export const start = {
  ...base(),
  brand: "Porsche",
  name: "911 GT3 RS",
  motor: "4.0L Flat-6",
  pos: "Rear",
  hp: 518,
  kg: 1435,
  cd: 0.31,
  cl: 0.145,
  wing: true,
  split: true,
  diff: true,
  skirt: true,
  tyre: "Sport",
  cover: true,
  trim: "Track",
};
export const tracks = {
  "Forge Circuit": [
    1,
    0,
    [
      [910, 0],
      [185, 65],
      [420, 0],
      [295, 155],
      [490, 0],
      [106, 32],
      [250, 0],
      [310, 90],
      [565, 0],
      [180, 55],
      [510, 0],
      [310, 160],
    ],
  ],
  "City streets": [
    0.85,
    0.4,
    [
      [260, 0],
      [54, 20],
      [420, 0],
      [78, 31],
      [350, 0],
      [95, 30],
    ],
  ],
  Highway: [
    1,
    0,
    [
      [3500, 0],
      [1100, 690],
      [2400, 0],
    ],
  ],
  "Desert sand": [
    0.47,
    0.9,
    [
      [610, 0],
      [205, 100],
      [470, 0],
      [160, 95],
      [580, 0],
    ],
  ],
  "Gravel rally": [
    0.68,
    0.64,
    [
      [310, 0],
      [87, 46],
      [263, 0],
      [88, 38],
      [480, 0],
      [130, 63],
      [203, 0],
      [94, 52],
    ],
  ],
  "Wet circuit": [0.67, 0, []],
  "Mountain pass": [
    0.94,
    0.12,
    [
      [243, 0],
      [64, 19],
      [326, 0],
      [70, 27],
      [278, 0],
      [86, 29],
      [318, 0],
      [97, 34],
      [186, 0],
      [108, 50],
    ],
  ],
};
tracks["Wet circuit"][2] = tracks["Forge Circuit"][2];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  round = Math.round;
export function calc(c, speed = 200, yaw = 0) {
  const f = (k) => (c[k] ? 1 : 0),
    q = 0.5 * 1.225 * (speed / 3.6) ** 2,
    area = c.area || c.w * (c.h + c.height / 1000) * 0.82,
    ev = c.motor == "Electric";
  const electric = ev || c.motor == "Hybrid",
    reference = ev ? 75 : 15,
    capacity = electric ? (c.battery ?? reference) : 0,
    addedCapacity = electric ? capacity - reference : 0;
  let weight =
    c.kg +
    5 * addedCapacity +
    Object.entries(parts).reduce((n, [k, v]) => n + v[2] * f(k), 0) +
    (c.wheel == 1 ? 12 : c.wheel == 2 ? -6 : 0);
  let cost =
    Math.max(0, addedCapacity) * 140 +
    Object.entries(parts).reduce((n, [k, v]) => n + v[1] * f(k), 0) +
    [0, 1100, 1750, 2300][c.wheel] +
    (c.tyre == "Street" ? 0 : 950);
  const boost =
    (ev
      ? 0
      : f("turbo") * 0.245 +
        f("supercharger") * 0.202 +
        f("headers") * 0.022 +
        f("injectors") * 0.009 +
        f("twin") * 0.395 +
        f("exhaust") * 0.034 +
        f("intake") * 0.02 +
        f("nitro") * 0.14 +
        f("cool") * (c.turbo || c.twin ? 0.045 : 0.005)) +
    f("ecu") * 0.075;
  const hp = round(c.hp * (1 + boost) * (1 - (c.wear || 0) * 0.00055)),
    torque = round(hp * (ev ? 1.55 : c.turbo || c.twin ? 1.31 : 1.02));
  const a = c.angle / 10,
    side = Math.sin((Math.abs(yaw) * Math.PI) / 180) ** 2;
  // Finite-wing estimate. Apply the lifting surface coefficients to its planform,
  // then normalize by vehicle reference area. The stall roll-off is illustrative.
  const span = c.w * (c.wingProfile?.span || 0.995),
    chord = c.wingProfile?.chord || 0.312;
  const aspect = span / chord,
    eff = 0.79;
  const alpha = ((c.angle + 2.5) * Math.PI) / 180;
  const stall = clamp((c.angle - 15) / 7, 0, 1);
  const liftWing =
    ((2 * Math.PI * alpha) / (1 + 2 / (aspect * eff))) *
    (1 - 0.41 * stall ** 1.4);
  const wingFactor = (f("wing") * span * chord) / Math.max(0.1, area);
  const dragWing =
    0.028 +
    0.009 * a * a +
    liftWing ** 2 / (Math.PI * eff * aspect) +
    0.11 * stall ** 2;
  let cd =
    c.cd +
    (c.genes
      ? 0.051 * (c.genes[4] - 0.5) +
        0.044 * (c.genes[11] - 0.5) -
        0.036 * (c.genes[2] - 0.5) +
        0.024 * (c.genes[7] - 0.5)
      : 0) +
    (c.openTop ? 0.039 : 0) +
    0.009 * f("split") +
    0.008 * f("canards") +
    0.00021 * Math.abs(c.rake || 0) +
    dragWing * wingFactor -
    0.011 * f("diff") -
    0.005 * f("skirt") -
    0.018 * f("flat") +
    0.004 * f("vents") +
    0.00024 * c.height +
    0.19 * side +
    (c.tyre == "Off-road" ? 0.025 : 0);
  let front =
    c.cl * 0.46 +
    0.236 * f("split") +
    0.067 * f("canards") +
    0.001 * (c.rake || 0) +
    0.048 * f("flat") +
    0.028 * f("vents") +
    0.03 * f("skirt") -
    0.00065 * c.height;
  let back =
    c.cl * 0.54 +
    0.13 * f("diff") +
    liftWing * wingFactor +
    0.054 * f("flat") +
    0.032 * f("skirt") -
    0.0005 * c.height;
  let cl = (front + back) * (1 - 0.7 * side),
    drag = q * area * cd,
    down = q * area * cl;
  let power = hp * 745.7 * (c.drive == "AWD" ? 0.81 : 0.86),
    roll = weight * 9.81 * 0.014,
    k = 0.6125 * area * cd,
    top = 0,
    hi = 180;
  for (let i = 0; i < 22; i++) {
    let v = (top + hi) * 0.5;
    if ((roll + k * v * v) * v < power) top = v;
    else hi = v;
  }
  let grip =
    { Street: 1, Sport: 1.17, Slick: 1.33, Rain: 0.94, "Off-road": 0.87 }[
      c.tyre
    ] +
    f("lsd") * 0.026 +
    f("brace") * 0.015 -
    (c.wear || 0) * 0.0021 -
    Math.abs(c.toe || 0) * 0.03 +
    f("spring") * 0.035 -
    Math.abs(c.pressure - 32) * 0.004 -
    Math.abs(c.camber - 1.5) * 0.012;
  let acc = (v, mu = grip) =>
    Math.max(
      0,
      Math.min(
        mu *
          9.81 *
          (c.drive == "AWD"
            ? 1.03 - Math.abs(c.splitAWD - 50) * 0.002
            : c.drive == "FWD"
              ? 0.66
              : 0.84) *
          (c.launch ? 1 : 0.91) *
          (1 - 0.011 * Math.abs(c.tc - 2)),
        (power / Math.max(v, 2) / weight) *
          (1 + 0.045 * ((c.finalDrive || 3.4) - 3.4) * Math.exp(-v / 23)),
      ) -
        (roll + k * v * v) / weight,
    );
  let t = 0,
    v = 0,
    x = 0,
    s100,
    s200,
    quarter;
  for (let i = 0; i < 1500; i++) {
    let dv = acc(v) * 0.025;
    x += (v + dv / 2) * 0.025;
    v += dv;
    t += 0.025;
    if (!s100 && v >= 100 / 3.6)
      s100 = t - (0.025 * (v - 100 / 3.6)) / Math.max(1e-10, dv);
    if (!s200 && v >= 200 / 3.6)
      s200 = t - (0.025 * (v - 200 / 3.6)) / Math.max(1e-10, dv);
    if (!quarter && x >= 402.336) quarter = t - (x - 402.336) / v;
    if (quarter && (s200 || top < 200 / 3.6)) break;
  }
  const warnings = [];
  if ((c.turbo || c.twin) && !c.cool)
    warnings.push("Boost adds heat. Pair it with an intercooler.");
  if (boost > 0.3 && !(c.radiator || c.oil))
    warnings.push(
      "High sustained output. Review oil and coolant temperatures.",
    );
  if (boost > 0.37 && !(c.injectors && c.pump))
    warnings.push(
      "Fuel delivery may limit sustained boost. Inspect pump and injectors.",
    );
  if (boost > 0.32 && !c.clutch && !ev)
    warnings.push("Added torque may exceed the stock clutch rating.");
  if (back > 0.38 && front < back * 0.32)
    warnings.push("Rear-biased downforce. Try a front splitter.");
  if (c.height < -35)
    warnings.push("Very low clearance can cause bottoming on uneven roads.");
  const usePer100 = (roll + k * (100 / 3.6) ** 2) / (0.9 * 36) + 1.1;
  return {
    capacity,
    usePer100,
    rangeKm: Math.round((92 * capacity) / usePer100),
    weight,
    hp,
    torque,
    cost,
    cd,
    cl,
    area,
    drag,
    down,
    front: front * q * area * (1 - 0.7 * side),
    top: round(top * 3.6),
    grip,
    acc,
    coast: (v) => (roll + k * v * v) / weight,
    powerAccel: (v) =>
      (power / (weight * Math.max(2, v))) *
      (1 + 0.045 * ((c.finalDrive || 3.4) - 3.4) * Math.exp(-v / 23)),
    s100,
    s200,
    quarter,
    warnings,
  };
}
export function lap(c, track) {
  let p = calc(c),
    [mu, rough, segments] = tracks[track],
    wet = track == "Wet circuit";
  mu *=
    p.grip *
    (wet ? (c.tyre == "Rain" ? 1.47 : c.tyre == "Slick" ? 0.55 : 0.91) : 1) *
    (1 +
      rough * (c.tyre == "Off-road" ? 0.48 : -0.15) +
      rough * (c.height / 350 + (45 - c.stiff) / 350)) *
    (c.esc ? 1 : 0.97) *
    (1 - Math.abs(c.stiff - 75) / 1900) *
    (1 - Math.abs((c.damp ?? 50) - (rough > 0.2 ? 35 : 72)) / 2100);
  const route = routeFor(track, segments),
    road = [];
  const braking =
    (c.brake ? 1 : 0.925) *
    (c.abs ? 1 : 0.84) *
    (1 - Math.abs((c.bias || 62) - 62) * 0.003);
  const frontShare =
    c.drive === "FWD" ? 1 : c.drive === "RWD" ? 0 : (c.splitAWD ?? 50) / 100;
  const axleLoad = c.drive === "FWD" ? 0.61 : c.drive === "RWD" ? 0.46 : 0.52;
  const transfer = Math.min(0.3, (c.h * 0.34) / (0.6 * c.l));
  const assist =
    (c.launch ? 1 : 0.94) * (1 - 0.011 * Math.abs((c.tc ?? 2) - 2));
  const limit = (v) =>
    mu * Math.max(1, 9.81 + (0.6125 * p.cl * p.area * v * v) / p.weight);
  function remaining(v, k) {
    return Math.sqrt(Math.max(0, limit(v) ** 2 - (v * v * k) ** 2));
  }
  let d = 0,
    t = 0;
  for (const seg of route.sections) {
    const n = Math.ceil(seg.len / 2.5),
      ds = seg.len / n,
      k = seg.k,
      r = k ? 1 / Math.abs(k) : 0;
    const cap = Math.min(
      p.top / 3.6,
      Math.sqrt(
        (mu * 9.81) /
          Math.max(
            0.000001,
            Math.abs(k) - (mu * 0.6125 * p.cl * p.area) / p.weight,
          ),
      ),
    );
    for (let i = 0; i < n; i++) {
      road.push({ d, ds, k, r, turn: seg.turn, cap });
      d += ds;
    }
  }
  // Limit corner entry at the boundary using the grip left after lateral load.
  let v = road.at(-1).cap;
  for (let i = road.length - 1; i >= 0; i--) {
    let a = road[i],
      lo = Math.min(v, a.cap),
      hi = Math.min(
        a.cap,
        Math.sqrt(v * v + 2 * a.ds * (limit(a.cap) + p.coast(a.cap))),
      );
    for (let j = 0; j < 16; j++) {
      let u = (lo + hi) / 2;
      if (
        u * u <=
        v * v + 2 * a.ds * (braking * remaining(u, a.k) + p.coast(v))
      )
        lo = u;
      else hi = u;
    }
    a.exit = v;
    v = lo;
  }
  v = 0;
  for (const a of road) {
    let grip = remaining(v, a.k),
      drag = p.coast(v);
    // The driven axle with the least reserve limits torque. Weight shifts rearward on launch.
    let front =
      ((axleLoad + (transfer * drag) / 9.81) * grip) /
      Math.max(0.001, frontShare + (transfer * grip) / 9.81);
    let rear =
      ((1 - axleLoad - (transfer * drag) / 9.81) * grip) /
      Math.max(0.001, 1 - frontShare - (transfer * grip) / 9.81);
    const drive =
      Math.min(
        grip,
        frontShare ? front : Infinity,
        frontShare < 1 ? rear : Infinity,
      ) * assist;
    let next = Math.min(
      a.cap,
      a.exit,
      Math.sqrt(
        Math.max(
          0,
          v * v + 2 * (Math.min(p.powerAccel(v), drive) - drag) * a.ds,
        ),
      ),
    );
    if (a.k && next > v) {
      let lo = v,
        hi = next;
      for (let i = 0; i < 12; i++) {
        const u = (lo + hi) / 2;
        if ((u * u - v * v) / (2 * a.ds) + drag <= remaining(u, a.k)) lo = u;
        else hi = u;
      }
      next = lo;
    }
    a.t = t;
    a.v = v;
    a.ax = (next * next - v * v) / (2 * a.ds);
    const force = a.ax + drag;
    a.braking = force < -0.02;
    a.lat = v * v * a.k;
    a.usage = Math.hypot(force, a.lat) / limit(v);
    a.long = force / limit(v);
    a.front = Math.max(0.1, Math.min(0.9, axleLoad - (transfer * a.ax) / 9.81));
    a.throttle = Math.max(0, force / p.powerAccel(v));
    a.slip = a.braking
      ? -0.065 * Math.abs(a.long)
      : (0.052 * Math.max(0, force)) / Math.max(0.1, drive);
    t += (2 * a.ds) / Math.max(0.1, v + next);
    v = next;
  }
  road.push({ ...road.at(-1), d, t, v, ds: 0, ax: 0, slip: 0, braking: false });
  let sec = [
    0,
    ...[1, 2].map((i) => road.find((a) => a.d >= (d * i) / 3).t),
    t,
  ];
  return {
    p,
    road,
    route,
    d,
    t,
    sectors: sec.slice(1).map((s, i) => s - sec[i]),
  };
}
export function time(t) {
  return Math.floor(t / 60) + ":" + (t % 60).toFixed(3).padStart(6, "0");
}
