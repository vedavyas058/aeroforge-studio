const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const {createHash} = require("node:crypto");
const out = path.join(__dirname,"public");
const assetDir = path.join(out,"AeroForge-Models");
const source = path.join(__dirname,"outputs","AeroForge-Pro.html.gz");
const hash = data => createHash("sha256").update(data).digest("hex");
function asset(bytes,ext) {
  const name = hash(bytes).slice(0,24)+"."+ext;
  fs.writeFileSync(path.join(assetDir,name),bytes);
  return "/AeroForge-Models/"+name;
}
async function build() {
  fs.mkdirSync(assetDir,{recursive:true});
  let gz;
  if (fs.existsSync(source)) gz=fs.readFileSync(source);
  else {
    // Vercel can restrict a project to its web/ subdirectory.
    const res=await fetch("https://raw.githubusercontent.com/vedavyas058/aeroforge-studio/50c366412d2fa0c9a8dd2316cea753a0db44996d/AeroForge-Pro.html.gz");
    if (!res.ok) throw Error("Studio download: "+res.status);
    gz=Buffer.from(await res.arrayBuffer());
    if(hash(gz)!=="c1b5186199887229442df0e9c0dd4fdfb1d007a868fd1e09aa6486d455767526") throw Error("Unexpected studio archive");
  }
  const raw=zlib.gunzipSync(gz);
  const table=raw.indexOf("={bmw:");
  const start=table<0?-1:raw.lastIndexOf("var ",table);
  // esbuild can rename the function after this object between releases. The
  // bundled GLB values are base64 strings, so the table's first `};` closes it.
  const end=raw.indexOf("};",table);
  const tableName=start<0||table<0?"":raw.toString("ascii",start+4,table).trim();
  if(start<0||end<0||! /^[A-Za-z_$][\w$]*$/.test(tableName)) throw Error("Unexpected studio bundle");
  const entries=[];
  let pos=table+2;
  while(pos<end){
    const colon=raw.indexOf(':"',pos);
    const key=raw.toString("ascii",pos,colon);
    const stop=raw.indexOf('"',colon+2);
    if(!/^[a-z0-9]+$/.test(key)||stop<0||stop>end) throw Error("Invalid model table");
    const data=raw.toString("ascii",colon+2,stop);
    if(key==="room") entries.push([key,data]);
    else {
      const buf=Buffer.from(data,"base64");
      if(buf.toString("ascii",0,4)!=="glTF"||buf.readUInt32LE(8)!==buf.length) throw Error(key);
      entries.push([key,asset(buf,"glb")]);
    }
    pos=stop+2;
  }
  if(entries.length!==15) throw Error("Incomplete model table");
  // The reveal's Porsche is in the catalog pack, but not in the original
  // fourteen-model studio bundle. Include its verified GLB so the finale does
  // not depend on an external model API being available.
  const porsche=fs.readFileSync(path.join(__dirname,"studio","porsche-911-gt3-rs.glb"));
  if(porsche.toString("ascii",0,4)!=="glTF"||porsche.readUInt32LE(8)!==porsche.length) throw Error("Invalid Porsche model");
  entries.push(["dbc39a3eb046493fbaedba80b06ba30d",asset(porsche,"glb")]);
  let html=raw.toString("utf8",0,start)+"var "+tableName+"="+JSON.stringify(Object.fromEntries(entries))+raw.toString("utf8",end+1);
  if(!html.includes('"/AeroForge-Models/')) throw Error("Model assets were not externalized");
  html=html.replace(/data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)/g,(_,ext,b64)=>asset(Buffer.from(b64,"base64"),ext));
  fs.writeFileSync(path.join(out,"index.html"),html);
  if(process.env.RENDER) fs.writeFileSync(path.join(out,"index.html.gz"),zlib.gzipSync(html));
  console.log("Studio HTML bytes",Buffer.byteLength(html),"compressed",zlib.gzipSync(html).length);
}
build().catch(e=>{console.error(e);process.exitCode=1});
