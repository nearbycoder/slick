import { checkScript, PlaySession } from "./play.js";
import { Projects, projectData, projectID, stageDocument, makeProject, roles } from "./projects.js";
import { addFiles, decodeAssets, sourceBytes, dataURL } from "./assets.js";
import { Dropdown } from "./dropdown.js";
import { Oil, field, fit, $ } from "./runtime.js";
import { CanvasRenderer } from "./canvas.js";
import { SpatialRenderer } from "./webgl.js";
import { sampleRate, waveFile } from "./audio.js";
import { icon, fillIcons } from "./icons.js";
import { glb } from "./gltf.js";

// Capture the unmodified app once, before any project data enters the DOM.
const standalone=JSON.parse(document.querySelector("#game-data").textContent);
if(standalone)standalone.project=projectData(standalone.project);
const pageSource=standalone?null:"<!doctype html>\n"+
  [...document.querySelectorAll("#studio-tools,[data-install]")].reduce(
    (html,el)=>html.replace(el.outerHTML,""), document.documentElement.outerHTML);
const meta = { count:4096, selected:4097, dim:4098, angle:4099, power:4100, undo:128, redo:129, yaw:130, elevation:131, zoom:132, error:133 };
const all = s => [...document.querySelectorAll(s)];
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const deg = angle => (Math.round(angle)%360+360)%360;
const layer = i => 4104 + (i-1)*10;
const toolButton = (id,glyph,label,text="") => `<button id="${id}" aria-label="${label}" title="${label}">${icon(glyph)}${text ? "<span>"+text+"</span>" : ""}</button>`;
const props = [
  ["Position",1,-20,20,.1],
  ["Rotation",4,-360,360,5]
];

function workshopMarkup() {
  return `
   <div id="files">
    ${toolButton("open-scene","open","Open scene","Open")}
    ${toolButton("save-scene","download","Save scene","Save")}
    <input id="open-file" type="file" accept=".json,application/json" hidden>
    <button id="export" class="bright">${icon("camera")}Export${icon("down")}</button>
   </div>
   <div id="bench">
    <aside id="browser" class="panel">
      <div id="project-controls">
        <button id="project" class="drop-trigger"></button>
        <div>${toolButton("new-game","plus","New project","New")}${toolButton("edit-code","code","Edit OIL","OIL")}${toolButton("test-game","play","Play project","Play")}</div>
      </div>
      <div class="section-title"><h2>Library</h2><span id="asset-count"></span></div>
      <button id="import-assets">${icon("plus")}Import assets</button>
      <input type="file" id="asset-files" accept="image/*,audio/*,.glb,.gltf,.obj,.oil" hidden multiple>
      <div id="library"></div>
      <div class="section-title"><h2>Scene</h2><span id="layer-count">1</span></div>
      <div id="objects"></div>
    </aside>
    <section id="viewport">
      <canvas id="background-view" aria-hidden="true" hidden></canvas>
      <canvas id="flat-view" aria-label="Sprite preview" hidden></canvas>
      <canvas id="model-view" aria-label="Model preview"></canvas>
      <div id="view-tools">
        <div class="toolbox"><button data-dim="2">${icon("flat")}2D</button><button data-dim="3">${icon("cube")}3D</button></div>
        <div class="toolbox">${toolButton("undo","undo","Undo (Ctrl or Cmd + Z)")}${toolButton("redo","redo","Redo (Shift + Ctrl or Cmd + Z)")}</div>
        <div class="toolbox right">${toolButton("grid","grid","Toggle grid")}${toolButton("frame","center","Frame all (F)")}</div>
      </div>
      <div id="game-bar" hidden>
        <strong id="game-title"></strong>
        <output id="game-points"></output>
        ${toolButton("project-volume","volume","Toggle sound")}
        ${toolButton("project-retry","restart","Restart (R)")}
        ${toolButton("project-pause","pause","Pause (P)")}
        ${toolButton("project-stop","close","Stop (Esc)","Stop")}
      </div>
      <div id="end-game" hidden><h2></h2><button class="bright" id="game-continue">Play again</button></div>
      <div id="view-label"></div>
      <div id="compass"><button data-angle="90" class="x-axis">X</button><button data-angle="top" class="y-axis">Y</button><button data-angle="0" class="z-axis">Z</button></div>
      <div id="playback" class="toolbox">
        ${toolButton("animate","pause","Toggle animation")}
        ${toolButton("spin","restart","Turntable")}
        <span id="frame-number"></span>
      </div>
      <div id="zoom" class="toolbox">
        <button id="zoom-out" aria-label="Zoom out">−</button>
        <span id="zoom-value"></span>
        <button id="zoom-in" aria-label="Zoom in">+</button>
      </div>
      <div id="studio-footer"></div>
    </section>
    <aside id="inspector" class="panel">
      <div class="section-title"><h2>Inspector</h2><div>
        ${toolButton("duplicate","copy","Duplicate selection")}
        ${toolButton("delete","trash","Delete selection")}
      </div></div>
      <div id="props">
        <strong id="object-name"></strong>
        <button id="role" class="drop-trigger"></button>
        ${props.map(([name,start,min,max,step]) =>
          `<div class="input-title">${name}<span>${start === 1 ? "m" : "deg"}</span></div>
           <div class="vector">${["X","Y","Z"].map((axis,j) => `<label class="axis-${axis}">${axis}<input type="number" inputmode="decimal" data-field="${start+j}" aria-label="${name} ${axis}" min="${min}" max="${max}" step="${step}"></label>`).join("")}</div>`).join("")}
        <div class="input-title">Scale<output id="size-out"></output></div>
        <input id="size" type="range" min="100" max="5000" step="10" aria-label="Scale">
        <button id="reset-object">${icon("restart")}Reset transform</button>
      </div>
      <div id="lighting">
        <div class="section-title"><h2>Lighting</h2></div>
        <div class="pad">
          <div class="input-title">Direction<output id="angle-out"></output></div>
          <input id="angle" type="range" min="0" max="359" aria-label="Light direction">
          <div class="input-title">Intensity<output id="power-out"></output></div>
          <input id="power" type="range" min="0" max="2000" step="10" aria-label="Light intensity">
        </div>
      </div>
      <div class="section-title"><h2>Game background</h2></div>
      <div class="pad"><button id="backdrop" class="drop-trigger"></button></div>
      <div class="section-title"><h2>Audio</h2><span id="audio-count"></span></div>
      <div class="pad" id="audition">
       <button id="sound-list" class="drop-trigger"></button>
       ${toolButton("preview-audio","play","Preview sound","Listen")}
       ${toolButton("wav","download","Export WAV","WAV")}
      </div>
    </aside>
    <dialog id="new-dialog" class="studio-dialog">
      <form id="new-form">
        <h2>New project</h2>
        <label>Game name<input id="game-name" type="text" placeholder="Untitled game" maxlength="80"></label>
        <div class="switch"><button type="button" data-newdim="2" aria-pressed="true">2D</button><button type="button" data-newdim="3" aria-pressed="false">3D</button></div>
        <div class="dialog-actions"><button id="new-cancel" type="button">Cancel</button><button class="bright" type="submit">Create project</button></div>
      </form>
    </dialog>
    <dialog id="script-dialog" class="studio-dialog">
      <div class="dialog-title"><h2>Game logic</h2><span>OIL 0.4.1</span></div>
      <textarea id="oil-source" aria-label="Game logic in OIL" spellcheck="false" autocorrect="off" autocapitalize="off"></textarea>
      <div id="script-status" role="status"></div>
      <div class="dialog-actions"><button id="script-close">Cancel</button><button id="script-check">Check</button><button id="script-save" class="bright">Save OIL</button></div>
    </dialog>
    <div id="panel-tabs"><button data-panel="browser">${icon("studio")}Library</button><button data-panel="viewport">${icon("cube")}View</button><button data-panel="inspector">${icon("move")}Edit</button></div>
   </div>`;
}

function downmix(buffer){
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const joined=new Int16Array(buffer.length);
  for(let i=0;i<buffer.length;i++){
    let v=0;
    for(const source of channels)v+=source[i];
    joined[i]=Math.round(32767*clamp(v/channels.length,-1,1));
  }
  return joined;
}

async function download(name, data, type) {
  const blob = new Blob([data],{type});
  if (window.webkit?.messageHandlers?.save || window.SlickAndroid?.save) {
    const reader = new FileReader();
    const result = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    if (window.SlickAndroid?.save) window.SlickAndroid.save(name, result);
    else window.webkit.messageHandlers.save.postMessage({name, data:result});
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export class Editor {
  renderer = null;
  refit = true;
  play = true;
  spin = false;
  grid = true;
  active = false;
  turn = 0;
  drag = null;
  panel = "viewport";
  constructor(module,art,mixer,message,controls) {
    this.controls=controls;
    this.mixer=mixer;
    this.message=message;
    this.module=module;
    this.art=art;
    this.projects=new Projects(standalone?[standalone.project]:STUDIO_TOOLS.projects);
    this.host=$("#workshop");
    this.host.innerHTML=workshopMarkup();
    fillIcons(this.host);
    this.flat=new CanvasRenderer($("#flat-view"),art);
    this.background=new CanvasRenderer($("#background-view"),art);
    this.events();
    this.showPanel("viewport");
    if(standalone){
      document.title=standalone.project.name;
      document.body.classList.add("standalone");
      this.ready=this.load(standalone.project).then(()=>this.test()).catch(e=>this.message(e.message));
      return;
    }
    this.ready=this.projects.restore().then(doc=>this.load(doc)).catch(error=>{
      this.message("Saved project unavailable. "+error.message);
      return this.load(projectData(STUDIO_TOOLS.projects[0]));
    });
  }
  async load(doc) {
    Dropdown.close();
    const current=this.loading=Symbol();
    const oil=new Oil(this.module);
    stageDocument(oil,doc);
    const files=await decodeAssets(doc);
    if(this.loading!==current)return;
    if([...files.values()].some(mesh=>!mesh.image)){
      this.files=files;
      this.setup3D();
      this.renderer.useAssets(files);
      this.thumbnails(oil,doc,files);
    }
    this.oil=oil;
    this.project=doc;
    this.grid=true;
    this.files=files;
    this.flat.files=files;
    this.background.files=files;
    if(this.renderer && this.renderer.files!==files)this.renderer.useAssets(files);
    this.stopListening();
    this.createLibrary();
    this.refit=true;
    this.spin=false;
    this.play=true;
    this.save();
    this.projectPicker.setItems([...this.projects.docs.values()].map(p=>({name:p.name,value:p.id,icon:p.dimension===3?"cube":"flat"})),doc.id);
    this.backdropPicker.setItems([
      {name:"Midnight",value:0,icon:"flat"},
      {name:"Starfield",value:1,icon:"flat"},
      {name:"Daylight",value:2,icon:"flat"},
      ...doc.assets.flatMap((a,i)=>a.type==="image" ? [{name:a.name,value:i+3,group:"Images",icon:"camera"}] : [])
    ],doc.backdrop??0);
    this.soundPicker.setItems(doc.audio.map((s,i)=>({name:s.name,value:i+1,group:!s.synth?"Imported":s.synth<10?"Effects":s.synth<18?"Notes":"Music",icon:s.synth<10?"wave":"note"})),1);
    $("#audio-count").textContent=doc.audio.length;
    $("#audition").hidden=!doc.audio.length;
    this.refresh();
  }
  assetName(i) {return this.project.assets[i-1]?.name || "Scene";}
  get dim() {return this.oil.read(meta.dim);}
  get index() {return this.oil.read(meta.selected);}
  get selected() {return layer(this.index);}
  get size() {return this.oil.read(meta.count);}
  get current() {return this.dim===3 ? $("#model-view") : this.flat.canvas;}
  createLibrary() {
    $("#library").replaceChildren();
    $("#asset-count").textContent=this.project.assets.length;
    this.project.assets.forEach((asset,idx)=>{
      const id=idx+1;
      const el=document.createElement("button");
      el.title="Add "+asset.name;
      el.setAttribute("aria-label",el.title);
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=164;
      const flat=new CanvasRenderer(canvas,this.art);
      flat.files=this.files;
      const y=(asset.top?-1:1)*asset.height/2;
      const height=Math.max(asset.width,asset.height)*1.2;
      this.oil.call(24,id);
      flat.render(this.oil,{x:asset.center||0,y,height});
      const name=document.createElement("span");
      name.textContent=asset.name;
      el.append(canvas,name);
      el.onclick=()=>{this.edit(12,id);this.refit=true;this.showPanel("viewport");};
      $("#library").append(el);
    });
  }
  thumbnails(oil,doc,files) {
    const c=this.renderer.canvas;
    c.width=c.height=384;
    for(const [id,mesh] of files){
      if(mesh.image)continue;
      oil.call(10,3,id);
      oil.call(20,18,13,705);
      oil.call(11,0,1000,1);
      this.renderer.paint(oil,false);
      const image=document.createElement("canvas");
      image.width=image.height=c.width;
      image.getContext("2d").drawImage(c,0,0);
      mesh.image=image;
    }
    stageDocument(oil,doc);
  }
  setup3D() {
    if (this.renderer) return;
    this.renderer = new SpatialRenderer($("#model-view"),true);
    this.renderer.useAssets(this.files);
  }
  showPanel(panel) {
    this.panel=panel;
    this.host.dataset.panel=panel;
    for (const b of all("#panel-tabs button")) b.setAttribute("aria-pressed",String(b.dataset.panel===panel));
  }
  start() {this.active=true;this.refit=true;if(this.oil)this.refresh();}
  stop() {this.endTest();this.active=false;this.stopListening();this.drag=null;Dropdown.close();}
  drawBackground(aspect) {
    const id=this.oil.read(4101), canvas=this.background.canvas;
    canvas.hidden=id===0;
    if(!id)return;
    const step=id>2?0:Math.floor(this.oil.read(field.tick)/4);
    if(!fit(canvas,1.25) && this.lastSky===id && this.skyFrame===step)return;
    this.oil.call(29,aspect);
    this.background.render(this.oil,{x:0,y:0,height:10000});
    this.lastSky=id;
    this.skyFrame=step;
  }
  frame(ms) {
    if(!this.oil)return;
    if(this.session) {
      this.controls.poll();
      if(!this.session)return;
      this.session.frame(ms,this.controls);
      $("#touch").hidden=!this.controls.touch || this.session.paused || !!this.session.result;
    }
    const canvas=this.current;
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if (canvas.clientWidth!==this.width || canvas.clientHeight!==this.height) {
      this.width=canvas.clientWidth;
      this.height=canvas.clientHeight;
      this.refit=true;
    }
    if (!this.session && this.spin && this.dim===3) {
      this.turn+=ms*.028;
      if (this.turn>=1) { this.orbit(this.oil.read(meta.yaw)+Math.floor(this.turn)); this.turn%=1; }
    }
    const aspect=Math.round(1000*this.width/this.height);
    if(this.session)this.drawBackground(aspect);
    this.oil.call(11, this.play && !this.session ? Math.round(ms*1e6) : 0, aspect, +this.refit);
    this.refit=false;
    const counter=String(this.oil.read(field.tick)%3600).padStart(4,"0");
    if ($("#frame-number").textContent!==counter) $("#frame-number").textContent=counter;
    if (this.dim===2) {
      fit(canvas);
      this.flat.render(this.oil);
      const u=this.height/this.oil.read(field.height);
      const s=u*500;
      const x=this.width/2+(50000-this.oil.read(field.eye))*u;
      const y=this.height/2+(this.oil.read(field.eye+1)-50000)*u;
      canvas.style.backgroundSize=s+"px "+s+"px";
      canvas.style.backgroundPosition=x+"px "+y+"px";
    } else {
      const r=this.renderer;
      r.size();
      r.paint(this.oil,this.session?!this.oil.read(4101):this.grid);
    }
  }
  orbit(yaw, pitch=this.oil.read(meta.elevation), zoom=this.oil.read(meta.zoom)) {
    this.oil.call(20,deg(yaw),clamp(Math.round(pitch),0,85),clamp(Math.round(zoom),220,4000));
    this.updateView();
  }
  updateView() {
    $("#zoom-value").textContent=Math.round(100000/this.oil.read(meta.zoom))+"%";
    $("#grid").setAttribute("aria-pressed",String(this.grid));
    $("#flat-view").classList.toggle("show-grid",this.grid);
    $("#spin").setAttribute("aria-pressed",String(this.spin));
    $("#animate").innerHTML=icon(this.play ? "pause" : "play");
    if (this.dim===3) {
      this.oil.call(27);
      all("#compass button").forEach((button,i)=>{
        const x=this.oil.read(136+2*i)/1000,y=this.oil.read(137+2*i)/1000;
        button.style.transform=`translate(${x*32}px,${y*32}px)`;
      });
    }
  }
  refresh() {
    if (this.dim===3) {
      try { this.setup3D(); }
      catch (e) {
        console.error(e);
        this.message("Studio needs WebGL 2 for 3D. Opening the 2D view.");
        this.oil.call(21,2);
      }
    }
    const space=this.dim===3;
    $("#flat-view").hidden=space;
    $("#model-view").hidden=!space;
    $("#lighting").hidden=$("#compass").hidden=$("#spin").hidden=!space;
    $("#view-label").textContent=space ? "Perspective" : "Orthographic";
    $("#studio-footer").textContent=space ? "Drag a model to move  ·  Drag the background to orbit  ·  Scroll to zoom" : "Drag to move  ·  Scroll to zoom";
    for (const el of all("[data-dim]")) el.setAttribute("aria-pressed",String(+el.dataset.dim===this.dim));
    $("#undo").disabled=!this.oil.read(meta.undo);
    $("#redo").disabled=this.oil.read(meta.undo)===this.oil.read(meta.redo);
    $("#props").hidden=!this.size;
    $("#duplicate").disabled=!this.size || this.size===96;
    $("#delete").disabled=!this.size;
    $("#layer-count").textContent=this.size+" / 96";
    $("#objects").replaceChildren();
    if (!this.size) $("#objects").textContent="Add an asset or press Play to run the OIL script.";
    let visible=false;
    for (let i=1;i<=this.size;i++) {
      const row=document.createElement("div");
      const hidden=this.oil.read(layer(i)+8);
      if (!hidden) visible=true;
      const name=this.assetName(this.oil.read(layer(i)));
      row.className=i===this.index ? "selected" : "";
      const pick=document.createElement("button");
      const label=document.createElement("span");
      label.textContent=name;
      pick.innerHTML=icon(space?"cube":"flat");
      pick.append(label);
      pick.insertAdjacentHTML("beforeend",`<small>${String(i).padStart(2,"0")}</small>`);
      pick.onclick=()=>{this.edit(13,i);this.showPanel("inspector");};
      const eye=document.createElement("button");
      eye.innerHTML=icon("eye");
      eye.setAttribute("aria-label",(hidden?"Show ":"Hide ")+name);
      eye.setAttribute("aria-pressed",String(!hidden));
      eye.onclick=()=>{this.oil.call(13,i);this.edit(14,8,1-hidden,1);};
      row.append(pick,eye);
      $("#objects").append(row);
    }
    for (const b of all("[data-format]")) {
      b.disabled=!visible && ["png","glb"].includes(b.dataset.format);
      b.hidden=b.dataset.format==="glb"&&!space;
    }
    const name=this.assetName(this.oil.read(this.selected));
    $("#object-name").textContent=name;
    this.rolePicker.setValue(this.oil.read(this.selected+9));
    this.backdropPicker.setValue(this.oil.read(4101));
    for (const el of all("#props input[data-field]")) {
      const f=+el.dataset.field;
      const value=this.oil.read(this.selected+f);
      el.value=f<=3 ? (value-50000)/1000 : (value>180?value-360:value);
      el.disabled=!space && [3,4,5].includes(f);
    }
    $("#size").value=this.size ? this.oil.read(this.selected+7) : 1000;
    $("#angle").value=this.oil.read(meta.angle);
    $("#power").value=this.oil.read(meta.power);
    this.showSliders();
    this.updateView();
  }
  showSliders() {
    $("#size-out").textContent=(+$("#size").value/1000).toFixed(2)+"×";
    $("#angle-out").textContent=$("#angle").value+"°";
    $("#power-out").textContent=+$("#power").value/10+"%";
  }
  edit(code,...args) {
    this.oil.call(code,...args);
    if (this.oil.read(meta.error)) {this.message("A scene holds up to 96 objects.");return;}
    if ([12,15,16,17,18,19,21,23].includes(code)) this.refit=true;
    this.refresh();
    this.save();
  }
  document() {
    return {
      ...this.project,dimension:this.dim,selected:this.index,backdrop:this.oil.read(4101),
      light:[this.oil.read(meta.angle),this.oil.read(meta.power)],
      layers:Array.from({length:this.size},(_,i)=>Array.from({length:10},(_,j)=>this.oil.read(layer(i+1)+j)))
    };
  }
  save() {
    if(standalone || this.session)return;
    this.projects.remember(this.document())?.catch(()=>this.message("Local storage is full. Use Save to keep this project."));
  }
  async export(format) {
    Dropdown.close();
    const name=this.size===1 ? this.assetName(this.oil.read(this.selected)).toLowerCase().replace(/[^a-z0-9_-]+/g,"-") : "slick-scene";
    const doc=this.document();
    const projectName=doc.name.replace(/[^A-Za-z0-9_-]+/g,"-");
    try {
      if (format==="script") return await download(projectName+".oil",doc.script,"text/plain");
      if (format==="html"){
        const {bytes}=await checkScript(doc.script,true);
        const compiled=await dataURL(new Blob([bytes],{type:"application/wasm"}));
        const data=JSON.stringify({project:{...doc,script:""},wasm:compiled.split(",")[1]}).replaceAll("<","\\u003c");
        const marker=$("#game-data").outerHTML;
        if(!pageSource.includes(marker))throw new Error("Missing game template.");
        const page=pageSource.replace(marker,()=>marker.replace("null",()=>data));
        return await download(projectName+".html",page,"text/html");
      }
      if (format==="json") return await download(projectName+".slick.json",JSON.stringify(doc,null,2),"application/json");
      if (format==="oil") {
        const rows=doc.layers.filter(row=>!row[8]).map(row=>"    place_asset("+row.slice(0,8).join(", ")+")");
        const src=["// Slick Studio. Coordinates in millimetres, angles in degrees.",
          "fn studio_scene() -> unit needs { native } {",
          ["    set(DIMENSION, "+this.dim+")",...rows].join(";\n"),"}",""].join("\n");
        return await download(name+".oil",src,"text/plain");
      }
      this.frame(0);
      if (format==="glb") return await download(name+".glb",glb(this.oil,this.project.assets,this.files),"model/gltf-binary");
      const c=this.current;
      const oldSize=[c.width,c.height];
      const ratio=2048/Math.max(c.width,c.height);
      const width=Math.round(c.width*ratio),height=Math.round(c.height*ratio);
      let blob;
      try {
        if (this.dim===2) {
          c.width=width;c.height=height;
          this.flat.render(this.oil);
        } else {
          c.width=width;c.height=height;
          this.renderer.paint(this.oil,false);
        }
        blob=new Promise((resolve,reject)=>c.toBlob(data=>data?resolve(data):reject(new Error("Image export failed")),"image/png"));
      } finally {
        [c.width,c.height]=oldSize;
        this.frame(0);
      }
      await download(name+".png",await blob,"image/png");
    } catch (error) { this.message("Export failed. "+error.message); }
  }
  stopListening() {
    this.mixer.stopPreview();
    $("#preview-audio").innerHTML=icon("play")+"<span>Listen</span>";
  }
  async buffer(id) {
    const sound=this.project.audio[id-1];
    if(!sound)throw new Error("Choose a sound first.");
    if(sound.synth)return sound.synth;
    if(!this.decoded)this.decoded=new WeakMap();
    if(!this.decoded.has(sound)) {
      const audio=new OfflineAudioContext(1,1,sampleRate);
      const buffer=await audio.decodeAudioData(sourceBytes(sound.data).buffer);
      this.decoded.set(sound,buffer);
    }
    return this.decoded.get(sound);
  }
  async listen() {
    if (this.mixer.previewing) {this.stopListening();return;}
    if (this.mixer.muted) $("#sound").click();
    this.mixer.unlock();
    try {
      const current=this.soundPicker.value;
      const buffer=await this.buffer(current);
      if(current!==this.soundPicker.value || !this.active)return;
      this.mixer.preview(buffer);
    } catch {this.message("This device couldn’t decode the selected sound.");return;}
    if (!this.mixer.previewing) return;
    const play=this.mixer.previewing;
    $("#preview-audio").innerHTML=icon("pause")+"<span>Stop</span>";
    play.source.onended=()=>{if(this.mixer.previewing===play)this.stopListening();};
  }
  test(){
    if(this.session)this.endTest();
    const oil=new Oil(this.module);
    stageDocument(oil,this.document());
    this.previous=this.oil;
    this.oil=oil;
    this.controls.clear();
    this.stopListening();
    this.showPanel("viewport");
    document.body.classList.add("testing");
    $("#viewport").append($("#touch"));
    $("#game-title").textContent=this.project.name;
    $("#game-bar").hidden=false;
    $("#project-stop").hidden=!!standalone;
    $("#center").hidden=this.dim!==3;
    this.flat.canvas.classList.remove("show-grid");
    this.lastSky=null;
    this.width=this.current.clientWidth;
    this.height=this.current.clientHeight;
    this.refit=false;
    oil.call(11,0,Math.round(1000*this.width/Math.max(1,this.height)),1);
    const fail=text=>{
      this.endTest();
      if(standalone){this.message(text);return;}
      $("#edit-code").click();
      this.codeStatus(text,true);
    };
    try{
      this.session=new PlaySession(this.project.script,oil,async (sounds,firstLayers)=>{
        if(firstLayers)this.refit=true;
        this.playHUD();
        for(const id of sounds)if(this.project.audio[id-1]){
          try{const buffer=await this.buffer(id);if(this.oil===oil)this.mixer.play(buffer);}
          catch{this.message("A sound couldn’t be decoded.");}
        }
      },fail,standalone?.wasm);
      this.playHUD();
    }catch(e){fail(e.message);}
  }
  playHUD(){
    const {points,result,paused}=this.session;
    const label="Score  "+points;
    if($("#game-points").textContent!==label)$("#game-points").textContent=label;
    const state=paused?"Paused":result===1?"You win!":result?"Try again":"";
    if(this.hud===state)return;
    this.hud=state;
    $("#end-game").hidden=!state;
    $("#end-game h2").textContent=state;
    $("#game-continue").textContent=paused?"Resume":"Play again";
    $("#project-pause").innerHTML=icon(paused?"play":"pause");
    $("#project-pause").disabled=!!result;
    $("#project-volume").innerHTML=icon(this.mixer.muted?"mute":"volume");
  }
  pauseTest(){
    if(!this.session || this.session.result)return;
    this.session.paused=!this.session.paused;
    this.controls.clear();
    this.playHUD();
  }
  resumeTest(){
    if(this.session?.result)this.test();
    else this.pauseTest();
  }
  endTest(){
    if(!this.previous)return;
    this.session?.stop();
    this.session=null;
    this.hud=null;
    this.oil=this.previous;
    this.previous=null;
    this.controls.clear();
    document.body.classList.remove("testing");
    this.background.canvas.hidden=true;
    $("#game").append($("#touch"));
    $("#game-bar").hidden=$("#end-game").hidden=$("#touch").hidden=true;
    this.refit=true;
    this.refresh();
  }
  codeStatus(text,error=false){
    $("#script-status").classList.toggle("error",error);
    $("#script-status").textContent=text;
  }
  events() {
    $("#test-game").onclick=()=>this.test();
    $("#project-stop").onclick=()=>this.endTest();
    $("#project-pause").onclick=()=>this.pauseTest();
    $("#project-retry").onclick=()=>this.test();
    $("#game-continue").onclick=()=>this.resumeTest();
    $("#project-volume").onclick=()=>{
      $("#sound").click();
      $("#project-volume").innerHTML=icon(this.mixer.muted?"mute":"volume");
    };
    $("#script-check").onclick=async()=>{
      this.codeStatus("Compiling…");
      const source=$("#oil-source").value;
      try{
        const result=await checkScript(source);
        if(source===$("#oil-source").value)this.codeStatus("Compiled in "+result.ms.toFixed(1)+" ms · "+result.size.toLocaleString()+" bytes");
      }catch(e){this.codeStatus(e.message,true);}
    };
    $("#oil-source").oninput=()=>this.codeStatus("");
    $("#oil-source").onkeydown=e=>{
      if(e.key!=="Tab")return;
      e.preventDefault();
      const el=e.target;
      el.setRangeText("    ",el.selectionStart,el.selectionEnd,"end");
    };
    const newDialog=$("#new-dialog");
    let dimension=2;
    $("#new-game").onclick=()=>{newDialog.showModal();$("#game-name").focus();};
    $("#new-cancel").onclick=()=>newDialog.close();
    for (const el of all("[data-newdim]")) el.onclick=()=>{
      dimension=+el.dataset.newdim;
      all("[data-newdim]").forEach(b=>b.setAttribute("aria-pressed",String(b===el)));
    };
    $("#new-form").onsubmit=async e=>{
      e.preventDefault();
      const doc=makeProject($("#game-name").value,dimension,STUDIO_TOOLS.starter);
      newDialog.close();
      await this.load(doc);
      $("#game-name").value="";
      this.showPanel("browser");
    };
    $("#import-assets").onclick=()=>$("#asset-files").click();
    const loadFiles=async files=>{
      if(this.session)return;
      try {await this.load(await addFiles(files,this.document()));}
      catch(err){this.message("Import failed. "+err.message);}
    };
    $("#asset-files").onchange=e=>{loadFiles([...e.target.files]);e.target.value="";};
    this.host.ondragover=e=>{e.preventDefault();};
    this.host.ondrop=e=>{e.preventDefault();loadFiles([...e.dataTransfer.files]);};
    $("#edit-code").onclick=()=>{
      $("#oil-source").value=this.project.script;
      $("#script-status").textContent="";
      $("#script-dialog").showModal();
      $("#oil-source").setSelectionRange(0,0);
      $("#oil-source").scrollTop=0;
    };
    $("#script-close").onclick=()=>$("#script-dialog").close();
    $("#script-save").onclick=()=>{
      this.project.script=$("#oil-source").value;
      this.save();
      $("#script-dialog").close();
    };
    $("#save-scene").onclick=()=>this.export("json");
    $("#open-scene").onclick=()=>$("#open-file").click();
    $("#open-file").onchange=async e=>{
      const file=e.target.files[0];
      if (!file) return;
      try {
        const incoming=JSON.parse(await file.text());
        await this.load({...incoming,id:projectID()});
        this.showPanel("viewport");
      } catch (error) {this.message("Can't open scene. "+error.message);}
      e.target.value="";
    };
    this.exportPicker=new Dropdown($("#export"),{
      id:"export-menu",label:"Export",width:234,
      items:[
        {value:"html",format:"html",name:"Playable game",icon:"play",badge:"HTML"},
        {value:"png",format:"png",name:"Transparent image",icon:"camera",badge:"PNG"},
        {value:"glb",format:"glb",name:"3D model",icon:"cube",badge:"GLB"},
        {value:"script",format:"script",name:"Game code",icon:"code",badge:"OIL"},
        {value:"oil",format:"oil",name:"Scene in OIL",icon:"code",badge:"OIL"},
        {value:"json",format:"json",name:"Project",icon:"studio",badge:"JSON"}
      ],select:format=>this.export(format)
    });
    this.projectPicker=new Dropdown($("#project"),{label:"Project",choice:true,width:245,
      select:id=>this.load(this.projects.docs.get(id)).catch(e=>this.message(e.message))});
    this.rolePicker=new Dropdown($("#role"),{label:"Role",choice:true,
      items:roles.map((name,value)=>({name,value,icon:"cube"})),select:value=>this.edit(14,9,value,1)});
    this.backdropPicker=new Dropdown($("#backdrop"),{label:"Game background",choice:true,select:value=>this.edit(28,value)});
    this.soundPicker=new Dropdown($("#sound-list"),{
      label:"Sound",choice:true,

      select:()=>this.stopListening()
    });
    for(const el of all("#panel-tabs button")) el.onclick=()=>this.showPanel(el.dataset.panel);
    for(const el of all("[data-dim]")) el.onclick=()=>{if(+el.dataset.dim!==this.dim)this.edit(21,+el.dataset.dim);};
    for(const [key,op] of [["undo",17],["redo",18],["frame",19],["duplicate",15],["delete",16]]) {
      $("#"+key).onclick=()=>this.edit(op);
    }
    $("#grid").onclick=()=>{this.grid=!this.grid;this.updateView();};
    $("#animate").onclick=()=>{this.play=!this.play;this.updateView();};
    $("#spin").onclick=()=>{this.spin=!this.spin;this.updateView();};
    $("#zoom-in").onclick=()=>this.zoom(.84);
    $("#zoom-out").onclick=()=>this.zoom(1.19);
    for(const el of all("[data-angle]")) el.onclick=()=>{
      this.spin=false;
      this.orbit(el.dataset.angle==="top" ? 0 : +el.dataset.angle,el.dataset.angle==="top" ? 85 : 0);
    };
    for(const el of all("[data-field]")) {
      el.onchange=()=>{
        const f=+el.dataset.field;
        const value=f<=3 ? Math.round(clamp(+el.value,-20,20)*1000)+50000 : deg(+el.value);
        this.edit(14,f,value,1);
      };
      el.onkeydown=e=>{if(e.key==="Enter")el.blur();};
    }
    $("#size").oninput=e=>{this.oil.call(14,7,+e.target.value,0);this.showSliders();};
    for(const id of ["angle","power"]) $("#"+id).oninput=()=>{
      this.oil.call(25,+$("#angle").value,+$("#power").value,0);
      this.showSliders();
    };
    for(const range of all("#workshop input[type=range]")) range.onchange=()=>this.edit(22);
    $("#reset-object").onclick=()=>{
      [50000,50000,50000,0,0,0,1000].forEach((v,i)=>this.oil.call(14,i+1,v,0));
      this.refit=true;
      this.edit(22);
    };
    $("#preview-audio").onclick=()=>this.listen();

    $("#wav").onclick=async()=>{
      const id=this.soundPicker.value;
      const name=this.project.audio[id-1].name.toLowerCase().replace(/[^a-z0-9_-]+/g,"-");
      try {
        const buffer=await this.buffer(id);
        const pcm=typeof buffer==="number"?this.mixer.pcm(buffer):downmix(buffer);
        await download(name+".wav",waveFile(pcm),"audio/wav");
      }
      catch(e){this.message(e.message);}
    };
    document.addEventListener("keydown",e=>{
      if (!this.active || this.session || document.querySelector("dialog[open]") || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const mod=e.metaKey||e.ctrlKey;
      if (mod && e.code==="KeyZ") {e.preventDefault();this.edit(e.shiftKey?18:17);}
      else if (mod && e.code==="KeyD") {e.preventDefault();$("#duplicate").click();}
      else if (mod && e.code==="KeyS") {e.preventDefault();this.export("json");}
      else if (!mod && e.code==="KeyF") this.edit(19);
      else if (!mod && ["Backspace","Delete"].includes(e.code)) {e.preventDefault();$("#delete").click();}
      else if (e.key==="Escape") {Dropdown.close();this.showPanel("viewport");}
    });
    this.interaction();
  }
  zoom(factor) {this.orbit(this.oil.read(meta.yaw),this.oil.read(meta.elevation),this.oil.read(meta.zoom)*factor);}
  point(e) {
    const r=this.current.getBoundingClientRect();
    return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
  }
  hit(e) {
    const {x,y}=this.point(e);
    if (this.dim===3) return this.renderer.pick(x,y);
    for (const [i,r] of [...this.flat.bounds.entries()].reverse()) {
      const u=x*this.current.width,v=y*this.current.height;
      if (u>=r[0] && v>=r[1] && u<=r[2] && v<=r[3]) return i;
    }
    return 0;
  }
  ground(e,height) {
    const {x,y}=this.point(e);
    this.oil.call(9,Math.round(x*20000),Math.round((1-y)*20000),height,Math.round(this.width/this.height*1000));
    return this.oil.read(170)?{x:this.oil.read(171)/1000,z:this.oil.read(173)/1000}:null;
  }
  interaction() {
    const contacts=new Map();
    const distance=()=>{
      const [a,b]=contacts.values();
      return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));
    };
    let pinch=0;
    for (const canvas of [$("#flat-view"),$("#model-view")]) {
      this.controls.pointerControls(canvas);
      canvas.oncontextmenu=e=>e.preventDefault();
      canvas.addEventListener("wheel",e=>{
        if(this.session)return;
        e.preventDefault();
        this.zoom(Math.exp(clamp(e.deltaY*.0014,-.35,.35)));
      },{passive:false});
      canvas.onpointerdown=e=>{
        if(this.session)return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if (contacts.size>1) {
          if (this.drag?.moved) this.edit(22);
          this.drag=null;pinch=distance();return;
        }
        const hit=e.button===0 ? this.hit(e) : 0;
        if (hit) this.edit(13,hit);
        const positions=[1,2,3].map(f=>this.oil.read(this.selected+f));
        this.spin=false;
        this.updateView();
        this.drag={i:e.pointerId,x:e.clientX,y:e.clientY,hit,positions,
          base:this.dim===3 ? this.ground(e,positions[1]) : null,
          yaw:this.oil.read(meta.yaw),elev:this.oil.read(meta.elevation)};
      };
      canvas.onpointermove=e=>{
        if (!contacts.has(e.pointerId)) return;
        contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if (contacts.size>1) {
          const d=distance();
          this.zoom(pinch/d);pinch=d;return;
        }
        const start=this.drag;
        if (!start || start.i!==e.pointerId) return;
        const dx=e.clientX-start.x,dy=e.clientY-start.y;
        if (!start.hit) {
          if (this.dim===3) this.orbit(start.yaw-dx*.5,start.elev+dy*.4);
          return;
        }
        const [x,y,z]=start.positions;
        const move=(key,value)=>{
          const n=clamp(Math.round(value),30000,70000);
          if (n===this.oil.read(this.selected+key)) return;
          this.oil.call(14,key,n,0);
          $('[data-field="'+key+'"]').value=(n-50000)/1000;
          start.moved=true;
        };
        const factor=this.oil.read(field.height)/this.height;
        if (this.dim===2) {
          move(1,x+dx*factor);move(2,y-dy*factor);
        } else if (start.base) {
          const point=this.ground(e,y);
          if (!point) return;
          move(1,x+(point.x-start.base.x)*1000);
          move(3,z+(point.z-start.base.z)*1000);
        }
      };
      canvas.onlostpointercapture=e=>{
        contacts.delete(e.pointerId);
        if (this.drag?.i===e.pointerId) {
          if (this.drag.moved) this.edit(22);
          this.drag=null;
        }
      };
    }
  }
}
