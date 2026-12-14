// Isolate compiled projects from the document and the editor's memory.
// This worker has no game-specific logic and installs no Wasm imports.
let game,words;
const encoder=new TextEncoder();
function gameModule(bytes){
  const module=new WebAssembly.Module(bytes);
  if(WebAssembly.Module.imports(module).length)throw new Error("Game scripts must be self-contained.");
  return module;
}
function build({compiler,kit,source}){
  const bytes=Uint8Array.from(atob(compiler),c=>c.charCodeAt(0));
  const compilerModule=new WebAssembly.Module(bytes);
  const start=performance.now();
  try {
    const data=compile(compilerModule,encoder.encode(kit+source+"\n"));
    return {module:gameModule(data),bytes:data,size:data.length,ms:performance.now()-start};
  } catch(error) {
    if(error.offset===undefined)throw error;
    const index=error.offset-encoder.encode(kit).length;
    const before=new TextDecoder().decode(encoder.encode(source).subarray(0,Math.max(0,index)));
    const lines=before.split("\n");
    const where=index>=0?"Line "+lines.length+", column "+(lines.at(-1).length+1):"Check the on_start and on_step definitions";
    throw new Error(where+" · "+error.message.replace(/ \d+$/,""));
  }
}
self.onmessage=({data})=>{
  try {
    if(data.type==="build"||data.type==="load"){
      const {module,size,ms,bytes}=data.type==="build"?build(data):
        {module:gameModule(Uint8Array.from(atob(data.compiled),c=>c.charCodeAt(0)))};
      if(data.check){
        if(data.emit)self.postMessage({size,ms,bytes},[bytes.buffer]);
        else self.postMessage({size,ms});
        return;
      }
      game=new WebAssembly.Instance(module).exports;
      words=new BigUint64Array(game.memory.buffer,131072);
      words.set(data.stage,4096);
      words.set(data.catalog,6144);
      words[134]=BigInt(data.catalog.length/5);
      words[0]=1n;
    } else {
      words[0]=2n;
      words.set(data.input.map(n=>BigInt(n)),1);
    }
    game.main();
    const stage=words.slice(4096,5064);
    const sounds=Array.from(words.subarray(256,256+Math.min(32,Number(words[40]))),Number);
    const info=[34,80,81,82,83,67,68].map(i=>Number(words[i]&0x7fffffffn));
    self.postMessage({stage,sounds,info},[stage.buffer]);
  } catch(error){self.postMessage({error:error.message});}
};
