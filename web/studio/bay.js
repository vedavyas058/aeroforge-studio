import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { engineSpec, description } from "./powertrain";
const V = (...a) => new T.Vector3(...a);
export function service(root, c, renderer, scene) {
  let spec = engineSpec(c),
    ev = spec.cyl === 0,
    L = c.l * 0.232,
    W = c.w * 0.565,
    X = -c.l * 0.324,
    hinge = X + L / 2,
    H = c.h,
    front = X - L / 2;
  const n = 48,
    heights = new Uint8Array(n * n * 4);
  // Sample the existing bonnet surface with a top-down orthographic height pass.
  let target = new T.WebGLRenderTarget(n, n),
    camera = new T.OrthographicCamera(-W / 2, W / 2, L / 2, -L / 2, 0.01, 10);
  camera.up.set(1, 0, 0);
  camera.position.set(X, 5, 0);
  camera.lookAt(X, 0, 0);
  let prior = scene.overrideMaterial,
    save = scene.children.map((o) => o.visible),
    t = renderer.getRenderTarget();
  let depth = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader:
      "varying float y;void main(){vec4 wp=modelMatrix*vec4(position,1.);y=wp.y;gl_Position=projectionMatrix*viewMatrix*wp;}",
    fragmentShader:
      "varying float y;void main(){gl_FragColor=vec4(y/2.5,0.,0.,1.);}",
  });
  scene.children.forEach((o) => (o.visible = o === root));
  scene.overrideMaterial = depth;
  try {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, n, n, heights);
  } finally {
    renderer.setRenderTarget(t);
    scene.overrideMaterial = prior;
    scene.children.forEach((o, i) => (o.visible = save[i]));
    target.dispose();
    depth.dispose();
  }
  let heightAt = (u, v) =>
    (heights[
      4 * (Math.round((1 - v) * (n - 1)) + Math.round(u * (n - 1)) * n)
    ] *
      2.5) /
    255;
  let back = heightAt(1, 0.5) || H * 0.6,
    mid = heightAt(0.5, 0.5) || H * 0.5,
    base = Math.max(0.31, mid - 0.213),
    low = Math.max(0.17, base - 0.14);
  // Restrict the opening to the nose, preserving the original cabin and fenders.
  let bounds = { value: new T.Vector4(front, hinge, low, W / 2) },
    cut = { value: 0 },
    seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (let m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (seen.has(m) || !m || m.isShaderMaterial) continue;
      seen.add(m);
      const before = m.onBeforeCompile,
        cacheKey = m.customProgramCacheKey?.bind(m);
      m.onBeforeCompile = (sh, r) => {
        before?.call(m, sh, r);
        sh.uniforms.aperture = bounds;
        sh.uniforms.hoodOpen = cut;
        sh.vertexShader =
          "varying vec3 afPoint;\n" +
          sh.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\n afPoint=(modelMatrix*vec4(transformed,1.)).xyz;",
          );
        sh.fragmentShader =
          "varying vec3 afPoint;uniform vec4 aperture;uniform float hoodOpen;\n" +
          sh.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            "#include <clipping_planes_fragment>\n if(hoodOpen>0.001 && afPoint.x>aperture.x && afPoint.x<aperture.y && abs(afPoint.z)<aperture.w && afPoint.y>aperture.z) discard;",
          );
      };
      m.customProgramCacheKey = () => (cacheKey?.() || "") + "|af-opening";
      m.needsUpdate = true;
    }
  });
  let unit = new T.Group();
  unit.scale.set(1 / root.scale.x, 1 / root.scale.y, 1 / root.scale.z);
  root.add(unit);
  let lid = new T.Group(),
    bay = new T.Group();
  unit.add(lid, bay);
  unit.visible = false;
  lid.position.set(hinge, back, 0);
  lid.userData.dir = -1;
  bay.position.set(X, base, 0);
  bay.scale.set(L, Math.min(1, W / 1.08), W);
  const metal = (color, metalness = 0.48, roughness = 0.32) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
  let rubber = metal(0x111216, 0.08, 0.7),
    black = metal(0x191b20, 0.38, 0.38),
    dark = metal(0x363b44, 0.72),
    alloy = metal(0xb0b8bc, 0.84, 0.25),
    chrome = metal(0xe5e5e5, 0.9, 0.15),
    red = metal(ev ? 0xfe7322 : 0xcb1725, 0.34),
    copper = metal(0xb46736, 0.76),
    gold = metal(0xf2be4d, 0.58),
    paint = metal(c.paint, 0.58, 0.22);
  function mesh(g, m, x, y, z, parent = bay) {
    let q = new T.Mesh(g, m);
    q.position.set(x, y, z);
    parent.add(q);
    return q;
  }
  function box(m, x, y, z, l, h, w, r = 0.008, parent = bay) {
    return mesh(
      r ? new RoundedBoxGeometry(l, h, w, 2, r) : new T.BoxGeometry(l, h, w),
      m,
      x,
      y,
      z,
      parent,
    );
  }
  function cyl(m, x, y, z, r, h, seg = 28) {
    return mesh(new T.CylinderGeometry(r, r, h, seg), m, x, y, z);
  }
  function hose(m, points, r = 0.012, parent = bay) {
    return mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => V(...p))),
        30,
        r,
        9,
        false,
      ),
      m,
      0,
      0,
      0,
      parent,
    );
  }
  let pos = [],
    index = [];
  for (let i = 0; i <= 24; i++)
    for (let j = 0; j <= 24; j++) {
      let u = i / 24,
        v = j / 24,
        k = i * 25 + j,
        y = heightAt(u, v);
      pos.push(
        (u - 1) * L,
        Math.max(0.25, Math.min(back + 0.035, y)) - back,
        (v - 0.5) * W,
      );
      if (i * j) index.push(k - 26, k - 1, k, k - 26, k, k - 25);
    }
  let geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geom.setIndex(index);
  geom.computeVertexNormals();
  mesh(geom, paint, 0, 0, 0, lid);
  mesh(geom, black, 0, -0.016, 0, lid);
  function lidPoint(u, v) {
    return [
      (u - 1) * L,
      Math.max(0.25, Math.min(back + 0.035, heightAt(u, v))) - back - 0.039,
      (v - 0.5) * W,
    ];
  }
  for (let sign of [-1, 1]) {
    hose(
      dark,
      Array.from({ length: 16 }, (_, j) =>
        lidPoint(0.03 + (0.94 * j) / 15, 0.5 + sign * 0.45),
      ),
      0.022,
      lid,
    );
    hose(
      dark,
      Array.from({ length: 16 }, (_, j) =>
        lidPoint(
          0.08 + (0.84 * j) / 15,
          0.5 + sign * (0.38 - 0.31 * Math.sin((j / 15) * Math.PI)),
        ),
      ),
      0.018,
      lid,
    );
  }
  for (let u of [0.05, 0.94])
    hose(
      dark,
      Array.from({ length: 13 }, (_, j) => lidPoint(u, 0.05 + j * 0.075)),
      0.026,
      lid,
    );
  box(rubber, 0, -0.097, 0, 1.018, 0.08, 1.025);
  for (let d of [-1, 1]) {
    box(black, 0, 0.015, d * 0.49, 1.02, 0.26, 0.052);
    box(black, d * 0.488, 0.008, 0, 0.055, 0.248, 1);
    box(dark, 0, 0.155, d * 0.485, 0.991, 0.029, 0.045);
    for (let j = 0; j < 8; j++)
      cyl(alloy, -0.439 + j * 0.122, 0.176, d * 0.483, 0.008, 0.011, 6);
  }
  box(dark, 0.047, 0.018, 0, 0.567, 0.21, 0.429, 0.043);
  if (!ev) {
    let rows = spec.kind.startsWith("Inline") || spec.kind == "Hybrid" ? 1 : 2,
      count = Math.min(8, spec.cyl / rows);
    for (let bank = 0; bank < rows; bank++) {
      let d = rows === 2 ? bank * 2 - 1 : 0;
      box(alloy, 0.051, 0.117, d * 0.15, 0.51, 0.104, 0.145, 0.036);
      box(red, 0.051, 0.19, d * 0.16, 0.494, 0.089, 0.142, 0.024);
      for (let j of [-1, 0, 1])
        box(
          black,
          0.051,
          0.238,
          d * 0.16 + 0.018 * j,
          0.395,
          0.008,
          0.008,
          0.002,
        );
      for (let j = 0; j < count; j++) {
        let x = -0.146 + j * (0.394 / Math.max(1, count - 1)),
          sgn = d || 1;
        for (let k of [-1, 1])
          cyl(chrome, x, 0.233, d * 0.16 + k * 0.05, 0.008, 0.012, 6);
        hose(
          alloy,
          [
            [x, 0.12, sgn * 0.207],
            [x, 0.088, sgn * 0.26],
            [x - 0.04, 0.03, sgn * 0.294],
            [x - 0.09, -0.013, sgn * 0.29],
          ],
          0.022,
        );
        hose(
          c.exhaust ? copper : dark,
          [
            [x, 0.1, sgn * 0.265],
            [x + 0.02, 0.079, sgn * 0.31],
            [0.206, -0.018, sgn * 0.307],
            [0.42, -0.02, sgn * 0.32],
          ],
          0.016,
        );
        hose(
          red,
          [
            [x, 0.15, d * 0.13],
            [x + 0.01, 0.161, sgn * 0.084],
            [0.26, 0.156, sgn * 0.077],
          ],
          0.004,
        );
      }
      box(
        c.injectors ? gold : alloy,
        0.049,
        0.217,
        d * 0.088,
        0.488,
        0.015,
        0.012,
      );
    }
    box(black, 0.055, 0.214, 0, 0.51, 0.071, 0.146, 0.027);
    for (let j = 0; j < 10; j++)
      box(dark, -0.15 + j * 0.045, 0.254, 0, 0.019, 0.024, 0.139, 0.005);
    box(alloy, 0.054, 0.27, 0, 0.252, 0.014, 0.075);
    for (let side of [-1, 1]) {
      hose(
        black,
        [
          [-0.17, 0.155, 0.035 * side],
          [-0.24, 0.155, 0.082 * side],
          [-0.252, 0.099, 0.226 * side],
          [-0.234, 0.09, 0.355 * side],
        ],
        0.043,
      );
      for (let j = 0; j < 6; j++)
        cyl(
          dark,
          -0.25,
          0.12,
          side * (0.132 + j * 0.017),
          0.047,
          0.012,
        ).rotation.x = Math.PI / 2;
    }
    let turbo = (d) => {
      let x = -0.205,
        z = d * 0.335;
      cyl(dark, x, 0.089, z, 0.105, 0.083);
      mesh(
        new T.TorusGeometry(0.075, 0.032, 14, 42),
        chrome,
        x,
        0.13,
        z,
      ).rotation.x = Math.PI / 2;
      cyl(rubber, x, 0.134, z, 0.05, 0.01);
      cyl(gold, x, 0.158, z, 0.014, 0.03, 6);
      for (let i = 0; i < 11; i++) {
        let a = (i / 11) * Math.PI * 2;
        box(
          alloy,
          x + 0.03 * Math.cos(a),
          0.146,
          z + 0.03 * Math.sin(a),
          0.038,
          0.013,
          0.006,
          0.002,
        ).rotation.y = -a + 0.41;
      }
      hose(
        alloy,
        [
          [x, 0.121, z + 0.069 * d],
          [x + 0.073, 0.119, z + 0.075 * d],
          [0.005, 0.087, z + 0.047 * d],
          [0.054, 0.067, z],
        ],
        0.033,
      );
    };
    if (c.turbo || c.twin || c.supercharger) turbo(-1);
    else {
      box(black, -0.193, 0.071, -0.358, 0.161, 0.097, 0.144);
      cyl(dark, -0.19, 0.117, -0.358, 0.047, 0.041);
    }
    if (c.twin) turbo(1);
    else {
      box(rubber, -0.19, 0.065, 0.351, 0.184, 0.165, 0.178, 0.019);
      for (let j = 0; j < 10; j++)
        box(
          c.intake ? red : dark,
          -0.26 + j * 0.015,
          0.151,
          0.351,
          0.008,
          0.012,
          0.144,
          0.001,
        );
    }
  } else {
    box(alloy, 0.018, 0.073, 0, 0.568, 0.173, 0.484, 0.029);
    box(dark, 0.038, 0.17, 0, 0.446, 0.122, 0.372, 0.036);
    for (let i = 0; i < 12; i++)
      box(alloy, -0.13 + 0.03 * i, 0.233, 0, 0.013, 0.025, 0.318);
    for (let d of [-1, 1])
      for (let i = 0; i < 3; i++)
        hose(
          red,
          [
            [-0.31, 0.07, d * 0.355],
            [0, 0.172 + i * 0.018, d * 0.323],
            [0.24, 0.107, d * (0.32 + i * 0.034)],
          ],
          0.012,
        );
  }
  box(black, 0.246, 0.088, -0.365, 0.249, 0.133, 0.178, 0.013);
  box(dark, 0.25, 0.162, -0.365, 0.226, 0.022, 0.174);
  for (let d of [-1, 1])
    cyl(d < 0 ? red : alloy, 0.241 + d * 0.081, 0.185, -0.369, 0.016, 0.03);
  box(c.ecu ? red : alloy, 0.288, 0.117, 0.362, 0.252, 0.083, 0.164);
  for (let j = 0; j < 11; j++)
    box(black, 0.192 + 0.019 * j, 0.163, 0.362, 0.008, 0.014, 0.135, 0);
  box(dark, -0.408, 0.036, 0, 0.093, 0.17, 0.888);
  for (let j = 0; j < 42; j++)
    box(
      c.cool ? chrome : alloy,
      -0.406,
      0.126,
      -0.402 + j * 0.0195,
      0.077,
      0.022,
      0.006,
      0,
    );
  for (let d of [-1, 1]) {
    let x = 0.036,
      z = d * 0.398;
    cyl(black, x, 0.101, z, 0.073, 0.091);
    cyl(alloy, x, 0.153, z, 0.061, 0.019);
    cyl(d > 0 ? gold : dark, x, 0.177, z, 0.03, 0.03, 10);
    for (let j = 0; j < 5; j++)
      cyl(
        black,
        x + 0.047 * Math.sin(j * 1.257),
        0.17,
        z + 0.047 * Math.cos(j * 1.257),
        0.006,
        0.016,
        6,
      );
    hose(
      rubber,
      [
        [-0.414, 0.092, d * 0.39],
        [-0.327, 0.13, d * 0.435],
        [0.084, 0.083, d * 0.453],
        [0.216, 0.029, d * 0.306],
      ],
      0.014,
    );
  }
  hose(
    c.brace ? red : dark,
    [
      [0.367, 0.167, -0.421],
      [0.379, 0.228, -0.24],
      [0.379, 0.228, 0.24],
      [0.367, 0.167, 0.421],
    ],
    c.brace ? 0.024 : 0.012,
  );
  // Engraved displacement plate, always oriented toward the front camera.
  let cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 128;
  let ctx = cv.getContext("2d");
  ctx.fillStyle = "#11141a";
  ctx.fillRect(0, 0, 512, 128);
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#f5f5fa";
  ctx.fillText(description(c), 256, 86, 490);
  let tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  let label = mesh(
    new T.PlaneGeometry(0.25, 0.062),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    0.057,
    0.286,
    0,
  );
  label.rotation.order = "YXZ";
  label.rotation.y = -Math.PI / 2;
  label.rotation.x = -Math.PI / 2;
  label.material.userData.bayTexture = true;
  let anchors = [
    [0, 0.311, 0],
    [-0.194, 0.176, -0.357],
    [-0.399, 0.189, 0],
    [-0.188, 0.181, 0.358],
    [0.028, 0.132, -0.275],
    [0.276, 0.183, 0.374],
    [0.27, 0.18, -0.37],
    [0.207, 0.258, -0.105],
    [-0.413, 0.147, 0.361],
    [0.028, 0.175, 0.405],
    [0.402, 0.095, -0.253],
    [0.392, 0.254, 0.039],
  ];
  root.updateMatrixWorld(true);
  let points = anchors
    .slice(0, ev ? 8 : 12)
    .map((a) => bay.localToWorld(V(...a)));
  return {
    lid,
    points,
    center: [X, mid, 0],
    update(f) {
      unit.visible = f > 0.001;
      cut.value = f;
      lid.rotation.z = -f * 1.215;
    },
  };
}
