import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {buildOil} from "./compile.mjs";
import {Oil,field,button} from "../host/runtime.js";
import {renderClip,sounds,waveFile} from "../host/audio.js";
import {meshData,drawData} from "../host/webgl.js";
import {glb} from "../host/gltf.js";
import {stageDocument,projectData,makeProject} from "../host/projects.js";
import {readPad} from "../host/input.js";

const load=file=>JSON.parse(readFileSync(file));
const settings=load("slick.json");
const native=readFileSync("dist/slick.wasm");
const module=new WebAssembly.Module(native);
function game(mode){
  const oil=new Oil(module);
  oil.call(1,mode);
  return oil;
}
function project(index=0) {
  const doc=projectData(load(settings.projects[index]));
  doc.script=readFileSync(doc.script,"utf8");
  return doc;
}
const step=(o,key=0,elapsed=16666667,tap=0)=>o.call(2,elapsed,key,tap,0,0,1001,1001);

test("native OIL and the embedded OIL compiler agree",()=>{
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  const lab=buildOil(settings.sources);
  assert.ok(Buffer.from(lab.wasm).equals(native));
  for(const p of settings.projects)assert.ok(buildOil([...settings.kit,load(p).script]).wasm.length>0);
});

for(const mode of [2,3])test(mode+"D can collect every note and reach the bell through controls alone",()=>{
  const oil=game(mode);
  const input=readFileSync("tests/replays/"+mode+"d.txt","utf8").trim().split("\n");
  const events=new Set();
  for(const line of input){
    const [n,key]=line.split(" ").map(Number);
    for(let i=0;i<n;i++){
      step(oil,key);
      for(let j=0;j<oil.read(field.sounds);j++)events.add(oil.read(256+j));
    }
  }
  assert.equal(oil.read(field.status),1);
  assert.equal(oil.read(field.notes),32);
  assert.equal(oil.read(field.total),32);
  assert.ok(oil.read(field.checkpoint)>0);
  assert.ok(oil.read(field.hearts)>0);
  assert.ok([1,2,3,7,8].every(id=>events.has(id)));
  oil.call(1,mode);
  assert.equal(oil.read(field.notes),0);
  assert.equal(oil.read(field.hearts),3);
  assert.equal(oil.read(field.status),0);
});

test("OIL stores signed velocities and returns to zero after landing",()=>{
  for(const mode of [2,3]){
    const oil=game(mode);
    const velocity=()=>[51,52,53].map(i=>BigInt.asIntN(64,oil.words[i]));
    assert.deepEqual(velocity(),[0n,0n,0n]);
    step(oil,button.left);
    assert.deepEqual(velocity(),[-20n,0n,0n]);
    step(oil);
    assert.deepEqual(velocity(),[0n,0n,0n]);
    step(oil,button.jump);
    assert.ok(velocity()[1]>0n);
    for(let i=0;i<12;i++)step(oil);
    assert.ok(velocity()[1]<0n);
    for(let i=0;i<60;i++)step(oil);
    assert.ok(oil.read(field.support));
    assert.deepEqual(velocity(),[0n,0n,0n]);
  }
});

test("fixed steps, brief taps, variable jump and pause",()=>{
  const a=game(2),b=game(2);
  step(a,0,8000000,button.jump);
  assert.equal(a.read(field.tick),0);
  step(a,0,9000000);
  assert.ok(a.read(field.y)>5000);
  for(let i=0;i<20;i++){step(a);step(b,button.jump);}
  assert.ok(b.read(field.y)>a.read(field.y)+1000);
  const tick=b.read(field.tick);
  b.call(3,1);step(b,button.right,200000000);assert.equal(b.read(field.tick),tick);
  b.call(3,0);step(b,button.right,150000000);assert.equal(b.read(field.tick),tick+8);
  const c=game(2),d=game(2);
  for(let i=0;i<60;i++){step(c,button.right,16666667);step(d,button.right,8333334);step(d,button.right,8333333);}
  assert.equal(c.read(field.tick),60);
  assert.equal(c.read(field.x),d.read(field.x));
});

test("controller mapping, dead zones, analog walk speed and orbit",()=>{
  const oil=game(3);
  const read=(indices,axes=[0,0,0,0])=>readPad({index:1,mapping:"standard",axes,buttons:Array.from({length:16},(_,i)=>({pressed:indices.includes(i)}))},oil.exports);
  assert.equal(read([0,2]).bits,48);
  assert.equal(read([1,3]).bits,256|2048);
  assert.equal(read([9]).bits,8192);
  assert.equal(read([7,12]).bits,36);
  assert.equal(read([],[-.14,.08,0,0]).actions,0);
  assert.equal(read([],[0,-1,1,0]).actions,button.up|button.orbitR);
  const fast=game(3);
  for(let i=0;i<20;i++){
    oil.call(2,16666667,0,0,0,0,1401,1001);
    fast.call(2,16666667,0,0,0,0,2001,1001);
  }
  assert.ok(fast.read(field.x)-30000>2*(oil.read(field.x)-30000));
  step(oil,button.orbitL);assert.equal(oil.read(field.yaw),3);
  step(oil,button.center);assert.equal(oil.read(field.yaw),0);
});

test("all 19 audio clips are deterministic, non-silent and identical to native WAV output",()=>{
  const oil=new Oil(module);
  for(const [index,name] of sounds.entries()){
    const first=renderClip(oil,index+1);
    assert.ok(first.some(v=>v>0)&&first.some(v=>v<0),name);
    assert.deepEqual(renderClip(oil,index+1),first);
    const file="dist/audio/"+name.toLowerCase().replaceAll(" ","-")+".wav";
    assert.ok(existsSync(file),file);
    assert.ok(Buffer.from(waveFile(first)).equals(readFileSync(file)),name);
  }
});

test("OIL triangle buffers, clipping and low-detail meshes are valid",()=>{
  const oil=game(3);
  const {table,vertices,indices}=meshData(oil);
  for(const [id,row] of table.entries()){
    if(!row)continue;
    const [first,length,base,n]=row;
    if(!length && id>=416)continue;
    assert.ok(n>0 && length>0 && length%3===0);
    for(const j of indices.subarray(first,first+length))assert.ok(j>=base && j<base+n,"mesh "+id);
    for(let i=base;i<base+n;i++){
      const normal=Math.hypot(...vertices.subarray(i*8+3,i*8+6));
      assert.ok(normal>93000&&normal<107000,"mesh "+id+" normal "+normal);
    }
  }
  oil.call(5);oil.call(4,1666);
  const triangles=light=>drawData(oil,1666,false,light).ranges.reduce((n,r)=>n+r.count*table[r.kind][1]/3,0);
  const full=triangles(false),mobile=triangles(true);
  assert.ok(full>10000&&full<300000&&mobile<full);
});

test("project validation, history rollover, undo, redo and GLB interchange",()=>{
  const oil=new Oil(module),doc=project();
  stageDocument(oil,doc);
  assert.equal(oil.read(128),0);
  for(let i=0;i<58;i++)oil.call(14,1,50100+i,1);
  for(let i=0;i<58;i++)oil.call(17);
  assert.equal(oil.read(4105),50110);
  for(let i=0;i<58;i++)oil.call(18);
  assert.equal(oil.read(4105),50157);
  oil.call(15);assert.equal(oil.read(4096),2);
  oil.call(16);assert.equal(oil.read(4096),1);
  oil.call(11,0,1600,1);
  const bytes=glb(oil,doc.assets);
  const header=new DataView(bytes.buffer);
  assert.equal(header.getUint32(0,true),0x46546c67);
  assert.equal(header.getUint32(8,true),bytes.length);
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+header.getUint32(12,true))));
  assert.ok(json.meshes.length>=15);
  assert.equal(json.scenes[0].nodes.length,1);
  assert.throws(()=>stageDocument(new Oil(module),{...doc,layers:[[13,...doc.layers[0].slice(1)]]}));
  assert.throws(()=>stageDocument(new Oil(module),{...doc,layers:Array(97).fill(doc.layers[0])}));
});

test("the second project compiles and plays through its own OIL script",()=>{
  const doc=project(1),editor=new Oil(module);
  stageDocument(editor,doc);
  const user=new Oil(new WebAssembly.Module(buildOil([...settings.kit,load(settings.projects[1]).script]).wasm));
  user.words.set(editor.words.subarray(4096,8064),4096);
  user.words[134]=editor.words[134];
  user.call(1);
  for(const [frames,key] of [[37,4],[46,2],[23,8],[34,8],[50,2],[58,4],[12,2],[43,8]]){
    for(let i=0;i<frames;i++)step(user,key);
  }
  assert.equal(user.read(80),3);
  assert.equal(user.read(81),1);
  assert.equal(editor.read(4105),45800);
});

for(const dim of [2,3])test("a blank "+dim+"D project can spawn, play and finish entirely from OIL",()=>{
  const editor=new Oil(module);
  const doc=makeProject("Blank",dim,readFileSync(settings.starter,"utf8"));
  stageDocument(editor,doc);
  const gameModule=new WebAssembly.Module(buildOil([...settings.kit,settings.starter]).wasm);
  const user=new Oil(gameModule);
  user.words.set(editor.words.subarray(4096,8064),4096);
  user.words[134]=editor.words[134];
  user.call(1);
  assert.equal(user.read(4096),3);
  assert.equal(user.read(84),4104);
  const played=[];
  for(let i=0;i<60;i++){
    step(user,button.right);
    for(let j=0;j<user.read(40);j++)played.push(doc.audio[user.read(256+j)-1]?.name);
  }
  assert.deepEqual(played,["Note C","Finish"]);
  assert.equal(user.read(80),1);
  assert.equal(user.read(81),1);
  assert.equal(editor.read(4096),0);
  editor.words.set(user.words.subarray(4096,5064),5120);
  editor.call(26,60,4104,6350,90,0);
  assert.equal(editor.read(133),0);
  editor.call(11,0,530,1);
  assert.equal(editor.read(150),user.read(4105),"resizing preserves follow");
  editor.words[5122]=dim===2?3n:2n;
  editor.call(26,61,0,0,0,0);
  assert.equal(editor.read(133),2);
  assert.equal(editor.read(4098),dim);
});
