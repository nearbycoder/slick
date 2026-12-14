import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {basename} from "node:path";
import assert from "node:assert/strict";
import {openBrowser,url,trackErrors} from "./browser.mjs";
import {Oil} from "../host/runtime.js";
import {compile} from "../tools/oil/host.mjs";

const dir=process.argv[2];
const pin=readFileSync("dist/slick.wasm"),candidate=readFileSync(dir+"/candidate.wasm");
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const config=JSON.parse(readFileSync("slick.json"));
const sources=files=>Buffer.from(files.map(f=>readFileSync(f,"utf8")+"\n").join(""));
const modules=[pin,candidate].map(b=>new WebAssembly.Module(b));
const compilers=[readFileSync(".cache/slick-compiler.wasm"),readFileSync(dir+"/compiler.wasm")];
const lab=compilers.map(bytes=>new WebAssembly.Module(bytes));
const sizeAndHash=b=>({sha256:digest(b),bytes:b.length});
const report={candidate:basename(dir),order:["pinned","candidate"],compiler:compilers.map(sizeAndHash),
  engine:[pin,candidate].map(sizeAndHash),scripts:[],replays:[],scenes:[]};
for(let i=0;i<2;i++){
  const game=compile(lab[i],sources(config.sources));
  assert.equal(digest(game),report.engine[i].sha256,"native and lab compiler outputs differ");
}
for(const file of [config.starter,...config.projects.map(p=>JSON.parse(readFileSync(p)).script)]){
  const source=sources([...config.kit,file]);
  report.scripts.push({file,hash:lab.map(c=>digest(compile(c,source)))});
}
for(const mode of [2,3]){
  const runs=readFileSync("tests/replays/"+mode+"d.txt","utf8").trim().split("\n").map(r=>r.split(" ").map(Number));
  const games=modules.map(m=>new Oil(m));
  for(const o of games)o.call(1,mode);
  let count=0;
  for(const [frames,held] of runs)for(let i=0;i<frames;i++){
    for(const o of games)o.call(2,16666667,held,0,0,0,1001,1001);
    count++;
    const [a,b]=games.map(o=>Buffer.from(o.words.buffer,o.words.byteOffset+256,32512));
    assert.ok(a.equals(b),"Divergent simulation at "+mode+"D frame "+count);
  }
  assert.equal(games[1].read(81),32);
  assert.equal(games[1].read(83),1);
  report.replays.push({mode,frames:count,notes:32});
}

// Pin the raster path in this differential test so Chrome cannot switch
// between hardware and software antialiasing as GPU memory pressure changes.
const browser=await openBrowser(["--disable-accelerated-2d-canvas",
  "--disable-gpu-rasterization","--use-angle=swiftshader","--force-color-profile=srgb"]);
async function capture(file,folder){
  mkdirSync(folder,{recursive:true});
  const page=await browser.newPage({viewport:{width:1152,height:720},deviceScaleFactor:1});
  const errors=trackErrors(page);
  const result=[];
  await page.addInitScript(()=>{
    let time=0;
    const frames=new Map();
    let index=0;
    window.requestAnimationFrame=cb=>{frames.set(++index,cb);return index;};
    window.cancelAnimationFrame=id=>frames.delete(id);
    Object.defineProperty(performance,"now",{value:()=>time});
    // Keep real compiler and game workers. Wait for a dispatched tick to
    // finish before advancing the clock, regardless of machine load.
    let reply;
    window.Worker=class extends Worker {
      postMessage(...args){
        reply=new Promise((done,fail)=>{
          const timer=setTimeout(()=>fail(Error("Game worker did not reply")),8000);
          this.addEventListener("message",({data})=>{
            clearTimeout(timer);
            if(data.error)fail(Error(data.error));else done();
          },{once:true});
        });
        super.postMessage(...args);
      }
    };
    window.nextFrame=async()=>{
      await reply;
      time+=1000/60;
      const callbacks=[...frames.values()];frames.clear();
      callbacks.forEach(cb=>cb(time));
      await reply;
    };
  });
  await page.goto(url(file));
  await page.waitForFunction(()=>document.body.dataset.mode==="2",null,{polling:40});
  await page.addStyleTag({content:"*{transition:none!important;animation:none!important;caret-color:transparent!important}"});
  await page.evaluate(()=>document.fonts.ready);
  for(const [name,selector,ready] of [
    ["meadow",null,null],["heights",'nav [data-mode="3"]',null],
    ["studio",'nav [data-mode="studio"]',"#library button"],["menu","#project","#project-menu:not([hidden])"],
    ["courier",'#project-menu [data-value="comet"]',"#objects>div:nth-child(8)"],
    ["score","#test-game","body.testing"]
  ]){
    if(selector)await page.evaluate(sel=>document.querySelector(sel).click(),selector);
    if(ready)await page.waitForFunction(sel=>document.querySelector(sel),ready,{polling:40});
    if(name==="score"){
      await page.keyboard.down("w");
      await page.evaluate(async()=>{for(let i=0;i<35;i++)await window.nextFrame();});
      await page.keyboard.up("w");
      assert.equal(await page.textContent("#game-points"),"Score  1");
    }
    await page.evaluate(()=>window.nextFrame());
    const png=await page.screenshot({path:folder+"/"+name+".png",timeout:10000});
    const pixels=await page.evaluate(async encoded=>{
      const img=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],{type:"image/png"}));
      const c=new OffscreenCanvas(img.width,img.height),ctx=c.getContext("2d");
      ctx.drawImage(img,0,0);
      const rgba=ctx.getImageData(0,0,img.width,img.height).data;
      return [...new Uint8Array(await crypto.subtle.digest("SHA-256",rgba))].map(x=>x.toString(16).padStart(2,"0")).join("");
    },png.toString("base64"));
    const tree=await page.locator("body").ariaSnapshot();
    writeFileSync(folder+"/"+name+".aria.txt",tree);
    result.push({name,pixels,tree:digest(tree)});
  }
  assert.deepEqual(errors,[]);
  await page.close();
  return result;
}
try{
  const base=await capture("dist/index.html",dir+"/pinned");
  const other=await capture(dir+"/candidate.html",dir+"/candidate");
  report.captures={pinned:base,candidate:other};
  report.scenes=base.map(({name,pixels,tree},i)=>({name,pixels:pixels===other[i].pixels,accessibility:tree===other[i].tree}));
  writeFileSync(dir+"/report.json",JSON.stringify(report,null,2)+"\n");
  console.log("Wasm",pin.equals(candidate)?"identical":"changed",pin.length,"→",candidate.length,"bytes");
  console.log(report.replays,report.scenes);
  assert.ok(report.scenes.every(s=>s.pixels&&s.accessibility),"Inspect differences in "+dir);
}finally{await browser.close();}
