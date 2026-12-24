const assert=require("node:assert/strict"),es=require("esbuild")
es.buildSync({stdin:{contents:'export * from "./physics";export * from "./course"',resolveDir:process.cwd()},bundle:true,platform:"node",outfile:"tmp/sim.cjs"})
const {lap,start,tracks,sampleLap}=require("./tmp/sim.cjs")
for(const name of Object.keys(tracks)){
const a=lap(start,name),b=lap({...start,drive:"FWD",tyre:"Rain"},name)
assert(a.route===b.route)
assert(a.route.turns>0)
for(let i=0;i<a.road.length-1;i++){
  let r=a.road[i],next=a.road[i+1],mid=sampleLap(a,(r.t+next.t)/2)
  assert(mid.d>=r.d-1e-6&&mid.d<=next.d+1e-6)
  assert(Math.abs(sampleLap(a,r.t).d-r.d)<1e-5)
  let p=a.route.at(r.d),q=a.route.at(next.d)
  assert(Math.abs(Math.hypot(p.x-q.x,p.y-q.y)-r.ds)<.003)
  assert(Math.abs(Math.sin(q.angle-p.angle)-Math.sin(r.ds*r.k))<1e-5)
  assert(r.usage<=1.001)
}
console.log(name,a.route.turns,"turns",Math.round(a.d),"m")
}
assert(lap({...start,tyre:"Rain"},"Wet circuit").t<lap({...start,tyre:"Slick"},"Wet circuit").t)
assert(lap(start,"Wet circuit").t>lap(start,"Forge Circuit").t)
console.log("Curvature, distance, grip and timing checks passed.")
