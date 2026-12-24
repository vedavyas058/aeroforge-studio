const { chromium } = require("playwright-core"),
  fs = require("fs"),
  http = require("http"),
  path = require("path");
(async () => {
  const code = require("esbuild").buildSync({
    stdin: {
      contents:
        'import * as T from "three";import {ready,specs,fit} from "./fleet";window.audit=async function(name){let [id,l,w,h]=specs[name],s=await ready(id);s.root.updateMatrixWorld(true);let all=new Map();s.root.traverse(o=>{if(!o.isMesh)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();let b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);for(let a of [].concat(o.material||[])){let v=all.get(a)||{a,b:new T.Box3()};v.b.union(b);all.set(a,v)}});let m=fit(s,{brand:name.split(" ")[0],name:name.split(" ").slice(1).join(" "),l,w,h,paint:"#ff2233",customPaint:true,wheel:2,height:0,stripe:true,split:true,skirt:true,canards:true},"");let paint=0,names=[];m.traverse(o=>{if(o.material?.color?.getHexString()==="ff2233"){paint++;names.push(o.material.name)}});let mats=[...all.values()].map(({a,b})=>{let v=b.getSize(new T.Vector3());return [a.name,a.color?.getHexString(),!!a.map,...v.toArray()]});return [paint,m.userData.fittedAxles,[...new Set(names)],[...s.autoPanel].map(x=>x.name),mats,specs[name],m.userData.fittedWheelLocations]};window.models=Object.keys(specs)',
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    minify: true,
  }).outputFiles[0].text;
  const out = path.resolve("../outputs");
  const file = path.join(out, "check-models.tmp.html");
  fs.writeFileSync(
    file,
    '<div id="loading"></div><script>' + code.replaceAll("</script", "<\\/script") + "</script>",
  );
  const packs = process.env.AEROFORGE_TEST_PACKS || path.resolve("../outputs/AeroForge-Models"),
    server = http.createServer((req, res) => {
      const uid = (req.url || "").slice("/AeroForge-Models/".length, -3);
      if (req.url?.startsWith("/AeroForge-Models/") && req.url.endsWith(".js") && /^[A-Za-z0-9_-]{24,40}$/.test(uid)) {
        const model = path.join(packs, uid + ".js");
        if (fs.existsSync(model)) return fs.createReadStream(model).pipe(res);
        res.writeHead(404).end();
      } else if (req.url === "/") {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        fs.createReadStream(file).pipe(res);
      } else res.writeHead(404).end();
    });
  let b;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    fs.writeFileSync(file, '<base href="http://127.0.0.1:' + server.address().port + '/">' + fs.readFileSync(file, "utf8"));
    b = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    const p = await b.newPage();
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(require("url").pathToFileURL(file).href, { timeout: 80000 });
    let keys = await p.evaluate(() => window.models),
      errors = [];
    if (process.argv[2]) keys = keys.filter((k) => k.toLowerCase().includes(process.argv[2].toLowerCase()));
    console.log(keys.length);
    for (const [i, k] of keys.entries()) {
      try {
        let [paint, count, painted, panels, mats, spec, locations] = await p.evaluate((k) => window.audit(k), k);
        if (process.argv[2]) console.log(JSON.stringify({ painted, panels, spec, locations }).slice(0, 8000));
        const badLocations =
          !Array.isArray(locations) ||
          locations.length !== 2 ||
          locations.some(
            (point) =>
              point.length < 4 ||
              !point.slice(0, 4).every(Number.isFinite) ||
              point[3] <= 0,
          );
        if (!paint || count != 2 || badLocations) {
          console.log("CHECK", k, paint, count, locations);
          errors.push(k);
        }
      } catch (e) {
        console.log(k, e.message.slice(0, 200));
        errors.push(k);
      }
      if (i % 20 === 0) console.log("checked", i + 1);
    }
    console.log({ total: keys.length, errors });
    if (errors.length) process.exitCode = 1;
  } finally {
    await b?.close();
    await new Promise((resolve) => server.close(resolve));
    fs.unlinkSync(file);
  }
})();
