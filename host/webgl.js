import { fit } from "./runtime.js";

// WebGL 2 bindings for Slick. All matrices, projection constants, unit
// meshes and instance ranges arrive in Oil memory, ready for GPU upload.
const shapes=1600000, vertices=1604096, indices=1804096, instances=2004096, uniforms=2210032;
const bytes=(oil,base,length)=>new Uint8Array(oil.memory.buffer,131072+8*base,length);
const vector=(oil,base,length)=>new Int32Array(oil.memory.buffer,131072+8*base,length);

export function meshData(oil) {
  oil.call(7);
  const table=[];
  for (let id=10;id<=447;id++) {
    if(id>=32 && id<426)continue;
    const p=shapes+6*id;
    table[id]=[oil.read(p),oil.read(p+1),oil.read(p+2),oil.read(p+3)];
  }
  return {table,vertices:vector(oil,vertices,oil.read(160)*8),indices:vector(oil,indices,oil.read(161))};
}

export function drawData(oil,aspect,studio,light=false) {
  oil.call(8,aspect,+studio,+light);
  const ranges=[];
  for(let kind=10;kind<oil.read(164);kind++) {
    const p=shapes+6*kind;
    const count=oil.read(p+5);
    if(count)ranges.push({kind,count,at:oil.read(p+4)});
  }
  return {ranges,records:vector(oil,instances,oil.read(162)*16),camera:vector(oil,uniforms,32)};
}

function pipeline(gl,name,depth=false) {
  const program=gl.createProgram();
  for (const type of ["vert","frag"]) {
    const shader=gl.createShader(type==="vert"?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER);
    const src=depth && type==="frag" ? "#version 300 es\nprecision highp float; in vec2 uv; uniform sampler2D art; uniform bool textured; void main() { if(textured && texture(art,uv).a<.33)discard; }" : SLICK.shaders[name+"."+type];
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(name+"."+type+" "+gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const loc = label => gl.getUniformLocation(program,label);
  gl.useProgram(program);
  gl.uniform1i(loc("sunDepth"),1);
  gl.uniform1i(loc("art"),0);
  return {program,camera:loc("camera[0]"),pass:loc("pass"),texture:loc("textured"),billboard:loc("billboard")};
}
function checkTarget(gl) {
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error("Incomplete WebGL target");
}

export class SpatialRenderer {
  constructor(canvas,studio=false) {
    this.canvas=canvas;
    this.studio=studio;
    this.mobile=matchMedia("(pointer:coarse)").matches;
    this.scale=studio?2:this.mobile?1.25:1.65;
    const gl=this.gl=canvas.getContext("webgl2",{antialias:!this.mobile,alpha:true,premultipliedAlpha:true,powerPreference:"high-performance"});
    if (!gl) throw new Error("WebGL 2 is unavailable on this device.");
    this.setup();
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.lost=true;});
    canvas.addEventListener("webglcontextrestored",()=>{
      this.setup();
      this.lost=false;
      if(this.source) this.load(this.source);
      if(this.files) this.useAssets(this.files);
    });
  }
  setup() {
    const gl=this.gl;
    this.geometry=null;
    this.models=new Map();
    this.frame={buffer:gl.createBuffer()};
    this.mesh=pipeline(gl,"mesh");
    this.depth=pipeline(gl,"mesh",true);
    this.sky=pipeline(gl,"sky");
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.DITHER);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const size=this.shadowSize=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),this.mobile?768:2048);
    this.shadow=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadow);
    this.sun=gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,this.sun);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
    for (const [k,v] of [[gl.TEXTURE_COMPARE_MODE,gl.NONE],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_MIN_FILTER,gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.sun,0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    checkTarget(gl);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
    this.white=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.white);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.vertexAttrib4f(6,1,1,1,1);
  }
  uploadGeometry(data) {
    const gl=this.gl, vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb=gl.createBuffer(), ib=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribIPointer(i,4,gl.INT,32,i*16);
    }
    for(let i=2;i<=5;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i,1);
    }
    let colors;
    if(data.colors){
      colors=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,colors);
      gl.bufferData(gl.ARRAY_BUFFER,data.colors,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(6);
      gl.vertexAttribPointer(6,4,gl.UNSIGNED_BYTE,true,0,0);
    }
    gl.bindVertexArray(null);
    return {vao,vb,ib,colors,table:data.table};
  }
  ensure(oil) { if(!this.geometry)this.geometry=this.uploadGeometry(meshData(oil)); }
  load(oil) {
    this.source=oil;
    this.ensure(oil);
    oil.call(5);
  }
  upload(oil,batch,aspect) {
    const gl=this.gl, data=drawData(oil,aspect,this.studio,this.mobile || this.scale<1);
    batch.ranges=data.ranges;
    gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.records,batch===this.fixed ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
    this.camera=data.camera;
  }
  pass(program,id) {
    const gl=this.gl;
    gl.useProgram(program.program);
    gl.uniform4iv(program.camera,this.camera);
    gl.uniform1i(program.pass,id);
  }
  batch(batch,pass,transparent=false) {
    const gl=this.gl;
    if(!batch)return;
    gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);
    for(const {kind,at,count} of batch.ranges) {
      if ((kind===19)!==transparent || (pass===1 && [19,27,29,443].includes(kind))) continue;
      const external=kind>=32 && kind<416;
      const parts=external ? this.models.get(kind-31) : null;
      if(external && !parts)continue;
      if(parts){
        for(const part of parts) this.draw(part,part.start,part.count,at,count,pass);
      } else {
        const [start,n]=this.geometry.table[kind];
        this.draw(this.geometry,start,n,at,count,pass);
      }
    }
  }
  draw(geo,first,n,at,count,pass) {
    const gl=this.gl;
    gl.bindVertexArray(geo.vao);
    for (let j=0;j<4;j++) gl.vertexAttribIPointer(j+2,4,gl.INT,64,at*64+j*16);
    const program=pass===1?this.depth:this.mesh;
    gl.bindTexture(gl.TEXTURE_2D,geo.texture || this.white);
    gl.uniform1i(program.texture,+!!geo.texture);
    gl.uniform1i(program.billboard,+!!geo.billboard);
    gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_INT,first*4,count);
  }
  useAssets(files) {
    this.files=files;
    const gl=this.gl;
    for(const parts of this.models.values()){
      const geo=parts[0];
      for(const part of parts)if(part.texture)gl.deleteTexture(part.texture);
      gl.deleteVertexArray(geo.vao);
      gl.deleteBuffer(geo.vb);
      gl.deleteBuffer(geo.ib);
      if(geo.colors)gl.deleteBuffer(geo.colors);
    }
    this.models.clear();
    const textures=new Map();
    for(const [id,data] of files){
      const geometry=this.uploadGeometry(data);
      const parts=data.parts.map(({first,count,image,billboard})=>{
        if(image && !textures.has(image)){
          const texture=gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          textures.set(image,texture);
        }
        return {...geometry,start:first,count,texture:textures.get(image),billboard};
      });
      this.models.set(id,parts);
    }
  }
  size() {
    const now=performance.now();
    const dt=now-(this.last??now);
    this.last=now;
    if(dt>54 && dt<6000)this.lag=(this.lag||0)+1;
    else this.lag=Math.max(0,(this.lag||0)-1);
    if(this.lag>=6) {
      this.scale=Math.max(.72,this.scale*.78);
      this.lag=0;
    }
    fit(this.canvas,this.scale);
  }
  paint(oil,grid=true) {
    if(this.lost)return;
    this.ensure(oil);
    const gl=this.gl, {width,height}=this.canvas;
    this.upload(oil,this.frame,Math.round(1000*width/height));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadow);
    gl.viewport(0,0,this.shadowSize,this.shadowSize);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.pass(this.depth,1);
    this.batch(this.frame,1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,width,height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    if(!this.studio||grid) {
      gl.bindVertexArray(null);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this.pass(this.sky,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    this.pass(this.mesh,0);
    this.batch(this.frame,0);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.batch(this.frame,0,true);
    gl.bindVertexArray(null);
    gl.depthMask(true);
  }
  render(oil) {
    this.size();
    oil.call(4,Math.round(this.canvas.width*1000/this.canvas.height));
    this.paint(oil);
  }
  pick(x,y) {
    const gl=this.gl,{width,height}=this.canvas;
    if(!this.frame.ranges)return 0;
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    const col=Math.min(width-1,Math.max(0,Math.floor(x*width)));
    const row=Math.min(height-1,Math.max(0,Math.floor((1-y)*height)));
    gl.scissor(col,row,1,1);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    this.pass(this.mesh,2);
    this.batch(this.frame,2);
    const pixel=new Uint8Array(4);
    gl.readPixels(col,row,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    gl.disable(gl.SCISSOR_TEST);
    return pixel[0];
  }
}
