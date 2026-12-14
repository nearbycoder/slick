import { sounds } from "./audio.js";

// The project, never the editor, owns the available artwork and sound bank.
export function projectData(source) {
  const doc=structuredClone(source);
  doc.format="slick-project";
  doc.version=1;
  doc.selected??=doc.layers.length ? 1 : 0;
  doc.light??=[323,1000];
  doc.audio=doc.audio.map(s=>typeof s==="number"?{name:sounds[s-1],synth:s}:s);
  return doc;
}
export const roles=["Decoration","Player","Platform","Pickup","Hazard","Goal","Spring"];
export function makeProject(name,dimension,script) {
  return projectData({
    name:name.trim() || "Untitled game",id:projectID(),dimension,script,
    light:[323,1000],layers:[],
    assets:["Box","Ball","Cylinder"].map((name,i)=>({name,art:11+i,width:1000,height:1000})),
    audio:[1,2,3,4,5,6,7,8,9,10]
  });
}
export function projectID() {
  return "game-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
}
export function registerAssets(oil,assets) {
  if (!Array.isArray(assets)||assets.length>384) throw new Error("Expected up to 384 assets.");
  const values=[];
  for (const a of assets) {
    if (!a || typeof a.name!=="string" || !a.name.trim() || a.name.length>180 ||
        ![a.width,a.height].every(n=>Number.isSafeInteger(n)&&n>=1&&n<=100000) ||
        !Number.isInteger(a.art) || a.art<0 || a.art>24 || (a.art>13 && a.art<20) ||
        (a.art===0 && !["image","glb","gltf","obj"].includes(a.type)) ||
        !Number.isInteger(a.role??0) || (a.role??0)<0 || (a.role??0)>6) {
      throw new Error("Invalid asset metadata.");
    }
    values.push(a.art,a.width,a.height,Number(!!a.top),a.role||0);
  }
  oil.words[134]=BigInt(assets.length);
  oil.words.set(values.map(v=>BigInt(v)),6144);
}
export function stageDocument(oil,doc) {
  if (doc?.format!=="slick-project" || doc.version!==1 || !Array.isArray(doc.layers) || doc.layers.length>96 ||
    typeof doc.name!=="string" || !doc.name.trim() || typeof doc.script!=="string" ||
    !Array.isArray(doc.audio) || !doc.audio.every(a=>typeof a?.name==="string" && (a.synth ? Number.isInteger(a.synth)&&a.synth>0&&a.synth<=sounds.length : typeof a.data==="string")) ||
    !Array.isArray(doc.light) || doc.light.length!==2 || !doc.layers.every(a=>Array.isArray(a)&&a.length===10)) {
    throw new Error("Expected a Slick project file.");
  }
  registerAssets(oil,doc.assets);
  const values=[doc.layers.length,doc.selected,doc.dimension,...doc.light,doc.backdrop??0,0,0,...doc.layers.flat()];
  if (!values.every(n=>Number.isSafeInteger(n)&&n>=0)) throw new Error("Invalid scene data.");
  oil.words.fill(0n,5120,5120+968);
  oil.words.set(values.map(n=>BigInt(n)),5120);
  oil.call(10,doc.dimension,0);
  oil.call(23);
  if (oil.read(133)) throw new Error("An asset or transform is outside the supported range.");
}

// Store binary-backed projects in IndexedDB, leaving the in-memory and
// download workflows available on platforms that disable local storage.
export class Projects {
  docs=new Map();
  constructor(templates) {
    this.templates=templates;
    for(const doc of templates) this.docs.set(doc.id,projectData(doc));
    this.active=templates[0].id;
  }
  async restore() {
    try {
      const open=indexedDB.open("slick.studio",1);
      open.onupgradeneeded=()=>open.result.createObjectStore("projects",{keyPath:"id"});
      this.db=await result(open);
      const rows=await result(this.db.transaction("projects").objectStore("projects").getAll());
      for(const doc of rows)this.docs.set(doc.id,doc);
      const id=localStorage.getItem("slick-active");
      if(this.docs.has(id))this.active=id;
    } catch {this.db=null;}
    return this.docs.get(this.active);
  }
  remember(doc) {
    this.docs.set(doc.id,doc);
    this.active=doc.id;
    try {localStorage.setItem("slick-active",doc.id);} catch {}
    if (!this.db) return;
    const write=this.db.transaction("projects","readwrite").objectStore("projects").put(doc);
    return result(write);
  }
}
function result(request) {
  return new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
