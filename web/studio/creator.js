import { parseEngine } from "./powertrain";
import {
  base,
  start,
  shapes,
  paints,
  parts,
  calc,
  lap,
  clamp,
  round,
} from "./physics";
import rows from "./db.json";
export const norm = (x) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\W_]+/g, "");
export const db = rows.map(([b, n, t]) => [b, n, t, norm(b + n)]);
export const brands = [...new Set(db.map((r) => r[0]))];
const hash = (s) =>
  [...s].reduce((n, a) => (n * 31 + a.charCodeAt(0)) >>> 0, 13);
export function make([brand, name, type], trim = "Sport") {
  if (name == start.name && brand == start.brand && trim == "Track")
    return { ...start };
  let seed = hash(brand + name),
    c = base(type),
    flag = trim == "Track",
    ev =
      /Tesla|Rimac|Lucid|Xiaomi|BYD|Polestar|Rivian|Nio|XPeng|Zeekr/.test(
        brand,
      ) || /\bEV\b|Taycan|Electric|Ioniq|XEV|BE 6|e-tron/i.test(name);
  let hp = round(
    c.hp *
      (0.87 + (seed % 29) / 100) *
      (flag ? 1.26 : trim == "Base" ? 0.76 : 1),
  );
  return {
    ...c,
    name,
    brand,
    trim,
    seed: (seed % 100) / 50 - 1,
    hp,
    l: c.l + ((seed % 21) - 10) / 50,
    w: c.w + (((seed >>> 5) % 9) - 4) / 50,
    h: c.h + (((seed >>> 3) % 11) - 5) / 70,
    kg: c.kg + ((seed % 191) - 95),
    motor: ev ? "Electric" : c.motor,
    tyre: flag ? "Sport" : "Street",
    split: flag,
    diff: flag,
    wing: flag,
    wheel: flag ? 2 : trim == "Sport" ? 0 : 1,
  };
}
// Multinomial naive Bayes using short intent examples. Explicit physical constraints take priority.
const examples = {
  Track:
    "racing race track circuit lap time fastest track racer time attack cornering better handling grip downforce corner apex performance high grip motorsport racecar trackday compete lap record",
  Speed:
    "highway fastest maximum top speed straight line speed drag strip acceleration sprint quarter mile dragster fast top speed straight hypercar powerful",
  Efficient:
    "efficient economy aerodynamic low drag minimum resistance low drag streamliner electric long range mileage efficient clean slippery eco sustainable",
  Drift:
    "drift drifting sideways slide burnout oversteer drift drifting rear slide street drift jdm",
  Rally:
    "gravel rally dirt road offroad off road rough adventure sand dunes desert all terrain pothole potholes rocks trails offroader lifted offroad mountain safari 4x4",
  Rain: "rain rainy wet slippery storm monsoon rain water grip rain wet road winter",
  Comfort:
    "family comfort daily street commuter city luxury comfortable touring road trip quiet reliable smooth luxury everyday premium relaxing",
};
const tokens = (s) => s.toLowerCase().match(/[a-z0-9]+/g) || [];
function infer(text) {
  let data = Object.entries(examples).map(([label, s]) => [label, tokens(s)]);
  let words = tokens(text).filter(
    (t) =>
      data.some(([, a]) => a.includes(t)) &&
      ![
        "road",
        "high",
        "time",
        "top",
        "line",
        "off",
        "low",
        "all",
        "better",
        "maximum",
        "rear",
      ].includes(t),
  );
  if (!words.length) return "Custom";
  return data
    .map(([k, a]) => [
      k,
      words.reduce(
        (n, t) =>
          n +
          Math.log((a.filter((w) => w == t).length + 0.1) / (a.length + 12)),
        0,
      ),
    ])
    .sort((a, b) => b[1] - a[1])[0][0];
}
export function create(text, prev, edit, selectModel = make) {
  const s = text.toLowerCase(),
    has = (r) => r.test(s),
    goal = infer(
      s.replace(/race (exhaust|headers|intake|clutch|radiator|brakes?)/g, "$1"),
    ),
    seed = hash(s);
  const body = [
    /sports? car|roadster|sportscar|racer/,
    /super ?car|hyper ?car|exotic/,
    /coup[eé]|two.door/,
    /saloon|sedan|four.door/,
    /hatch|compact|city car/,
    /suv|crossover|jeep|4x4|off.?road/,
    /truck|pickup|pick.up/,
    /wagon|estate|shooting brake/,
    /van|mpv/,
  ].findIndex(has);
  let key = norm(s),
    named = db
      .filter((r) => r[3].length >= 6 && key.includes(r[3]))
      .sort((a, b) => b[3].length - a[3].length)[0];
  let type =
    Object.keys(shapes)[body] ||
    named?.[2] ||
    { Rally: "SUV", Comfort: "Sedan", Speed: "Supercar", Drift: "Coupe" }[
      goal
    ] ||
    "Sports car";
  let c = edit
    ? { ...prev }
    : named
      ? selectModel(named, named[1] == start.name ? "Track" : "Sport")
      : base(type);
  if (edit && body >= 0 && type != c.type && prev.original) {
    let b = base(type);
    Object.assign(c, {
      type,
      l: b.l,
      w: b.w,
      h: b.h,
      kg: b.kg,
      cd: b.cd,
      cl: b.cl,
    });
  }
  if (!edit && !named) {
    c.name = "Project One";
    c.seed = (seed % 200) / 100 - 1;
    c.l += c.seed * 0.16;
    c.h += ((seed % 12) - 6) / 100;
    c.w += c.seed * 0.055;
    c.paint = [
      "#213d4f",
      "#a21223",
      "#2d4642",
      "#b2afb3",
      "#22304b",
      "#b4ae95",
      "#5e1528",
      "#414046",
    ][seed % 8];
    c.wheel = seed % 2;
  }
  c.cover = false;
  if (goal == "Track")
    Object.assign(c, {
      split: true,
      diff: true,
      wing: true,
      tyre: "Slick",
      stiff: 83,
      height: -24,
      brake: true,
      spring: true,
      flat: true,
    });
  if (goal == "Speed")
    Object.assign(c, {
      twin: true,
      cool: true,
      clutch: true,
      flat: true,
      diff: true,
      height: -28,
      wing: false,
      tyre: "Sport",
    });
  if (goal == "Efficient")
    Object.assign(c, {
      flat: true,
      diff: true,
      wing: false,
      height: -19,
      skirt: true,
    });
  if (goal == "Drift")
    Object.assign(c, {
      drive: "RWD",
      tc: 0,
      esc: false,
      lsd: true,
      tyre: "Sport",
      camber: 3,
      height: -19,
    });
  if (goal == "Rally")
    Object.assign(c, {
      drive: "AWD",
      height: 65,
      tyre: "Off-road",
      spring: true,
      stiff: 29,
      pressure: 25,
      split: false,
      skirt: false,
    });
  if (goal == "Rain")
    Object.assign(c, {
      tyre: "Rain",
      tc: 4,
      abs: true,
      esc: true,
      drive: "AWD",
    });
  if (goal == "Comfort")
    Object.assign(c, {
      stiff: 33,
      height: 10,
      tyre: "Street",
      tc: 3,
      wing: false,
    });
  const paintText = s.replace(
    /(black|gold|bronze|silver|white|red) (wheels?|rims?|calipers?|stripes?)/g,
    "",
  );
  const color = Object.entries(paints).find(([k]) =>
    new RegExp("\\b" + k.split(" ").at(-1).toLowerCase() + "\\b").test(
      paintText,
    ),
  );
  c.paint =
    s.match(/#[0-9a-f]{6}\b/)?.[0] ||
    color?.[1] ||
    (has(/purple|violet/)
      ? paints.Ultraviolet
      : has(/gray/)
        ? paints.Grey
        : c.paint);
  if (!edit && has(/electric|\bev\b/)) {
    c.cd -= 0.023;
    c.kg += 178;
  }
  if (has(/wide/)) c.w = Math.min(2.27, c.w + 0.105);
  if (has(/lower|slam|low.slung/)) c.height = Math.max(-48, c.height - 25);
  if (has(/lifted|raise|higher/)) c.height = Math.min(80, c.height + 40);
  if (has(/gold|bronze/) && has(/rim|wheel/)) c.wheel = 2;
  if (has(/black (rim|wheel)/)) c.wheel = 0;
  if (has(/silver (rim|wheel)/)) c.wheel = 1;
  if (has(/front.engine/)) c.pos = "Front";
  if (has(/mid.engine/)) c.pos = "Mid";
  if (has(/rear.engine/)) c.pos = "Rear";
  let changeMotor = parseEngine(c, s);
  if (changeMotor) Object.assign(c, changeMotor);
  if (has(/awd|all.wheel|4wd/)) c.drive = "AWD";
  if (has(/rwd|rear.wheel/)) c.drive = "RWD";
  if (has(/fwd|front.wheel/)) c.drive = "FWD";
  for (let [k, term] of Object.entries({
    split: "splitter",
    wing: "wing|spoiler",
    diff: "diffuser",
    flat: "flat floor|underbody",
    skirt: "skirt",
    carbon: "carbon",
    turbo: "turbo",
    intake: "intake",
    ecu: "ecu|remap",
    exhaust: "exhaust",
    vents: "vent",
    brake: "brake",
    spring: "suspension|coilover",
    clutch: "clutch",
    nitro: "nitro|nos",
    lsd: "lsd",
    cool: "intercooler",
    canards: "canards?",
    radiator: "radiator",
    pump: "fuel pump",
    headers: "headers",
    oil: "oil cooler",
    brace: "strut brace",
    injectors: "injectors",
  })) {
    if (new RegExp(term).test(s))
      c[k] = !new RegExp(
        "(?:no |without |remove |delete |take off )(?:[a-z-]+ ){0,3}(?:" +
          term +
          ")",
      ).test(s);
  }
  if (has(/twin.?turbo|bi.?turbo/)) {
    c.twin = c.turbo;
    c.turbo = false;
  } else if (has(/turbo/)) c.twin = false;
  if (c.turbo || c.twin) {
    if (!has(/without (an )?intercooler/)) c.cool = true;
    if (c.twin) c.clutch = true;
  }
  if (c.wing && !has(/(?:no|without|remove|delete) (?:front )?splitter/))
    c.split = true;
  if (
    has(
      /(?:remove|delete|no|without) (?:the |a )?(?:rear |big )?(?:wing|spoiler)/,
    )
  )
    c.wing = false;
  if (has(/(?:remove|delete|no|without) (?:the |a )?turbo/)) {
    c.turbo = false;
    c.twin = false;
  }
  if (has(/convertible|open.top|cabrio/)) c.openTop = true;
  if (has(/hardtop|fixed roof/)) c.openTop = false;
  let numeric = (rx, k, min, max, scale = 1) => {
    let val = s.match(rx);
    if (val) c[k] = clamp(+val[1] * scale, min, max);
  };
  numeric(/(?:wing|spoiler)(?: angle)?(?: of| at| to)? (\d+)/, "angle", 0, 22);
  numeric(
    /(?:lower|drop)(?:ed)?(?: it| the car)?(?: by)? (\d+)\s*mm/,
    "height",
    -50,
    0,
    -1,
  );
  numeric(
    /(?:lift|raise)(?:d|ed)?(?: it| the car)?(?: by)? (\d+)\s*mm/,
    "height",
    0,
    80,
  );
  numeric(/(\d+)\s*psi/, "pressure", 18, 45);
  numeric(/(\d+)\s*kg/, "kg", 850, 3500);
  if (has(/big|huge|massive|large|high downforce/) && c.wing) c.angle = 16;
  if (edit && c.motor != prev.motor) delete c.battery;
  if (["Electric", "Hybrid"].includes(c.motor)) {
    numeric(
      /(\d+)\s*kwh/,
      "battery",
      c.motor == "Hybrid" ? 5 : 25,
      c.motor == "Hybrid" ? 55 : 150,
    );
    numeric(/(\d+)%?\s*regen/, "regen", 0, 100);
  }
  if (c.motor == "Electric")
    for (let k of [
      "supercharger",
      "headers",
      "pump",
      "injectors",
      "twin",
      "turbo",
      "nitro",
      "exhaust",
      "cool",
      "clutch",
      "intake",
    ])
      c[k] = false;
  let money =
    s.match(
      /(?:under|budget|limit|below|within|up to|less than|\$|₹|inr|rs\.?|usd)\s*(?:of |is |a |: *)?(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|k)?/i,
    ) || s.match(/(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|k\b|dollars?|rupees?)/);
  let budget = money
    ? Number(money[1].replaceAll(",", "")) *
      (money[2] == "k" ? 1000 : /lac|lakh/.test(money[2]) ? 100000 : 1) *
      (/₹|rupee|inr|\brs\.?\s*\d|lakh|lac/.test(s) ? 1 / 85 : 1)
    : Infinity;
  if (calc(c).cost > budget) {
    if (!has(/wheel|rim/)) c.wheel = 0;
    for (let k of [
      "carbon",
      "brake",
      "nitro",
      "twin",
      "wing",
      "skirt",
      "exhaust",
      "turbo",
      "lsd",
      "spring",
      "clutch",
      "vents",
      "intake",
      "ecu",
      "flat",
      "cool",
      "diff",
      "split",
    ])
      if (calc(c).cost > budget) c[k] = false;
    if (calc(c).cost > budget) c.wheel = 0;
    if (calc(c).cost > budget) c.tyre = "Street";
    for (let k of Object.keys(parts)) if (calc(c).cost > budget) c[k] = false;
    if (calc(c).cost > budget) delete c.battery;
  }
  let target = s.match(/(\d{2,4})\s*(?:bhp|hp|ps|horse ?power)/)?.[1];
  if (target)
    c.hp = clamp(
      Math.round(((Number(target) * c.hp) / calc(c).hp) * 100) / 100,
      45,
      2400,
    );
  else if (!edit && !named) c.hp += seed % 65;
  if (
    (goal == "Track" || goal == "Speed") &&
    !/turbo|supercharg|wing|spoiler/.test(s)
  ) {
    let best = Infinity,
      pick = c;
    for (let angle of c.wing &&
    !has(/big|huge|massive|large|angle|degree|wing at/)
      ? [5, 8, 11, 14, 17, 20]
      : [c.angle])
      for (let tune of [false, true])
        for (let pkg of target ||
        c.motor == "Electric" ||
        has(/no turbo|without turbo|remove turbo|naturally aspirated/)
          ? [{}]
          : [
              {},
              { intake: true },
              { turbo: true, twin: false, cool: true },
              { twin: true, turbo: false, cool: true, clutch: true },
            ]) {
          let a = { ...c, ...pkg, angle, ecu: c.ecu || (tune && !target) };
          if (calc(a).cost > budget) continue;
          let t = lap(a, goal == "Track" ? "Forge Circuit" : "Highway").t;
          if (t < best) {
            best = t;
            pick = a;
          }
        }
    c = pick;
  }
  if (has(/naturally aspirated/)) {
    c.turbo = false;
    c.twin = false;
    c.cool = false;
  }
  if (target)
    c.hp = clamp(
      Math.round(((Number(target) * c.hp) / calc(c).hp) * 100) / 100,
      45,
      2400,
    );
  if (
    has(/supercharg/) &&
    c.motor != "Electric" &&
    calc(c).cost + 4600 <= budget
  ) {
    c.supercharger = true;
    c.twin = c.turbo = false;
  }
  if (c.twin || c.turbo) c.supercharger = false;
  if (target) c.hp = clamp((Number(target) * c.hp) / calc(c).hp, 45, 2400);
  if (c.wing) {
    numeric(
      /(?:angle(?: of| at)? |(?:wing|spoiler) (?:at |to )?)([0-9]+)/,
      "angle",
      0,
      22,
    );
    numeric(/([0-9]+)\s*(?:degrees?|°)/, "angle", 0, 22);
  }
  return { c, goal, budget };
}
