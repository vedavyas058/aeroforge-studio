// Coordinates are metres in plan view. Positive curvature turns right.
// Round corners with tangent circular arcs, then scale to the venue's distance.
const layouts = {
  "Forge Circuit": [
    [151, 210],
    [14, 210],
    [128, 22],
    [208, 126],
    [269, 18],
    [394, 88],
    [254, 136],
    [352, 210],
  ],
  "City streets": [
    [186, 214],
    [36, 214],
    [36, 38],
    [155, 38],
    [155, 110],
    [266, 110],
    [266, 38],
    [372, 38],
    [372, 214],
  ],
};
layouts["Wet circuit"] = layouts["Forge Circuit"];
function corners(points, length) {
  let parts = [],
    prev,
    heading;
  const dirs = points.map(([x, y], i) => {
    const [xx, yy] = points[(i + 1) % points.length];
    return Math.atan2(yy - y, xx - x);
  });
  for (let i = 0; i <= points.length; i++) {
    const j = i % points.length,
      [x, y] = points[j],
      a = dirs[(j + dirs.length - 1) % dirs.length],
      b = dirs[j];
    const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const cut = j
      ? Math.min(
          ...[-1, 1].map((m) => {
            const [u, v] = points[(j + points.length + m) % points.length];
            return Math.hypot(x - u, y - v) * 0.39;
          }),
        )
      : 0;
    const entry = [x - cut * Math.cos(a), y - cut * Math.sin(a)];
    if (prev)
      parts.push([Math.hypot(prev[0] - entry[0], prev[1] - entry[1]), 0]);
    else heading = b;
    if (cut) {
      const r = cut / Math.tan(delta / 2);
      parts.push([r * delta, r]);
    }
    prev = [x + cut * Math.cos(b), y + cut * Math.sin(b)];
  }
  const scale = length / parts.reduce((sum, [d]) => sum + d, 0);
  return { heading, parts: parts.map(([d, r]) => [d * scale, r * scale]) };
}
const cache = new Map();
export function routeFor(name, segments) {
  if (cache.has(name)) return cache.get(name);
  const closed = !!layouts[name],
    length = segments.reduce((a, [d]) => a + d, 0);
  let side = -1;
  let { heading, parts } = closed
    ? corners(layouts[name], length)
    : {
        heading:
          name === "Highway" ? -0.8 : name === "Mountain pass" ? -0.24 : 0,
        parts: segments.map(([d, r]) => [d, r ? r * (side *= -1) : 0]),
      };
  let x = 0,
    y = 0,
    d = 0,
    turn = 0,
    sections = [];
  function advance(s, u) {
    let a = s.angle + u * s.k;
    return {
      x:
        s.x + (s.k ? (Math.sin(a) - Math.sin(s.angle)) / s.k : u * Math.cos(a)),
      y:
        s.y + (s.k ? (Math.cos(s.angle) - Math.cos(a)) / s.k : u * Math.sin(a)),
      angle: a,
    };
  }
  for (const [len, radius] of parts) {
    const s = {
      x,
      y,
      d,
      len,
      angle: heading,
      k: radius ? 1 / radius : 0,
      turn: radius ? ++turn : 0,
    };
    sections.push(s);
    const end = advance(s, len);
    x = end.x;
    y = end.y;
    heading = end.angle;
    d += len;
  }
  function at(u) {
    if (closed) u = ((u % length) + length) % length;
    if (u > length)
      return {
        x: x + (u - length) * Math.cos(heading),
        y: y + (u - length) * Math.sin(heading),
        angle: heading,
      };
    let i = sections.length - 1;
    while (i && u < sections[i].d) i--;
    return advance(sections[i], u - sections[i].d);
  }
  let pts = Array.from({ length: 701 }, (_, i) => at((length * i) / 700));
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y),
    minX = Math.min(...xs),
    minY = Math.min(...ys),
    dx = Math.max(...xs) - minX,
    dy = Math.max(...ys) - minY;
  const scale = Math.min(366 / dx, 211 / dy);
  function map(u) {
    let p = at(u);
    return {
      x: 204 + (p.x - minX - dx / 2) * scale,
      y: 126 + (p.y - minY - dy / 2) * scale,
    };
  }
  let path = pts
    .map((_, i) => {
      let p = map((length * i) / 700);
      return (i ? "L" : "M") + p.x.toFixed(2) + " " + p.y.toFixed(2);
    })
    .join("");
  const route = { sections, at, map, path, length, closed, turns: turn };
  cache.set(name, route);
  return route;
}
export function sampleLap(l, t) {
  let lo = 0,
    hi = l.road.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (l.road[m].t <= t) lo = m;
    else hi = m - 1;
  }
  const r = l.road[lo],
    u = Math.max(0, Math.min(l.t, t) - r.t);
  return {
    ...r,
    index: lo,
    v: r.v + r.ax * u,
    d: r.d + (r.v + 0.5 * r.ax * u) * u,
  };
}
