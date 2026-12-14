import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {openBrowser,url,trackErrors} from "./browser.mjs";

const out=".cache/visual";
mkdirSync(out,{recursive:true});
const browser=await openBrowser();

async function menu(page,name){
  const trigger=page.locator("#"+name),box=page.locator("#"+name+"-menu");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await box.waitFor({state:"visible"});
  const layout=await page.evaluate(name=>{
    const q=id=>document.getElementById(id),panel=q(name+"-menu");
    const b=panel.getBoundingClientRect(),s=q(name).getBoundingClientRect();
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return [b.left>=0,b.top>=0,b.right<=innerWidth+.5,b.bottom<=innerHeight+.5,b.height>20,
      b.top>=s.bottom-1 || b.bottom<=s.top+1,panel.contains(hit),document.querySelectorAll(".drop-menu:not([hidden])").length===1,
      getComputedStyle(panel).backgroundColor.startsWith("rgb(")];
  },name);
  assert.ok(layout.every(Boolean),name+" overlay "+JSON.stringify(layout)+" "+JSON.stringify(page.viewportSize()));
  assert.equal(await trigger.getAttribute("aria-expanded"),"true");
  return box;
}
async function dismiss(page){
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".drop-menu:not([hidden])").count(),0);
}
async function download(page,selector,file) {
  const [item]=await Promise.all([page.waitForEvent("download"),page.click(selector)]);
  await item.saveAs(out+"/"+file);
  return item.suggestedFilename();
}
async function pngStats(page,file) {
  return page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement("canvas");
    canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let solid=0,clear=0;
    for(let i=3;i<data.length;i+=4){if(data[i]===255)solid++;if(!data[i])clear++;}
    return [Math.max(canvas.width,canvas.height),solid,clear];
  },"data:image/png;base64,"+readFileSync(out+"/"+file).toString("base64"));
}
const snapshot=(page,name)=>page.screenshot({path:out+"/"+name+".png",animations:"disabled"});

async function demos(){
  const page=await browser.newPage({viewport:{width:1240,height:780}});
  const errors=trackErrors(page);
  await page.addInitScript(()=>{
    window.buttons=-1;
    Object.defineProperty(navigator,"getGamepads",{value:()=>window.buttons<0?[]:[null,{
      index:1,connected:true,mapping:"standard",id:"Controller",axes:[0,0,0,0],
      buttons:Array.from({length:16},(_,i)=>({pressed:!!(window.buttons&(1<<i))}))
    }]});
  });
  await page.goto(url());
  await page.waitForFunction(()=>document.body.dataset.mode==="2");
  await page.evaluate(()=>document.fonts.ready);
  await snapshot(page,"clover-run");
  await page.keyboard.down("ArrowRight");
  await page.mouse.down();
  await page.waitForTimeout(230);
  await page.mouse.up();
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("p");
  await page.locator("#shade").waitFor({state:"visible"});
  assert.equal(await page.textContent("#result"),"Paused");
  await page.click("#continue");
  await page.keyboard.press("h");
  await page.click('[data-layout="gamepad"]');
  assert.equal(await page.locator('[data-layout="gamepad"]').textContent(),"Controller");
  assert.ok(await page.locator("#bindings .padGlyph-A").isVisible());
  await snapshot(page,"controller");
  await page.click('[data-layout="auto"]');
  await page.click("#done");
  const mask=value=>page.evaluate(v=>{window.buttons=v;},value);
  await mask(8);
  await page.waitForFunction(()=>document.body.dataset.mode==="3");
  await mask(0);
  await page.waitForSelector("#hint .padGlyph-A");
  await snapshot(page,"windmill-heights");
  await mask(512);
  await page.waitForSelector("#shade:not([hidden])");
  await mask(0);
  await page.waitForTimeout(100);
  await mask(1);
  await page.waitForSelector("#shade[hidden]",{state:"attached"});
  await mask(-1);
  await page.waitForSelector("#shade:not([hidden])");
  await page.click("#continue");
  await page.mouse.move(690,404);
  await page.mouse.down({button:"right"});
  await page.mouse.move(580,412,{steps:6});
  await page.mouse.up({button:"right"});
  await page.mouse.wheel(0,65);
  await page.click("#reset");
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("Keyboard, mouse, controller and disconnect passed");
}

async function editor(){
  const page=await browser.newPage({viewport:{width:1360,height:850}});
  const errors=trackErrors(page);
  await page.goto(url()+"#studio");
  await page.waitForSelector("#library button");
  assert.equal(await page.locator("select").count(),0);
  await snapshot(page,"studio");
  await menu(page,"role");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  assert.ok((await page.textContent("#role")).includes("Spring"));
  await page.click("#undo");
  assert.ok((await page.textContent("#role")).includes("Player"));
  await menu(page,"export");
  await snapshot(page,"export-menu");
  await dismiss(page);
  await menu(page,"sound-list");
  await snapshot(page,"sound-menu");
  await dismiss(page);
  for(const format of ["png","glb","oil","json"]) {
    await menu(page,"export");
    await download(page,"[data-format="+format+"]","beat."+format);
  }
  const [extent,solid,clear]=await pngStats(page,"beat.png");
  assert.ok(extent===2048&&solid>10000&&clear>10000,"transparent PNG");
  assert.equal(readFileSync(out+"/beat.glb").readUInt32LE(),0x46546c67);
  assert.match(readFileSync(out+"/beat.oil","utf8"),/place_asset\(1,/);
  await download(page,"#wav","jump.wav");
  assert.deepEqual(readFileSync(out+"/jump.wav"),readFileSync("dist/audio/jump.wav"));
  await page.click('[data-dim="2"]');
  await menu(page,"export");
  await download(page,"[data-format=png]","beat2.png");
  const stats=await pngStats(page,"beat2.png");
  assert.ok(stats[1]>10000&&stats[2]>10000);
  await page.click("#duplicate");await page.click("#undo");await page.click("#redo");
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===2);
  await menu(page,"project");
  await page.click('#project-menu [data-value="comet"]');
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===8);
  await snapshot(page,"comet");
  await download(page,"#save-scene","comet.slick.json");
  await menu(page,"export");
  await download(page,"[data-format=script]","comet.oil");
  assert.deepEqual(readFileSync(out+"/comet.oil"),readFileSync("examples/comet/game.oil"));
  await page.click("#edit-code");
  await page.click("#script-check");
  await page.waitForFunction(()=>document.querySelector("#script-status").textContent.includes("Compiled"));
  await snapshot(page,"script");
  await page.fill("#oil-source","fn on_start() -> unit needs { native } {}\nfn on_step() -> unit needs { native } { missing() }");
  await page.click("#script-check");
  await page.waitForFunction(()=>document.querySelector("#script-status").textContent.includes("Line 2"));
  await page.click("#script-close");
  await page.click("#test-game");
  await page.waitForSelector("body.testing");
  await page.waitForSelector("#background-view:not([hidden])");
  await snapshot(page,"comet-play");
  await page.keyboard.down("ArrowUp");
  await page.waitForFunction(()=>document.querySelector("#game-points").textContent.includes("1"));
  await page.keyboard.up("ArrowUp");
  await page.keyboard.press("p");
  assert.equal(await page.textContent("#end-game h2"),"Paused");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#objects>div").count(),8);
  assert.equal(await page.inputValue('[data-field="2"]'),"-1.9");
  await menu(page,"export");
  await download(page,"[data-format=html]","comet.html");
  let compiled;
  for (const file of [out+"/comet.html","dist/game.html"]) {
    const standalone=await browser.newPage({viewport:{width:1090,height:680}});
    const playErrors=trackErrors(standalone);
    await standalone.goto(url(file));
    await standalone.waitForSelector("body.standalone.testing");
    assert.equal(await standalone.locator("#studio-tools").count(),0);
    const packed=JSON.parse(await standalone.textContent("#game-data"));
    assert.equal(packed.project.script,"");
    assert.equal(packed.project.backdrop,1);
    assert.ok(WebAssembly.validate(Buffer.from(packed.wasm,"base64")));
    if(compiled)assert.equal(packed.wasm,compiled,"CLI and Studio compile different game code");
    compiled=packed.wasm;
    assert.equal(await standalone.title(),"Comet Courier");
    assert.ok(!await standalone.locator("#project-stop").isVisible());
    await standalone.keyboard.down("w");
    await standalone.waitForFunction(()=>document.querySelector("#game-points").textContent.includes("1"));
    assert.deepEqual(playErrors,[]);
    await standalone.close();
  }

  await page.click("#new-game");
  await page.fill("#game-name","Garden test");
  await page.click('[data-newdim="3"]');
  await page.click('#new-form [type="submit"]');
  await page.waitForFunction(()=>document.querySelector("#library").children.length===3);
  await page.click("#test-game");
  await page.keyboard.down("ArrowRight");
  await page.waitForSelector("#end-game:not([hidden])");
  await page.keyboard.up("ArrowRight");
  assert.equal(await page.textContent("#end-game h2"),"You win!");
  await page.click("#project-stop");
  assert.equal(await page.locator("#objects>div").count(),0);
  writeFileSync(out+"/test.obj","v 0 0 0\nv 1 0 0\nv 0.5 1 0\nf 1 2 3\n");
  const imports=["beat.glb","beat2.png","jump.wav","test.obj"].map(f=>resolve(out+"/"+f));
  await page.setInputFiles("#asset-files",imports);
  await page.waitForFunction(()=>document.querySelector("#library").children.length===6);
  for(const n of [4,5,6])await page.click("#library button:nth-child("+n+")");
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===3);
  await snapshot(page,"imported");
  await menu(page,"backdrop");
  await page.click("#backdrop-menu button:last-child");
  assert.ok((await page.textContent("#backdrop")).includes("beat2"));
  await page.click("#undo");
  assert.equal(await page.textContent("#backdrop"),"Midnight");
  await page.click("#redo");
  await page.click("#test-game");
  await page.waitForSelector("#background-view:not([hidden])");
  await page.keyboard.press("Escape");
  await menu(page,"sound-list");
  await page.click("#sound-list-menu button:last-child");
  await page.click("#preview-audio");
  await download(page,"#wav","imported.wav");
  assert.equal(readFileSync(out+"/imported.wav").subarray(0,4).toString(),"RIFF");
  await menu(page,"export");
  await download(page,"[data-format=glb]","imported.glb");
  await download(page,"#save-scene","garden.slick.json");
  const doc=JSON.parse(readFileSync(out+"/garden.slick.json"));
  assert.equal(doc.layers.length,3);
  assert.equal(doc.assets.length,6);
  assert.equal(doc.backdrop,7);
  assert.ok(doc.audio.at(-1).data.startsWith("data:audio/"));
  await checkPortableGame(doc);
  await page.reload();
  await page.waitForFunction(()=>document.querySelector("#project")?.textContent==="Garden test");
  assert.equal(await page.locator("#objects>div").count(),3);
  await page.setInputFiles("#open-file",out+"/beat.json");
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===1);
  await page.setInputFiles("#open-file",out+"/garden.slick.json");
  await page.waitForFunction(()=>document.querySelector("#objects").children.length===3);
  const bad={...doc,layers:[[999,...doc.layers[0].slice(1)]]};
  await page.setInputFiles("#open-file",{name:"broken.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(bad))});
  await page.waitForFunction(()=>document.querySelector("#message").textContent.includes("supported range"));
  assert.equal(await page.locator("#objects>div").count(),3);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("Studio, game compilation, undo, portable assets, WAV/PNG/GLB/OIL/HTML and project round trips passed");
}

async function checkPortableGame(doc){
  const game="dist/game.html",original=readFileSync(game);
  const build=file=>execFileSync("./slick",["game",file],{stdio:"pipe"});
  try{
    build(out+"/garden.slick.json");
    const packed=readFileSync(game);
    writeFileSync(out+"/garden.html",packed);
    for(const bad of ["{",{...doc,version:99},{...doc,script:"fn bad("}]){
      writeFileSync(out+"/invalid.slick.json",typeof bad==="string"?bad:JSON.stringify(bad));
      assert.throws(()=>build(out+"/invalid.slick.json"));
      assert.deepEqual(readFileSync(game),packed,"a failed build replaced the last good game");
    }
  }finally{writeFileSync(game,original);}
  const page=await browser.newPage({viewport:{width:1024,height:720}});
  const errors=trackErrors(page);
  await page.goto(url(out+"/garden.html"));
  await page.waitForSelector("body.standalone.testing");
  await page.waitForSelector("#background-view:not([hidden])");
  const data=JSON.parse(await page.textContent("#game-data"));
  assert.deepEqual(data.project,{...doc,script:""},"portable assets or scene changed when packaging");
  assert.equal(await page.title(),doc.name);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function mobile(){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=trackErrors(page);
  await page.goto(url());
  await page.waitForSelector("#touch:not([hidden])");
  await page.tap("#hop");
  await page.waitForTimeout(190);
  await page.tap("#pause");
  await page.waitForSelector("#shade:not([hidden])");
  await page.tap("#continue");
  await page.tap("#sprint");
  await page.tap('nav [data-mode="3"]');
  await page.waitForFunction(()=>document.body.dataset.mode==="3");
  await page.tap('nav [data-mode="studio"]');
  await page.waitForFunction(()=>document.querySelector("#library")?.children.length>0);
  for(const [width,height] of [[390,844],[320,610],[844,390],[820,692],[1024,768]]){
    await page.setViewportSize({width,height});
    const compact=width<=800||height<=480;
    if(compact)await page.click('#panel-tabs [data-panel="browser"]');
    await menu(page,"project");
    await dismiss(page);
    if(compact)await page.click('#panel-tabs [data-panel="inspector"]');
    const roleMenu=await menu(page,"role");
    if(width===844){
      // Scroll the trigger just behind the toolbar. It is inside the window
      // rectangle yet clipped by the Inspector's own scrolling region.
      await page.evaluate(()=>{
        const inspector=document.querySelector("#inspector");
        inspector.scrollTop+=document.querySelector("#role").getBoundingClientRect().bottom-inspector.getBoundingClientRect().top+2;
      });
      await roleMenu.waitFor({state:"hidden"});
      assert.equal(await page.getAttribute("#role","aria-expanded"),"false");
      await menu(page,"role");
    }
    await dismiss(page);
    await menu(page,"backdrop");
    await dismiss(page);
    await menu(page,"sound-list");
    if(width===390||width===844)await snapshot(page,"sound-menu-"+width);
    await dismiss(page);
    const exportMenu=await menu(page,"export");
    if(width===390){
      const limits=await exportMenu.evaluate(el=>{
        el.style.setProperty("--safe-right","52px");
        Object.defineProperty(visualViewport,"height",{value:340,configurable:true});
        visualViewport.dispatchEvent(new Event("resize"));
        const bounds=el.getBoundingClientRect();
        el.style.removeProperty("--safe-right");
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event("resize"));
        return [bounds.right,bounds.bottom];
      });
      assert.ok(limits[0]<=width-62 && limits[1]<=330,"menu exceeds the unobscured viewport");
    }
    await dismiss(page);
    const gap=await page.evaluate(()=>document.querySelector("#files").getBoundingClientRect().left-document.querySelector("nav").getBoundingClientRect().right);
    assert.ok(gap>=0,"Overlapping toolbar at "+width+" pixels ("+gap+")");
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("Touch and custom dropdowns passed across portrait, landscape and desktop widths");
}
try{await demos();await editor();await mobile();}finally{await browser.close();}
