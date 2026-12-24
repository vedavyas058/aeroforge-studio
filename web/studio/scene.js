import { traceWing, topSurface } from "./wingflow";
import { service } from "./bay";
let bay = null,
  flyAt = 0,
  flyStart,
  focusStart,
  lookTarget = new T.Vector3(),
  lastView;
import { sculpt } from "./genesis";
import { ready, asset, fit, environment } from "./fleet";
let requests = 0,
  lightMode = "Studio",
  rotating = false,
  hd = 1.5,
  sun,
  rimLight,
  hemi,
  studio;
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { clamp } from "./physics";
const pi = Math.PI,
  { sin, cos, sqrt, abs, pow, exp } = Math;
let scene,
  cam,
  renderer,
  group,
  body,
  hood,
  flow,
  env,
  canvas,
  shader,
  dirty = true,
  config,
  mode = "",
  view = "",
  speed,
  yaw,
  tilt = 0.18,
  az = -0.68,
  zoom = 1,
  targetX = 0,
  open = 0,
  labels = [],
  onScreen,
  flowLines = [],
  moving = false,
  reveal = null,
  revealPending = null;
const v = (...x) => new T.Vector3(...x);
function lighting() {
  let sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 512;
  let ctx = sheet.getContext("2d");
  let g = ctx.createLinearGradient(0, 0, 0, 512);
  [
    [0, "#666a73"],
    [0.23, "#e4eaff"],
    [0.32, "#363e4b"],
    [0.43, "#8993a1"],
    [0.49, "#111419"],
    [0.52, "#040507"],
    [0.56, "#454651"],
    [0.72, "#101115"],
    [1, "#505359"],
  ].forEach((x) => g.addColorStop(...x));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i of [0, 252, 510, 764]) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(i, 126, 212, 42);
    ctx.fillRect(i + 22, 202, 169, 7);
    ctx.fillRect(i + 208, 160, 4, 53);
  }
  env = new T.CanvasTexture(sheet);
  env.mapping = T.EquirectangularReflectionMapping;
  env.colorSpace = T.SRGBColorSpace;
  studio = environment();
  scene.environment = studio;
  sun = new T.DirectionalLight(0xfffaf7, 2);
  sun.position.set(-3, 7, 2);
  hemi = new T.HemisphereLight(0xe9f1ff, 0x776661, 0.43);
  scene.add(sun, hemi);
  let rim = new T.DirectionalLight(0xe1efff, 2.3);
  rim.position.set(2, 2, -4);
  rimLight = rim;
  scene.add(rim);
  setLight(lightMode);
  let s = document.createElement("canvas");
  s.width = s.height = 256;
  let a = s.getContext("2d"),
    b = a.createRadialGradient(128, 128, 20, 128, 128, 128);
  b.addColorStop(0, "#000");
  b.addColorStop(0.68, "#000e");
  b.addColorStop(1, "#0000");
  a.fillStyle = b;
  a.fillRect(0, 0, 256, 256);
  for (let [x, z, w, h] of [
    [0, 0, 6.45, 2.95],
    ...[-1.33, 1.33].flatMap((x) =>
      [-0.82, 0.82].map((z) => [x, z, 1.38, 0.7]),
    ),
  ]) {
    let shadow = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(s),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -pi / 2;
    shadow.position.set(x, -0.006, z);
    scene.add(shadow);
  }
}
function init(el) {
  canvas = el;
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(23, 1, 0.05, 90);
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, hd)));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  lighting();
  new ResizeObserver(() => {
    dirty = true;
  }).observe(el);
  requestAnimationFrame(draw);
}
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  let o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
const material = (color, metalness = 0.28, roughness = 0.29) =>
  new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    side: T.DoubleSide,
  });
function build(c) {
  if (group) {
    scene.remove(group);
    dispose(group);
  }
  group = new T.Group();
  scene.add(group);
  hood = null;
  const red = material(0xd80614),
    black = material(0x0b0c10, 0.24, 0.36),
    rubber = material(0x101115, 0.04, 0.73),
    glass = material(0x06101b, 0.59, 0.125),
    steel = material(0xa2adb7, 0.87, 0.23),
    rim = material(
      c.rimColor || [0x33353a, 0xc9ced6, 0xbf8545, 0x565e6b][c.wheel],
      0.79,
      0.22,
    ),
    rimPhoto = c.rimImage
      ? new T.MeshBasicMaterial({
          map: new T.TextureLoader().load(c.rimImage),
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        })
      : null,
    hi = c.h > 1.6,
    ax = 1.36,
    rad = hi ? 0.396 : 0.349;
  group.scale.set(c.l / 4.57, 1, c.w / 1.9);

  function box(m, x, y, z, l, h, w, r = 0.014, parent = body) {
    return mesh(
      r ? new RoundedBoxGeometry(l, h, w, 2, r) : new T.BoxGeometry(l, h, w),
      m,
      parent,
      x,
      y,
      z,
    );
  }
  function cyl(m, x, y, z, r, w, parent = body) {
    let o = mesh(new T.CylinderGeometry(r, r, w, 48), m, parent, x, y, z);
    o.rotation.x = pi / 2;
    return o;
  }
  if (!c.shapeOnly)
    for (let s of [-1, 1])
      for (let a of [-ax, ax]) {
        let wheel = new T.Group();
        wheel.name = "rollingWheel";
        wheel.position.set(a, rad, s * 0.797);
        wheel.rotation.x = s * (c.camber || 0) * 0.017;
        group.add(wheel);
        cyl(rubber, 0, 0, 0, rad - 0.014, 0.257, wheel);
        let R = rad * (hi ? 0.686 : 0.76);
        for (let z of [-1, 1])
          mesh(
            new T.TorusGeometry(rad - 0.053, 0.053, 14, 64),
            rubber,
            wheel,
            0,
            0,
            z * 0.085,
          );
        for (let j = 0; j < 4; j++)
          mesh(
            new T.TorusGeometry(rad - 0.006, 0.009, 6, 64),
            rubber,
            wheel,
            0,
            0,
            (j - 1.5) * 0.053,
          );
        cyl(black, 0, 0, s * 0.135, R, 0.012, wheel);
        cyl(steel, 0, 0, s * 0.145, R * 0.79, 0.012, wheel);
        for (let j = 0; j < 24; j++)
          cyl(
            black,
            R * 0.69 * cos((pi * j) / 12),
            R * 0.69 * sin((pi * j) / 12),
            s * 0.152,
            0.007,
            0.003,
            wheel,
          );
        box(red, 0.145, 0, s * 0.165, 0.069, 0.207, 0.038, 0.023, wheel);
        for (let r of [R, R * 0.91])
          mesh(
            new T.TorusGeometry(r, 0.011, 8, 64),
            rim,
            wheel,
            0,
            0,
            s * 0.176,
          );
        let n = [7, 5, 6, 6][c.wheel];
        for (let j = 0; j < n; j++) {
          let t = (2 * pi * j) / n;
          for (let k of c.wheel == 1 ? [0] : [-1, 1]) {
            let b = new T.Group();
            b.rotation.z = t;
            wheel.add(b);
            let spoke = box(
              rim,
              k * 0.024,
              R * 0.5,
              s * 0.177,
              c.wheel == 1 ? 0.068 : 0.019,
              R * 0.89,
              0.022,
              0.006,
              b,
            );
            spoke.rotation.z = -k * 0.206;
          }
        }
        if (rimPhoto) {
          rimPhoto.map.colorSpace = T.SRGBColorSpace;
          rimPhoto.userData.rimPhoto = true;
          let face = mesh(
            new T.CircleGeometry(R * 0.8, 64),
            rimPhoto,
            wheel,
            0,
            0,
            s * 0.188,
          );
          if (s < 0) face.rotation.y = pi;
        }
        cyl(rim, 0, 0, s * 0.183, 0.057, 0.033, wheel);
        cyl(black, 0, 0, s * 0.204, 0.034, 0.01, wheel);
        cyl(steel, 0, 0, s * 0.211, 0.014, 0.008, wheel);
      }
  sculpt(group, c, mode, rad);
}
function dispose(root) {
  let materials = new Set();
  root.traverse((o) => {
    if (!o.userData.sharedGeometry) o.geometry?.dispose();
    if (
      o.material?.userData?.bayTexture ||
      o.material?.userData?.rimPhoto
    )
      o.material.map?.dispose();
    if (o.material) materials.add(o.material);
  });
  materials.forEach((m) =>
    Array.isArray(m) ? m.forEach((x) => x.dispose()) : m.dispose(),
  );
}

function wind() {
  if (flow) {
    scene.remove(flow);
    dispose(flow);
  }
  flow = new T.Group();
  scene.add(flow);
  flowLines = [];
  if (!mode) return;
  let c = config,
    wake = mode == "Wake",
    L = c.l * 0.5,
    H = c.h + c.height / 1000;
  for (let i = 0; i < 26; i++) {
    let level = (i % 13) / 12,
      z = (i < 13 ? -0.81 : 0.67) + (i % 4) * 0.058,
      points = [],
      color = [],
      offset = i * 1.623;
    for (let j = 0; j <= 170; j++) {
      let x = -6 + (12 * j) / 170,
        a = x / L,
        t = Math.max(0, x - L),
        rear = 1 / (1 + exp((a - 1.18) * 4)),
        rise = 1 / (1 + exp(-(a + 1.18) * 10)),
        lift = rise * rear * (0.68 + 0.38 * exp(-((a - 0.04) ** 2) / 0.42)),
        wing = c.wing
          ? ((0.17 * c.angle) / 10) * exp(-((a - 0.94) ** 2) / 0.09)
          : 0;
      let y =
          0.022 + level * 1.74 + (H * lift + wing + 0.032) * (1 - 0.88 * level),
        side = z + Math.tan((yaw * pi) / 180) * x;
      if (i % 13 === 0) y = 0.062 + 0.013 * sin(x * 5);
      if (i >= 13 && i <= 18) {
        let under = i - 13;
        y = 0.04 + under * 0.128 + 0.13 * lift + 0.045 * sin(2 * x + i) * lift;
        side =
          c.w * 0.583 +
          0.043 * Math.cos(2 * x + i) * lift +
          Math.tan((yaw * pi) / 180) * x;
      }
      if (wake) {
        x = L - 0.25 + (4.85 * j) / 170;
        t = x - L;
        let spin = t * 6 + offset;
        y =
          0.74 +
          (level - 0.5) * 1.04 +
          sin(spin) * (0.21 + (c.diff ? 0 : 0.18)) * Math.min(1, t + 0.24);
        side = cos(spin) * 0.375 + 0.54 * z + Math.tan((yaw * pi) / 180) * t;
      }
      if (
        c.wing &&
        !wake &&
        i % 13 !== 0 &&
        (i < 13 || i > 18) &&
        Math.abs(side) < c.w * 0.51
      )
        y = Math.max(y, topSurface(group, x) + 0.035 + level * 0.098);
      points.push(v(x, y, side));
      color.push(
        ...new T.Color()
          .setHSL(
            wake
              ? 0.52 + 0.1 * sin(offset + j / 12)
              : 0.644 - 0.105 * lift - 0.013 * level,
            0.98,
            0.377 + level * 0.049,
          )
          .toArray(),
      );
    }
    let geo = new T.BufferGeometry().setFromPoints(points);
    geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    let line = new T.Line(
      geo,
      new T.LineBasicMaterial({
        transparent: true,
        opacity: i < 13 ? 0.77 : 0.99,
        vertexColors: true,
        toneMapped: false,
      }),
    );
    flow.add(line);
    let streak = new T.Line(
      geo.clone(),
      new T.LineBasicMaterial({
        color: mode === "Pressure" ? 0xffffff : 0x8fefff,
        transparent: true,
        opacity: 0.98,
        toneMapped: false,
      }),
    );
    flow.add(streak);
    flowLines.push(streak);
  }
  if (c.wing && speed > 0)
    traceWing(group, c, flow, flowLines, yaw, mode, speed);
}
function draw(t) {
  requestAnimationFrame(draw);
  if (
    renderer.xr.isPresenting ||
    !onScreen ||
    !canvas.clientWidth ||
    !group ||
    (!dirty && !flowLines.length && !moving && !rotating)
  )
    return;
  dirty = false;
  if (reveal) advanceReveal(t);
  else if (rotating) az += 0.0036;
  let w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (
    Math.abs(canvas.width - w * renderer.getPixelRatio()) > 1 ||
    Math.abs(canvas.height - h * renderer.getPixelRatio()) > 1
  )
    renderer.setSize(w, h, false);
  let engine = view == "Engine",
    c = config;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  let dist =
    ((engine
      ? Math.max(4.12, 4.9 / cam.aspect)
      : Math.max(((c.l + 0.31) * 2.38) / cam.aspect, (c.h + 1.16) * 2.04)) *
      (engine ? 1.27 : mode ? 1.41 : 1.365)) /
    zoom;
  let x = engine
      ? (bay?.center[0] ?? -c.l * 0.324)
      : mode === "Wake"
        ? 1
        : mode
          ? 0
          : sin(az) * 0.262,
    y = engine ? (bay?.center[1] ?? 0.68) : c.h * (mode ? 0.51 : 0.45);
  if (engine) dist = Math.max(4.47, 4.6 / cam.aspect) / zoom;
  let eye = v(
    x + sin(az) * dist * cos(tilt),
    y + sin(tilt) * dist,
    cos(az) * dist * cos(tilt),
  );
  let goal = v(x, y, 0),
    f = engine
      ? Math.min(1, Math.max(0, (performance.now() - flyAt) / 1250))
      : 1;
  if (engine && flyStart && f < 1) {
    let g = f * f * (3 - 2 * f);
    eye.lerpVectors(flyStart, eye, g);
    eye.y += Math.sin(g * pi) * 0.65;
    goal.lerpVectors(focusStart, goal, g);
  }
  cam.position.copy(eye);
  lookTarget.copy(goal);
  cam.lookAt(goal);
  open = engine ? clamp((f - 0.18) / 0.82, 0, 1) : 0;
  bay?.update(open * open * (3 - 2 * open));
  moving = engine && f < 1;
  const ep = document.getElementById("epins");
  if (ep)
    ep.style.opacity = engine ? String(clamp((f - 0.63) / 0.36, 0, 1)) : "1";
  flowLines.forEach((o, i) =>
    o.geometry.setDrawRange(
      Math.floor((t * speed * 0.00023 + i * 41.78) % 170),
      7,
    ),
  );
  renderer.render(scene, cam);
  for (const pin of document.querySelectorAll("[data-anchor]")) {
    let [xx, yy, zz] = pin.dataset.anchor.split(",").map(Number);
    let p = v(xx * c.l, yy * c.h, zz * c.w * (cos(az) < 0 ? -1 : 1)).project(
      cam,
    );
    pin.style.left = 50 + 50 * p.x + "%";
    pin.style.top = 50 - 50 * p.y + "%";
    pin.hidden = Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.93;
  }
  if (engine)
    labels.forEach((point, i) => {
      let p = point.clone().project(cam),
        el = document.getElementById("pin" + i);
      if (el) {
        el.style.left = 50 + p.x * 50 + "%";
        el.style.top = 50 - p.y * 50 + "%";
        let left = [10, 6, 7, 4, 1, 2],
          right = [11, 5, 0, 9, 3, 8],
          row = left.includes(i) ? left.indexOf(i) : right.indexOf(i),
          toLeft = left.includes(i);
        let dx = (toLeft ? 0.16 : 0.84) * w - (0.5 + p.x * 0.5) * w,
          dy = (0.297 + 0.1 * row) * h - (0.5 - p.y * 0.5) * h;
        el.style.setProperty("--dx", dx + "px");
        el.style.setProperty("--dy", dy + "px");
        el.style.setProperty("--wire", Math.hypot(dx, dy) + "px");
        el.style.setProperty("--r", Math.atan2(dy, dx) + "rad");
        el.classList.toggle("west", toLeft);
      }
    });
}
function finishReveal(cancelled) {
  const r = reveal;
  if (!r) return;
  reveal = null;
  if (r.finalGroup) {
    scene.remove(r.finalGroup);
    if (group === r.finalGroup) group = r.currentGroup;
    dispose(r.finalGroup);
  }
  if (r.currentGroup && !r.currentGroup.parent) scene.add(r.currentGroup);
  group = r.currentGroup;
  config = r.currentConfig;
  view = r.currentView;
  mode = r.currentMode;
  speed = r.currentSpeed;
  yaw = r.currentYaw;
  az = r.currentAz;
  tilt = r.currentTilt;
  zoom = r.currentZoom;
  rotating = r.currentRotating;
  moving = r.currentMoving;
  group?.scale.copy(r.currentScale);
  group?.position.copy(r.currentPosition);
  if (sun && r.sun) {
    sun.position.copy(r.sun.position);
    sun.intensity = r.sun.intensity;
    rimLight.position.copy(r.rim.position);
    rimLight.intensity = r.rim.intensity;
    scene.environmentIntensity = r.environmentIntensity;
  }
  dirty = true;
  r.resolve(!cancelled);
}
function advanceReveal(now) {
  const r = reveal;
  if (!r) return;
  const elapsed = Math.max(0, (now - r.started) / 1000);
  if (elapsed >= r.finalAt && !r.showingFinale) {
    scene.remove(r.currentGroup);
    group = r.finalGroup;
    config = r.finalCar;
    scene.add(group);
    r.showingFinale = true;
    r.finalScale = group.scale.clone();
    r.finalPosition = group.position.clone();
    r.onStage("finale");
  }
  if (!r.showingFinale) {
    const p = clamp(elapsed / r.finalAt, 0, 1);
    const eased = p * p * (3 - 2 * p);
    const revealIn = clamp(elapsed / (r.reduced ? 0.65 : 1.35), 0, 1);
    const settle = 1 - Math.pow(1 - revealIn, 3);
    az = r.currentAz + r.orbit * eased;
    tilt = r.currentTilt + Math.sin(eased * pi) * 0.055;
    zoom = r.currentZoom * (1 + Math.sin(eased * pi) * 0.055);
    group.scale.copy(r.currentScale).multiplyScalar(0.91 + 0.09 * settle);
    group.position.copy(r.currentPosition);
    group.position.y -= (1 - settle) * 0.18;
  } else {
    const p = clamp((elapsed - r.finalAt) / (r.duration - r.finalAt), 0, 1);
    const eased = p * p * (3 - 2 * p);
    az = r.currentAz + r.orbit + 0.22 * eased;
    tilt = r.currentTilt + 0.035 * Math.sin(eased * pi);
    zoom = r.currentZoom * (1.035 - 0.035 * eased);
    const settle = 1 - Math.pow(1 - clamp(p / 0.38, 0, 1), 3);
    group.scale.copy(r.finalScale).multiplyScalar(0.94 + 0.06 * settle);
    group.position.copy(r.finalPosition);
    group.position.y -= (1 - settle) * 0.12;
  }
  const sweep = clamp(elapsed / (r.reduced ? 0.7 : 3.6), 0, 1);
  const easedSweep = sweep * sweep * (3 - 2 * sweep);
  sun.position.set(-4.2 + 8.4 * easedSweep, 6.5, 2.4);
  rimLight.position.set(2.6 - 5.2 * easedSweep, 2.5, -4.4);
  sun.intensity = r.sun.intensity * (0.42 + 0.72 * easedSweep);
  rimLight.intensity = r.rim.intensity * (0.35 + 0.78 * easedSweep);
  dirty = true;
  if (elapsed >= r.duration) finishReveal(false);
  else if (elapsed >= r.nextStageAt) {
    const next = r.stages[r.stageIndex + 1];
    if (next) {
      r.stageIndex++;
      r.nextStageAt = next[0];
      r.onStage(next[1]);
    }
  }
}

export function showroomReveal(finalCar, onStage = () => {}) {
  stopReveal();
  if (!group || !config) return Promise.reject(Error("Load a 3D car first."));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 3 : 8.5;
  const finalAt = reduced ? 2 : 6.35;
  const stages = reduced
    ? [[0.3, "paint"], [0.6, "wheels"], [0.9, "aero"], [1.2, "tuning"], [1.55, "track"]]
    : [[1.25, "paint"], [2.35, "wheels"], [3.45, "aero"], [4.55, "tuning"], [5.55, "track"]];
  const sourceId = asset(finalCar);
  if (!sourceId) return Promise.reject(Error("The Porsche 911 3D model is unavailable."));
  let pending;
  const promise = new Promise((resolve, reject) => {
    pending = {
      resolve,
      reject,
      currentConfig: config,
      currentView: view,
      currentMode: mode,
    };
    revealPending = pending;
    ready(sourceId)
      .then((source) => {
        if (revealPending !== pending) return;
        const finalGroup = fit(source, finalCar, "");
        revealPending = null;
        const stageList = [[0, "arrival"], ...stages];
        const lights = {
          position: sun.position.clone(),
          intensity: sun.intensity,
        };
        reveal = {
          currentGroup: group,
          currentConfig: config,
          currentView: view,
          currentMode: mode,
          currentSpeed: speed,
          currentYaw: yaw,
          currentAz: az,
          currentTilt: tilt,
          currentZoom: zoom,
          currentRotating: rotating,
          currentMoving: moving,
          currentScale: group.scale.clone(),
          currentPosition: group.position.clone(),
          finalCar,
          finalGroup,
          started: performance.now(),
          duration,
          finalAt,
          orbit: reduced ? 0.32 : 1.05,
          reduced,
          sun: lights,
          rim: { position: rimLight.position.clone(), intensity: rimLight.intensity },
          environmentIntensity: scene.environmentIntensity,
          stages: stageList,
          stageIndex: 0,
          nextStageAt: stageList[1]?.[0] ?? finalAt,
          onStage,
          resolve,
          showingFinale: false,
        };
        rotating = false;
        moving = true;
        onStage("arrival");
        dirty = true;
      })
      .catch((error) => {
        if (revealPending !== pending) return;
        revealPending = null;
        reject(error);
      });
  });
  return promise;
}

export function stopReveal() {
  if (revealPending) {
    const pending = revealPending;
    revealPending = null;
    pending.resolve(false);
  }
  if (reveal) finishReveal(true);
}

export function show(el, c, next, overlay, velocity, angle, reset = false) {
  if (
    revealPending &&
    (c !== revealPending.currentConfig ||
      next !== revealPending.currentView ||
      overlay !== revealPending.currentMode ||
      reset)
  )
    stopReveal();
  if (
    reveal &&
    (c !== reveal.currentConfig || next !== reveal.currentView || overlay !== reveal.currentMode || reset)
  )
    stopReveal();
  if (!renderer) init(el);
  let entered = next == "Engine" && view !== next;
  let leaving = view === "Engine" && next !== view;
  if (entered) {
    rotating = false;
    lastView = [az, tilt, zoom];
    flyStart = cam.position.clone();
    focusStart = lookTarget.clone();
  }
  let change = next !== view || reset || mode !== overlay;
  bay = null;

  mode = overlay;
  view = next;
  speed = velocity;
  yaw = angle;
  onScreen = true;
  config = c;
  if (change) {
    az = view == "Engine" ? -pi / 2 : mode ? 0 : -0.77;
    tilt = view == "Engine" ? 0.924 : mode ? 0.042 : 0.132;
    zoom = asset(c) && !overlay && view != "Engine" ? 1.193 : 1;
    if (leaving && lastView && !mode) [az, tilt, zoom] = lastView;
  }
  function setup() {
    wind();
    dirty = true;
    if (view === "Engine") {
      bay = service(group, c, renderer, scene);
      labels = bay.points;
      if (entered) flyAt = performance.now();
    }
  }
  const ticket = ++requests,
    id = asset(c),
    loading = document.getElementById("loading");
  loading.hidden = true;
  if (id) {
    loading.textContent = "Loading " + c.brand + " " + c.name + "…";
    loading.hidden = false;
    ready(id)
      .then((src) => {
        if (ticket !== requests) return;
        const nextModel = fit(src, c, mode);
        if (group) {
          scene.remove(group);
          dispose(group);
        }
        group = nextModel;
        const wheelNotice = document.getElementById("wheelNotice");
        if (wheelNotice && c.wheel && group.userData.fittedAxles < 2)
          wheelNotice.textContent =
            "Some wheel centers could not be located. Only detected wheels can take covers.";
        scene.add(group);
        hood = null;
        setup();
        dirty = true;
        loading.hidden = true;
        window.dispatchEvent(new CustomEvent("sceneready", { detail: { asset: id } }));
      })
      .catch((e) => {
        if (ticket !== requests) return;
        console.warn(e);
        loading.hidden = true;
        window.dispatchEvent(
          new CustomEvent("mesherror", { detail: e.message }),
        );
      });
  } else {
    build(c);
    setup();
    dirty = true;
    window.dispatchEvent(new CustomEvent("sceneready", { detail: { asset: id } }));
  }
}
export function hide() {
  requests++;
  document.getElementById("loading").hidden = true;
  onScreen = false;
}
export function drag(x, y, scale = 1) {
  stopReveal();
  rotating = false;
  flyAt = -2000;
  az -= x * 0.009;
  tilt = clamp(tilt + y * 0.009, 0.025, 1.557);
  zoom = clamp(zoom * scale, 0.55, 3);
  dirty = true;
}
export function air(s, a) {
  speed = s;
  yaw = a;
  wind();
  dirty = true;
}
export async function model(attribution) {
  if (attribution) group.userData.attribution = attribution;
  return await new GLTFExporter().parseAsync(group, {
    binary: true,
    onlyVisible: true,
  });
}

export function setLight(next) {
  stopReveal();
  lightMode = next;
  if (!renderer) return;
  let [exposure, intensity, key, edge, tone, rimColor, ambient] = {
    Studio: [0.934, 0.764, 1.12, 2.24, 0xfff9f5, 0xc9dfff, 0.42],
    Day: [1.22, 1.1, 3.12, 1.1, 0xfff8e7, 0xccddff, 0.92],
    Night: [0.89, 0.36, 1.06, 5.3, 0x93b6ff, 0xff2b4a, 0.11],
    Rain: [0.91, 0.66, 1.15, 4.5, 0x91c7ff, 0x8dccff, 0.22],
    Sunset: [1.02, 0.68, 2.44, 4.3, 0xffdfc3, 0xff7826, 0.32],
  }[next];
  renderer.toneMappingExposure = exposure;
  scene.environmentIntensity = intensity;
  sun.color.setHex(tone);
  sun.intensity = key;
  rimLight.intensity = edge;
  rimLight.color.setHex(rimColor);
  hemi.intensity = ambient;
  dirty = true;
}
export function turn() {
  stopReveal();
  rotating = !rotating;
  return rotating;
}
export function quality(scale) {
  hd = scale;
  renderer?.setPixelRatio(scale);
  dirty = true;
}
export function camera(kind) {
  stopReveal();
  rotating = false;
  [az, tilt, zoom] = {
    Side: [0, 0.035, 1],
    Front: [-pi / 2, 0.075, 1.32],
    Rear: [pi / 2, 0.09, 1.32],
    Top: [0, 1.566, 0.98],
    Hero: [-0.72, 0.15, 1],
    Driver: [-1.54, 0.03, 4],
  }[kind];
  dirty = true;
}
export function getGroup() {
  return group;
}
export function materialNames() {
  let names = new Set();
  group?.traverse((o) => {
    if (o.material?.name) names.add(o.material.name);
  });
  return [...names].sort();
}

// Orthographic masks taken from the actual tessellated scene. Ignore studio, floor, lighting and labels.
export function projection(W, H, span, front = false, yaw = 0, offset = 0) {
  const rt = new T.WebGLRenderTarget(W, H),
    height = (span * H) / W,
    eye = new T.OrthographicCamera(
      -span / 2,
      span / 2,
      height / 2,
      -height / 2,
      0.1,
      80,
    );
  let r = (front ? -Math.PI / 2 : 0) + (yaw * Math.PI) / 180;
  let cx = offset * Math.cos(r),
    cz = -offset * Math.sin(r);
  eye.position.set(cx + 20 * Math.sin(r), height / 2, cz + 20 * Math.cos(r));
  eye.lookAt(cx, height / 2, cz);
  let prev = renderer.getRenderTarget(),
    prior = scene.overrideMaterial,
    old = scene.children.map((x) => x.visible),
    white = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
    pixels = new Uint8Array(W * H * 4);
  scene.children.forEach((x) => (x.visible = x === group));
  scene.overrideMaterial = white;
  try {
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, pixels);
  } finally {
    renderer.setRenderTarget(prev);
    scene.overrideMaterial = prior;
    scene.children.forEach((x, i) => (x.visible = old[i]));
    rt.dispose();
    white.dispose();
    dirty = true;
  }
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = +(pixels[4 * i + 3] > 0);
  return mask;
}

export async function xr(kind) {
  if (!group || !navigator.xr)
    throw Error("Load a 3D view on a compatible device.");
  let ar = kind === "immersive-ar",
    session = await navigator.xr.requestSession(kind),
    world = new T.Scene(),
    eye = new T.PerspectiveCamera(60, 1, 0.01, 50),
    model = group.clone();
  world.environment = studio;
  world.add(model, new T.HemisphereLight(0xffffff, 0x707070, 0.75));
  if (!ar) world.background = new T.Color(0x171921);
  model.scale.multiplyScalar(ar ? 0.1 : 1);
  model.position.set(0, ar ? -0.18 : -0.74, ar ? -0.75 : -4.8);
  model.rotation.y = 0.48;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  try {
    await renderer.xr.setSession(session);
  } catch (e) {
    renderer.xr.enabled = false;
    session.end();
    throw e;
  }
  session.addEventListener("select", () => session.end());
  session.addEventListener(
    "end",
    () => {
      renderer.setAnimationLoop(null);
      renderer.xr.enabled = false;
      dirty = true;
    },
    { once: true },
  );
  renderer.setAnimationLoop(() => renderer.render(world, eye));
}

// Render design alternatives under the same camera and lights without changing the active build.
export function renderAlternative(car, source) {
  const last = { group, body, hood, labels, view, mode },
    size = renderer.getSize(new T.Vector2()),
    pixelRatio = renderer.getPixelRatio(),
    oldFlow = flow?.visible;
  const eye = new T.PerspectiveCamera(20, 2.14, 0.05, 90);
  let dist = Math.max(car.l * 1.465, car.h * 3.66),
    x = -0.145,
    y = car.h * 0.46;
  eye.position.set(x - dist * 0.525, y + dist * 0.148, dist * 0.85);
  eye.lookAt(x, y, 0);
  try {
    if (flow) flow.visible = false;
    if (group) group.visible = false;
    group = null;
    labels = [];
    view = "Car";
    mode = "";
    if (source) {
      group = fit(source, car, "");
      scene.add(group);
    } else build(car);
    renderer.setPixelRatio(1);
    renderer.setSize(642, 300, false);
    renderer.render(scene, eye);
    let dest = document.createElement("canvas");
    dest.width = 642;
    dest.height = 300;
    let ctx = dest.getContext("2d"),
      g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, "#121318");
    g.addColorStop(0.58, "#494b53");
    g.addColorStop(1, "#191a21");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 642, 300);
    ctx.drawImage(canvas, 0, 0);
    return dest.toDataURL("image/jpeg", 0.9);
  } finally {
    if (group) {
      scene.remove(group);
      dispose(group);
    }
    ({ group, body, hood, labels, view, mode } = last);
    if (group) group.visible = true;
    if (flow) flow.visible = oldFlow;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(size.x, size.y, false);
    dirty = true;
  }
}

export function studioMap() {
  return studio;
}

export function pickFinish(clientX, clientY, mesh = false) {
  if (!group || !canvas) return null;
  let rect = canvas.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (2 * (clientX - rect.left)) / rect.width - 1,
      1 - (2 * (clientY - rect.top)) / rect.height,
    ),
    cam,
  );
  for (let hit of ray.intersectObject(group, true)) {
    let o = hit.object,
      m = Array.isArray(o.material)
        ? o.material[hit.face.materialIndex]
        : o.material;
    if (mesh) {
      if (o.visible && m?.visible && o.userData.studioID)
        return o.userData.studioID;
      continue;
    }
    if (o.visible && m?.visible && Number.isInteger(m.userData.paintIndex))
      return m.userData.paintIndex;
  }
  return null;
}
