// Browser bindings for the self-hosted OIL compiler and the game worker.
let workerURL;
function worker(){
  const compilerHost=typeof STUDIO_TOOLS==="undefined"?"":STUDIO_TOOLS.compilerHost;
  workerURL??=URL.createObjectURL(new Blob([compilerHost,"\n",SLICK.worker],{type:"text/javascript"}));
  return new Worker(workerURL);
}
function build(source) {
  return {type:"build",compiler:STUDIO_TOOLS.compiler,kit:STUDIO_TOOLS.kit,source};
}
export function checkScript(source,emit=false) {
  return new Promise((resolve,reject)=>{
    const w=worker();
    const done=(result,error)=>{
      clearTimeout(timeout);
      w.terminate();
      if(error)reject(new Error(error));else resolve(result);
    };
    const timeout=setTimeout(()=>done(null,"OIL compiler timed out."),6000);
    w.onmessage=({data})=>done(data,data.error);
    w.onerror=e=>done(null,e.message || "Compiler unavailable.");
    w.postMessage({...build(source),check:true,emit});
  });
}
export class PlaySession {
  elapsed=0;
  busy=false;
  paused=false;
  result=0;
  points=0;
  constructor(source,oil,update,fail,compiled) {
    this.oil=oil;
    this.worker=worker();
    this.fail=fail;
    this.worker.onmessage=({data})=>{
      clearTimeout(this.timeout);
      this.busy=false;
      if(data.error){fail(data.error);return;}
      const [tick,points,result,focus,extent,yaw,pitch]=data.info;
      const firstLayers=oil.read(4096)===0 && data.stage[0]>0n;
      oil.words.set(data.stage,5120);
      oil.call(26,tick,focus,extent,yaw,pitch);
      if(oil.read(133)){fail("Game logic produced an invalid scene or transform.");return;}
      this.points=points;
      this.result=result;
      update(data.sounds,firstLayers);
    };
    this.worker.onerror=e=>fail(e.message || "Game worker unavailable.");
    const request=compiled?{type:"load",compiled}:build(source);
    this.send({...request,stage:oil.words.slice(4096,5064),catalog:oil.words.slice(6144,6144+5*oil.read(134))},6000);
  }
  send(data,limit){
    this.busy=true;
    this.timeout=setTimeout(()=>this.fail("Game script exceeded its time limit."),limit);
    this.worker.postMessage(data);
  }
  frame(ms,controls){
    if(this.paused || this.result)return;
    this.elapsed=Math.min(150,this.elapsed+ms);
    if(this.busy || this.elapsed<=0)return;
    this.send({type:"frame",input:[Math.round(this.elapsed*1e6),...controls.sample()]},2000);
    this.elapsed=0;
  }
  stop(){
    clearTimeout(this.timeout);
    this.worker.terminate();
  }
}
