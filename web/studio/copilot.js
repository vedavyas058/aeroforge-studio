import { polish, correctText } from "./vision";
import { description, parseEngine } from "./powertrain";
import { clamp } from "./physics";
const parts = [
  ["wing", "rear wing", "(?:rear )?(?:wing|spoiler|ducktail)"],
  ["diff", "diffuser", "(?:rear )?diffuser"],
  ["split", "splitter", "(?:front )?(?:splitter|lip)"],
  ["skirt", "side skirts", "(?:side )?skirts?"],
  ["canards", "canards", "canards?"],
  ["vents", "hood vents", "(?:bonnet |hood )?(?:vents?|scoops?)"],
  [
    "exhaust",
    "exhaust",
    "(?:quad |dual |race |sports? )?(?:exhausts?|mufflers?|tailpipes?|pipes?)",
  ],
  ["turbo", "turbo", "(?:single )?turbo(?:chargers?)?"],
  ["twin", "twin turbo", "(?:twin|dual|bi)[ -]?turbos?"],
  ["supercharger", "supercharger", "supercharg(?:ed|er)"],
  ["brake", "brakes", "(?:carbon )?brakes?"],
  ["spring", "coilovers", "suspension|coilovers?"],
  ["carbon", "carbon body", "carbon (?:fiber |fibre )?body"],
  ["intake", "intake", "(?:air |cold air )?intake"],
  ["ecu", "ECU tune", "ecu(?: tune)?|remap"],
  ["cool", "intercooler", "intercooler"],
  ["nitro", "nitrous", "nos|nitro(?:us)?"],
];
export function intent(s, editing, photo) {
  if (
    /\b(?:make|build|design|create|generate) (?:me |us )?(?:an? )?(?:[\w-]+ ){0,5}(?:car|suv|concept|coupe|sedan|hypercar|supercar|pickup|hatchback|truck)\b/i.test(
      s,
    ) &&
    !/\b(?:this|current|my|same|the)\b/i.test(
      s.split(
        /\b(?:car|suv|concept|coupe|sedan|hypercar|supercar|pickup|hatchback|truck)\b/i,
      )[0],
    ) &&
    !/^(?:make it|make this|make my)/.test(s)
  )
    return false;
  if (
    /^(?:please )?(?:create|design|generate|build)\b[^.]*\b(?:car|coupe|suv|sedan|pickup|supercar|hypercar|hatchback|truck|roadster|concept|fastback|vehicle|wagon|van)\b/.test(
      s,
    ) &&
    !/(?:my|this|current|same) (?:car|vehicle)/.test(s)
  )
    return false;
  if (
    /\b(?:from scratch|start over|(?:create|generate|build|design|make|want) (?:me )?(?:an? )?(?:brand )?new (?:\w+ ){0,4}(?:design|car|concept|coupe|suv|supercar)|create (?:an? )?(?:\w+ ){0,3}(?:car|coupe|suv|supercar))\b/.test(
      s,
    )
  )
    return false;
  if (
    !editing &&
    !photo &&
    !/(?:this|my|current|same) (?:car|build|vehicle)/.test(s)
  )
    return false;
  if (
    /(?:this|my|current|same) (?:car|build|vehicle)|^please (?:add|swap|fit)|^(?:change|edit|modify|swap|fit|add|put|turn it|make it|redesign|install|replace|lower|raise|paint|give it|remove)\b/.test(
      s,
    )
  )
    return true;
  return editing || !!(photo && photo.label !== "Car body");
}
export function interpret(s) {
  return s
    .toLowerCase()
    .replace(
      /\b(?:four|4) (?:exhausts?|tips|pipes|tailpipes)\b/g,
      "quad exhaust",
    )
    .replace(
      /\b(?:two|2|twin) (?:exhausts?|tips|pipes|tailpipes)\b/g,
      "dual exhaust",
    )
    .replace(/\b(?:bi|dual|double)[ -]?turbos?\b/g, "twin turbo")
    .replace(
      /\b(?:drop|lower) (?:it |the car )?by (\d+(?:\.\d+)?)\s*cm\b/g,
      (_, x) => "lower by " + x * 10 + " mm",
    )
    .replace(/\b(?:straight|in line)[ -]?([346])\b/g, "inline-$1")
    .replace(/\b(?:v[ -]?eight|eight cylinder)\b/g, "v8")
    .replace(/\b(?:v[ -]?six|six cylinder v)\b/g, "v6")
    .replace(/\b(\d{3,4})\s*cc\b/g, (_, x) => x / 1000 + " L")
    .replace(/\b(\d+)\s*(?:bhp|horsepower|horses)\b/g, "$1 hp")
    .replace(/\b(?:jet|piano) black\b/g, "black")
    .replace(/\bgrey\b/g, "gray")
    .replace(/\bgray\b/g, "grey")
    .replace(/\b(?:front lip)\b/g, "front splitter")
    .replace(/\blow stance\b/g, "lowered")
    .replace(
      /\b(?:make|give) (?:it|this car) (?:a |an )?new look\b/g,
      "redesign this car",
    )
    .replace(/\b(?:old school|oldschool|old style)\b/g, "old-school")
    .replace(
      /\b(?:don't|do not|dont) (?:fit|add|install|use|include|put)\b/g,
      "without",
    )
    .replace(/\b(?:get rid of|take off)\b/g, "remove")
    .replace(/\b(?:menacing|mean looking|fierce|angry|brutal)\b/g, "aggressive")
    .replace(/\b(?:vintage|heritage|retro|classical)\b/g, "classic")
    .replace(/\b(?:muffler|tailpipe)s?\b/g, "exhaust")
    .replace(/\b(?:glossy|gloss finish)\b/g, "gloss");
}
export function instructions(s) {
  let actions = {},
    cue = 1;
  const re = new RegExp(
    "\\b(remove|delete|without|no|omit|lose|keep|leave|preserve|add|install|put|fit|with|include|but|plus|want|and add|and fit|" +
      parts.map((p) => "(" + p[2] + ")").join("|") +
      ")\\b|[.;]",
    "gi",
  );
  for (let m of s.matchAll(re)) {
    let index = m.slice(2).findIndex((x) => x !== undefined);
    if (index === -1)
      cue = /remove|delete|without|^no$|omit|lose/.test(m[0])
        ? -1
        : /keep|leave|preserve/.test(m[0])
          ? 0
          : 1;
    else actions[parts[index][0]] = cue;
  }
  return actions;
}
export function refine(x, prev, s, editing) {
  let actions = instructions(s);
  for (let [k, v] of Object.entries(actions)) {
    if (v > 0) continue;
    x[k] = v === 0 ? !!prev[k] : false;
    if (k === "turbo" || k === "twin") {
      x.twin = v === 0 && prev.twin;
      x.turbo = v === 0 && prev.turbo;
    }
  }
  if (actions.wing < 0 && actions.split == null && editing)
    x.split = prev.split;
  if (actions.turbo < 0 || actions.twin < 0) {
    if (!actions.cool) x.cool = !!(editing && prev.cool);
  }
  if (actions.twin === 1 && x.motor !== "Electric" && x.twin) x.turbo = false;
  if (actions.exhaust === 1 && /quad|dual/.test(s) && x.motor !== "Electric")
    x.tailpipes = /quad/.test(s) ? 4 : 2;
  if (/\bmatte\b|\bsatin\b/.test(s)) x.matte = true;
  if (/\bgloss|metallic/.test(s)) x.matte = false;
  if (
    /\b(?:keep|preserve|same|unchanged|don't change|do not change) (?:its |the |my |body )?(?:paint|colou?r)\b/.test(
      s,
    )
  )
    x.paint = prev.paint;
  if (
    editing &&
    /\b(?:keep|preserve|same|don't change|do not change) (?:the |my |stock |current )?(?:engine|motor|powertrain)\b/.test(
      s,
    )
  ) {
    for (let k of ["motor", "litres", "hp", "kg", "pos", "battery"])
      x[k] = prev[k];
  }
  if (editing && /keep (?:the |my )?(?:wheels|rims)/.test(s))
    x.wheel = prev.wheel;
  let by = s.match(
    /(?:widen|wider|widebody)(?: it| the body| the car)?(?: by)? (\d+)\s*mm/,
  );
  if (by)
    x.w = clamp(
      (editing ? prev.w : x.w - 0.105) + Number(by[1]) / 1000,
      1.4,
      2.27,
    );
  let roof = s.match(/(?:lower|chop) (?:the )?roof(?: by)? (\d+)\s*mm/);
  if (roof) {
    x.h = clamp((editing ? prev.h : x.h) - roof[1] / 1000, 1.08, 2.2);
    x.height = prev.height;
  }
  if (
    /quad exhaust|dual exhaust/.test(s) &&
    actions.exhaust !== -1 &&
    x.motor !== "Electric"
  )
    x.exhaust = true;
  return x;
}
export function readIntent(text, current, editing, photo) {
  let s = interpret(correctText(text)),
    change = intent(s, editing, photo),
    notes = [];
  if (photo) notes.push("Image · " + photo.label);
  if (!change) {
    let kind = s.match(
      /\b(?:sedan|suv|coupe|hatchback|truck|sports car|supercar|van|wagon|pickup)\b/,
    )?.[0];
    if (kind) notes.push(kind.toUpperCase());
  }
  let patch = parseEngine(current, s);
  if (patch) notes.push(description({ ...current, ...patch }));
  const power = s.match(/\b(\d+)\s*hp\b/i);
  if (power) notes.push(power[1] + " hp target");
  for (let [r, tag] of [
    [/old-school|classic|vintage/, "Classic body"],
    [/aggressive/, "Aggressive stance"],
    [/long hood|long bonnet/, "Long hood"],
    [/wide.?body|widen/, "Wide body"],
    [/redesign|body shape/, "Reshape"],
    [/low roof|lower the roof/, "Lower roof"],
    [/matte|satin/, "Matte"],
    [/gloss|metallic/, "Gloss"],
    [/\btrack\b/, "Track setup"],
    [/top speed/, "Top speed"],
    [/low drag/, "Low drag"],
  ])
    if (r.test(s)) notes.push(tag);
  let color = s.match(
    /\b(?:red|blue|black|white|yellow|green|orange|purple|silver|grey|gold|bronze|pink|maroon|navy|teal)(?: (?:wheels|rims))?\b|#[a-f0-9]{6}/g,
  );
  if (color) notes.push(...color);
  let drop = s.match(
    /(?:lower|raise|lift)(?: it| the car)?(?: by)? (\d+)\s*mm/,
  );
  if (drop) notes.push(drop[0]);
  let rules = instructions(s);
  for (let [k, d] of Object.entries(rules)) {
    let word = parts.find((p) => p[0] === k)[1];
    if (k === "exhaust" && /quad|dual/.test(s))
      word = (/quad/.test(s) ? "Quad " : "Dual ") + word;
    notes.push((d === 0 ? "Keep " : d < 0 ? "− " : "+ ") + word);
  }
  if (
    (patch?.motor || current.motor) === "Electric" &&
    ["twin", "turbo", "exhaust"].some((k) => rules[k] === 1)
  )
    notes.push("Combustion engine required");
  return { change, notes: [...new Set(notes)] };
}
export function autoText(text, caret, final) {
  const head = text.slice(0, caret),
    tail = text.slice(caret);
  if (tail && /^\w/.test(tail)) return null;
  let n = final ? head.length : head.search(/[A-Za-z0-9#_-]+$/);
  if (n < 0) n = head.length;
  if (!n) return null;
  const raw = head.slice(0, n),
    next = polish(raw);
  if (raw === next || next.length + text.length - n > 900) return null;
  return { value: next + text.slice(n), caret: caret + next.length - n };
}
