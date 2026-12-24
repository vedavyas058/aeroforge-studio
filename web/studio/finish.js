import * as T from "three";
// Work in the same normalized axes as the body, before applying length and stance.
export function wheelLocations(pivot, L) {
  pivot.updateWorldMatrix(true, true);
  const inv = pivot.parent.matrixWorld.clone().invert(),
    p = new T.Vector3(),
    rows = [[], []],
    minY = [Infinity, Infinity];
  const groups = [];
  pivot.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const mat = inv.clone().multiply(o.matrixWorld),
      a = o.geometry.attributes.position;
    groups.push({ mat, a });
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(mat).divideScalar(L);
      if (
        p.y < 0.105 &&
        Math.abs(p.z) > 0.082 &&
        Math.abs(p.x) > 0.135 &&
        Math.abs(p.x) < 0.47
      ) {
        const j = +(p.x > 0);
        minY[j] = Math.min(minY[j], p.y);
        rows[j].push([p.x, p.y]);
      }
    }
  });
  let result = [];
  for (const [index, all] of rows.entries()) {
    const row = all.filter((a) => a[1] < minY[index] + 0.014).map((a) => a[0]);
    if (row.length < 2) continue;
    row.sort((a, b) => a - b);
    let x =
      0.5 *
      (row[Math.floor(row.length * 0.04)] + row[Math.floor(row.length * 0.96)]);
    let outer = 0;
    const floor = new Map(),
      side = [];
    for (let { a, mat } of groups) {
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(mat).divideScalar(L);
        if (Math.abs(p.z) < 0.082 || Math.abs(p.x - x) > 0.073) continue;
        if (p.y < minY[index] + 0.047) {
          let k = Math.round(p.x * 600);
          if (!floor.has(k) || p.y < floor.get(k).y) floor.set(k, p.clone());
        }
        if (p.y < minY[index] + 0.14) side.push(p.clone());
      }
    }
    // Fit a circle tangent to the ground using the outer arc of the tread.
    let points = [...floor.values()],
      low = Math.min(...points.map((p) => p.y));
    let best = Infinity,
      rad = 0.078,
      center = x;
    for (let offset = -0.012; offset <= 0.012; offset += 0.001)
      for (let r = 0.057; r <= 0.115; r += 0.001) {
        let err = 0;
        for (let a of points)
          err += Math.min(
            0.004,
            Math.abs(Math.hypot(a.x - x - offset, a.y - low - r) - r),
          );
        if (err < best) {
          best = err;
          center = x + offset;
          rad = r;
        }
      }
    x = center;
    let y = low + rad;
    for (let a of side)
      if (Math.hypot(a.x - x, a.y - y) < rad * 0.82)
        outer = Math.max(outer, Math.abs(a.z));
    // Keep the measured tire radius; axle center height varies per axle and
    // must not be used as a wheel diameter estimate.
    if (outer > 0.082) result.push([x, y, outer + 0.0015, rad]);
  }
  if (result.length === 2) {
    const radii = result.map((a) => a[3]),
      smallest = Math.min(...radii),
      largest = Math.max(...radii);
    // A car's front and rear tire diameters should be close. When the scan's
    // ground fit catches bodywork on one axle, use the smaller reliable tire
    // envelope for both overlays so neither rim can extend past its tire.
    if (smallest > 0 && largest / smallest > 1.2) {
      const centerY = Math.min(...result.map((a) => a[1]));
      result = result.map(([x, , z]) => [x, centerY, z, smallest]);
    }
  }
  return result;
}
export function fallbackSurface(root) {
  let best = null,
    score = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.material?.color) return;
    const g = o.geometry,
      m = o.material;
    if (!g.boundingBox) g.computeBoundingBox();
    let a = g.boundingBox
      .clone()
      .applyMatrix4(o.matrixWorld)
      .getSize(new T.Vector3());
    let q =
      (a.x * a.z + a.y * a.x + a.z * a.y) *
      Math.log(2 + g.attributes.position.count);
    if (
      m.transparent ||
      /wheel|rubber|tire|tyre|glass|window|interior|grille|seat/i.test(m.name)
    )
      q *= 0.01;
    if (q > score) {
      score = q;
      best = m;
    }
  });
  return best;
}
export function vinyl(material, c) {
  let fn = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, r) {
    fn.call(this, shader, r);
    shader.uniforms.wrapWidth = { value: c.w };
    shader.uniforms.wrapColor = {
      value: new T.Color(c.stripeColor || "#f6f8ff"),
    };
    shader.vertexShader =
      "varying vec3 wrapPos;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n wrapPos=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 wrapPos;uniform float wrapWidth;uniform vec3 wrapColor;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat u=abs(wrapPos.z)/wrapWidth;float edge=max(.0006,fwidth(u));float mask=(1.-smoothstep(.042-edge,.042+edge,abs(u-.057)))*smoothstep(.24,.35,wrapPos.y);diffuseColor.rgb=mix(diffuseColor.rgb,wrapColor,mask);",
      );
  };
  material.customProgramCacheKey = () => key + "wrap";
}
