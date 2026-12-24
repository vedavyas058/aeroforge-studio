import { clamp, calc, parts } from "./physics";
export const motors = {
  "Inline-2": [0.624, 38, 72, 5500],
  Rotary: [1.3, 255, 125, 8500],
  "Inline-3": [1.2, 105, 111, 6800],
  "Inline-4": [2, 198, 145, 7300],
  "Inline-5": [3.7, 240, 178, 6200],
  "Inline-6": [3, 323, 192, 7200],
  "Flat-4": [2.4, 224, 158, 7350],
  "Flat-6": [3.8, 410, 194, 7900],
  V6: [3, 325, 185, 7400],
  V8: [5, 470, 217, 7300],
  V10: [5.2, 610, 244, 8500],
  V12: [6.5, 780, 283, 8900],
  W16: [8, 985, 410, 6800],
  Hybrid: [2, 255, 258, 6800],
  Electric: [0, 405, 315, 16000],
};
const modelLitres = {
  "Mahindra Thar": 2.2,
  "Mahindra Thar Roxx": 2.2,
  "Mahindra XUV 3XO": 1.2,
  "Ferrari 599 GTO": 6,
  "BMW M4 Competition": 3,
  "BMW M5": 4.4,
  "BMW M8": 4.4,
  "BMW X6 M": 4.4,
  "Toyota Supra": 3,
  "Dodge Challenger": 5.7,
  "Bugatti Bolide": 8,
  "Ford GT40": 7,
  "Lancia Rally 037": 2,
  "Porsche 911 GT3 RS": 4,
};
export function engineSpec(c) {
  let kind =
    Object.keys(motors).find((k) =>
      c.motor
        .toLowerCase()
        .replace(/[ -]/g, "")
        .endsWith(k.toLowerCase().replace(/[ -]/g, "")),
    ) || "Inline-4";
  let [l, hp, kg, rpm] = motors[kind],
    litres =
      kind == "Electric"
        ? 0
        : c.litres || modelLitres[c.brand + " " + c.name] || l;
  return {
    kind,
    l: litres,
    kg,
    rpm,
    hp,
    cyl:
      kind == "Electric"
        ? 0
        : kind == "Rotary"
          ? 2
          : kind == "Hybrid"
            ? 4
            : parseInt(kind.match(/\d+/)?.[0] || 4),
  };
}
export function description(c) {
  let x = engineSpec(c);
  return x.l ? x.l.toFixed(1) + " L " + x.kind : "Electric motor";
}
export function swap(c, kind, size) {
  let before = engineSpec(c),
    [l, hp, weight] = motors[kind],
    litres = l ? clamp(Number(size) || l, 0.6, 10) : 0;
  let patch = {
    motor: kind,
    litres,
    hp: Math.round(hp * (l ? (litres / l) ** 0.87 : 1)),
    kg: clamp(
      Math.round(c.kg - before.kg + weight + 9 * (litres - l)),
      850,
      3500,
    ),
  };
  if (kind !== before.kind) patch.battery = undefined;
  if (kind == "Electric")
    for (let k of [
      "turbo",
      "twin",
      "supercharger",
      "cool",
      "headers",
      "exhaust",
      "injectors",
      "pump",
      "intake",
      "clutch",
      "nitro",
      "oil",
    ])
      patch[k] = false;
  return patch;
}
export function parseEngine(c, s) {
  let match = s.match(
    /\b(v\s*-?\s*(?:6|8|10|12)|w16|flat[ -]?[46]|(?:inline|i)[ -]?[23456]|rotary|electric|ev|hybrid)\b/i,
  )?.[0];
  let size = s.match(
    /\b(\d{1,2}(?:\.\d{1,2})?)\s*[- ]?(?:litres?|liters?|ltr|l)(?=\b|v\d)/i,
  )?.[1];
  if (!match && !size) return null;
  let normal = (t) =>
    t
      .toLowerCase()
      .replace(/[ -]/g, "")
      .replace(/^i(?=\d)/, "inline")
      .replace(/^ev$/, "electric");
  let kind = match
    ? Object.keys(motors).find((k) => normal(k) == normal(match))
    : engineSpec(c).kind;
  if (kind)
    return swap(
      c,
      kind,
      size || (engineSpec(c).kind == kind ? engineSpec(c).l : null),
    );
}
export function enhance(c, focus) {
  let sets =
    c.motor == "Electric"
      ? [
          ["ecu", "radiator", "brake"],
          ["ecu", "spring", "brake", "radiator"],
        ]
      : [
          ["intake", "exhaust", "ecu", "brake"],
          [
            "turbo",
            "cool",
            "radiator",
            "ecu",
            "intake",
            "clutch",
            "exhaust",
            "pump",
            "injectors",
            "brake",
          ],
          [
            "twin",
            "cool",
            "oil",
            "radiator",
            "ecu",
            "intake",
            "clutch",
            "exhaust",
            "pump",
            "injectors",
            "brake",
            "headers",
            "spring",
          ],
        ];
  return sets
    .map((keys, i) => {
      let patch = {};
      if (i > 0 && c.motor != "Electric")
        Object.assign(patch, {
          turbo: false,
          twin: false,
          supercharger: false,
        });
      for (let k of keys) patch[k] = true;
      if (
        focus &&
        parts[focus] &&
        (!["turbo", "twin"].includes(focus) || i === 1)
      )
        patch[focus] = true;
      if (patch.twin) patch.turbo = false;
      let p = calc({ ...c, ...patch }),
        score =
          p.hp / (p.weight / 1000) - p.warnings.length * 51 - p.cost * 0.003;
      return { patch, p, score };
    })
    .sort((a, b) => b.score - a.score)[0];
}
export function splits(c, start, end) {
  let p = calc(c),
    v = 0,
    t = 0,
    x = 0,
    prev = start ? null : 0;
  if (
    !Number.isFinite(end + start) ||
    end <= start ||
    start < 0 ||
    end > p.top + 1
  )
    return null;
  for (let i = 0; i < 9000; i++) {
    let a = p.acc(v);
    if (a < 0.001) break;
    let d = a * 0.01;
    if (prev == null && v + d >= start / 3.6) prev = t + (start / 3.6 - v) / a;
    if (v + d >= end / 3.6) {
      let h = (end / 3.6 - v) / a;
      return { time: t + h - prev, dist: x + v * h + 0.5 * a * h * h };
    }
    x += (v + 0.5 * d) * 0.01;
    v += d;
    t += 0.01;
  }
  return null;
}
export function componentList(c) {
  if (c.motor == "Electric")
    return [
      ["Drive motor", "Electromagnetic torque turns the driven axle.", "ecu"],
      ["Inverter", "Controls phase current to set torque.", "ecu"],
      ["Radiator", "Transfers heat from coolant to the air.", "radiator"],
      ["Power cables", "Carry electrical power between pack and inverter."],
      ["Reduction gear", "Steps motor speed down at the axle."],
      ["Controller", "Manages torque and regenerative braking.", "ecu"],
      ["12 V battery", "Powers the controller and cabin electrics."],
      ["Cooling pump", "Circulates coolant around the motor and inverter."],
    ];
  return [
    [
      description(c),
      "The block contains " +
        engineSpec(c).cyl +
        " cylinders. Swap the complete engine or choose another displacement below.",
      "ecu",
    ],
    [
      c.twin
        ? "Twin turbo"
        : c.supercharger
          ? "Supercharger"
          : c.turbo
            ? "Turbo"
            : "Turbo mount",
      "A compressor increases air charge. Boost adds heat and increases fuel demand.",
      c.twin ? "twin" : c.supercharger ? "supercharger" : "turbo",
    ],
    ["Radiator", "The front heat exchanger cools engine coolant.", "radiator"],
    [
      "Intake",
      "Feeds filtered air through the throttle to the manifold.",
      "intake",
    ],
    ["Headers", "Exhaust runners route pulses to a collector.", "headers"],
    ["ECU", "Controls ignition and fuel delivery.", "ecu"],
    ["Battery", "Powers the starter motor and onboard electronics."],
    ["Fuel rail", "Feeds pressurised fuel to the injectors.", "injectors"],
    ["Charge cooler", "Reduces compressor outlet temperatures.", "cool"],
    ["Oil system", "Circulates and cools lubricant.", "oil"],
    [
      "Exhaust",
      "A freer exhaust changes simulated back pressure, sound and power.",
      "exhaust",
    ],
    ["Strut brace", "Ties the suspension towers together.", "brace"],
  ];
}
