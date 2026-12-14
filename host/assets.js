// Browser codecs. All sources are embedded so a saved project also opens offline.
const MAX_BYTES=24*1024*1024;
const MAX_VERTICES=350000;
const MAX_INDICES=1800000;
const textDecoder=new TextDecoder();
function requireValue(ok,reason) {
  if(!ok)throw new Error(reason);
}
export function sourceBytes(data) {
  const prefix=data.indexOf(",");
  requireValue(prefix>0 && prefix<128 && data.startsWith("data:") && data.slice(0,prefix).endsWith(";base64") &&
    data.length<MAX_BYTES*1.35,"Expected a local file under 24 MiB.");
  return Uint8Array.from(atob(data.slice(prefix+1)),c=>c.charCodeAt(0));
}
export function dataURL(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
async function picture(src) {
  requireValue(/^data:image\/(png|jpeg|gif|webp|svg\+xml|avif|bmp);base64,/i.test(src) && src.length<MAX_BYTES*1.35,
    "Choose a PNG, JPEG, WebP, GIF, BMP, AVIF or SVG image.");
  const img=new Image();
  img.src=src;
  await img.decode();
  requireValue(img.naturalWidth>0 && img.naturalHeight>0 && img.naturalHeight*img.naturalWidth<=16777216,
    "Use an image up to 16 megapixels.");
  return img;
}
function sprite(img) {
  return {vertices:new Int32Array([
    -50000,-50000,0,0,0,100000,0,100000, 50000,-50000,0,0,0,100000,100000,100000,
     50000,50000,0,0,0,100000,100000,0, -50000,50000,0,0,0,100000,0,0
  ]),indices:new Uint32Array([0,1,2,0,2,3]),image:img,
  parts:[{first:0,count:6,image:img,billboard:true}]};
}

// Convert file-format coordinates to the packed, normalized Slick vertex format.
class Geometry {
  values=[];
  indices=[];
  colors=[];
  parts=[];
  min=[Infinity,Infinity,Infinity];
  max=[-Infinity,-Infinity,-Infinity];
  vertex(p,n,uv,color) {
    const i=this.values.length/8;
    requireValue(i<MAX_VERTICES,"Mesh exceeds 350,000 vertices.");
    for(let j=0;j<3;j++){
      this.min[j]=Math.min(this.min[j],p[j]);
      this.max[j]=Math.max(this.max[j],p[j]);
    }
    this.values.push(p[0],p[1],p[2],n[0],n[1],n[2],uv[0],uv[1]);
    this.colors.push(...color);
    return i;
  }
  face(a,b,c,compute) {
    requireValue(this.indices.length<MAX_INDICES,"Mesh exceeds 600,000 triangles.");
    this.indices.push(a,b,c);
    if(!compute)return;
    const v=this.values;
    const x=v[8*b]-v[8*a],y=v[8*b+1]-v[8*a+1],z=v[8*b+2]-v[8*a+2];
    const X=v[8*c]-v[8*a],Y=v[8*c+1]-v[8*a+1],Z=v[8*c+2]-v[8*a+2];
    for(const i of [a,b,c]){
      v[i*8+3]+=y*Z-z*Y;v[i*8+4]+=z*X-x*Z;v[i*8+5]+=x*Y-y*X;
    }
  }
  pack() {
    const size=this.max.map((v,i)=>v-this.min[i]);
    const bound=Math.max(...size);
    const center=this.max.map((v,i)=>(v+this.min[i])*.5);
    requireValue(this.indices.length>0 && Number.isFinite(bound) && bound>0 && this.values.every(Number.isFinite),
      "No valid triangle geometry in this file.");
    const w=Math.max(size[0],size[2],bound*.01),h=Math.max(size[1],size[2],bound*.01);
    const vertices=new Int32Array(this.values.length);
    for(let i=0;i<vertices.length;i+=8){
      const v=this.values;
      const length=Math.hypot(v[i+3],v[i+4],v[i+5])||1;
      for(let j=0;j<3;j++) {
        vertices[i+j]=Math.round(1e5*(v[i+j]-center[j])/(j===0?w:h));
        vertices[i+j+3]=Math.round(1e5*v[i+j+3]/length);
      }
      vertices[i+6]=Math.round(1e5*v[i+6]);vertices[i+7]=Math.round(1e5*v[i+7]);
    }
    return {vertices,colors:new Uint8Array(this.colors),indices:new Uint32Array(this.indices),
      parts:this.parts,width:Math.round(2000*w/bound),height:Math.round(2000*h/bound)};
  }
}

function obj(data) {
  const mesh=new Geometry(),points=[],normals=[],uv=[];
  const translate=(list,s)=>list[+s<0?list.length+(+s):+s-1];
  for(const line of textDecoder.decode(data).split(/\r?\n/)){
    const [key,...values]=line.trim().split("#",1)[0].split(/\s+/);
    if(key==="v")points.push(values.slice(0,3).map(Number));
    if(key==="vn")normals.push(values.map(Number));
    if(key==="vt")uv.push([+values[0],1-Number(values[1])]);
    if(key!=="f")continue;
    const auto=values.some(v=>!v.split("/")[2]);
    const face=values.map(v=>{
      const [a,b,c]=v.split("/");
      const p=translate(points,a);
      requireValue(p && p.length===3,"Invalid OBJ face.");
      return mesh.vertex(p,auto?[0,0,0]:translate(normals,c),translate(uv,b)||[0,0],[222,231,249,255]);
    });
    for(let j=2;j<face.length;j++)mesh.face(face[0],face[j-1],face[j],auto);
  }
  mesh.parts=[{first:0,count:mesh.indices.length}];
  return mesh.pack();
}
function transform(node) {
  if(node.matrix)return new DOMMatrix(node.matrix);
  const [x,y,z,w]=node.rotation || [0,0,0,1];
  const [a,b,c]=node.translation || [0,0,0];
  return new DOMMatrix([
    1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,
    2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,
    2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,a,b,c,1
  ]).scale(...(node.scale || [1,1,1]));
}

async function gltf(bytes,binary) {
  let json=bytes,bin;
  if(binary){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const word=i=>view.getUint32(i,true);
    requireValue(word(0)===0x46546c67 && word(4)===2 && word(8)===bytes.length && word(16)===0x4e4f534a,"Expected a GLB 2.0 file.");
    const end=20+word(12);
    json=bytes.subarray(20,end);
    if(end+8<=bytes.length && word(end+4)===0x004e4942)bin=bytes.subarray(end+8,end+8+word(end));
  }
  const doc=JSON.parse(textDecoder.decode(json));
  requireValue(doc.asset?.version==="2.0","Expected glTF 2.0.");
  const buffers=doc.buffers.map(b=>b.uri?sourceBytes(b.uri):bin);
  const view=i=>{
    const record=doc.bufferViews[i],base=record.byteOffset||0,b= buffers[record.buffer];
    requireValue(b && !record.extensions?.EXT_meshopt_compression && base>=0 && base+record.byteLength<=b.length,
      "Use uncompressed meshes with embedded buffers.");
    return new DataView(b.buffer,b.byteOffset+base,record.byteLength);
  };
  const access=(index,allowed)=>{
    const a=doc.accessors[index];
    const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    const format={5120:[1,"getInt8",127],5121:[1,"getUint8",255],5122:[2,"getInt16",32767],
      5123:[2,"getUint16",65535],5125:[4,"getUint32",4294967295],5126:[4,"getFloat32",1]}[a.componentType];
    requireValue(a && !a.sparse && format && allowed.includes(dims) && Number.isSafeInteger(a.count) && a.count<=MAX_INDICES,
      "Unsupported glTF accessor.");
    const [size,method,max]=format,src=view(a.bufferView);
    const stride=doc.bufferViews[a.bufferView].byteStride || dims*size,base=a.byteOffset||0;
    const value=(i,k=0)=>{
      const v=src[method](base+i*stride+k*size,true);
      return a.normalized?Math.max(-1,v/max):v;
    };
    return {size:a.count,value,read:i=>Array.from({length:dims},(_,j)=>value(i,j))};
  };
  const images=new Map();
  async function texture(index){
    const source=doc.textures[index].source;
    if(!images.has(source)){
      const image=doc.images[source];
      const src=image.uri || await dataURL(new Blob([view(image.bufferView)],{type:image.mimeType}));
      images.set(source,await picture(src));
    }
    return images.get(source);
  }
  const result=new Geometry(),visited=new Set();
  async function visit(index,parent,depth) {
    requireValue(!visited.has(index) && depth<=128 && visited.size<=10000,"Invalid glTF hierarchy.");
    visited.add(index);
    const node=doc.nodes[index],matrix=parent.multiply(transform(node)),inverse=matrix.inverse();
    if(node.mesh!=null)for(const prim of doc.meshes[node.mesh].primitives){
      if((prim.mode??4)!==4)continue;
      requireValue(!prim.extensions?.KHR_draco_mesh_compression,"Export without Draco compression.");
      const attr=prim.attributes;
      const positions=access(attr.POSITION,[3]),normals=attr.NORMAL!=null&&access(attr.NORMAL,[3]);
      const uvs=attr.TEXCOORD_0!=null&&access(attr.TEXCOORD_0,[2]),colors=attr.COLOR_0!=null&&access(attr.COLOR_0,[3,4]);
      const material=doc.materials?.[prim.material]?.pbrMetallicRoughness;
      const factor=material?.baseColorFactor||[1,1,1,1];
      const image=material?.baseColorTexture && await texture(material.baseColorTexture.index);
      const first=result.indices.length,base=result.values.length/8;
      for(let j=0;j<positions.size;j++){
        const [x,y,z]=positions.read(j);
        const p=matrix.transformPoint({x,y,z});
        const [u,v,w]=normals?normals.read(j):[0,0,0];
        const n=[inverse.m11*u+inverse.m12*v+inverse.m13*w,inverse.m21*u+inverse.m22*v+inverse.m23*w,inverse.m31*u+inverse.m32*v+inverse.m33*w];
        const color=colors?colors.read(j):[];
        const tint=[0,1,2,3].map(k=>{
          const c=Math.max(0,Math.min(1,(color[k]??1)*(factor[k]??1)));
          return Math.round(255*Math.pow(c,k===3?1:1/2.2));
        });
        result.vertex([p.x,p.y,p.z],n,uvs?uvs.read(j):[0,0],tint);
      }
      const indices=prim.indices!=null&&access(prim.indices,[1]);
      const count=indices?indices.size:positions.size;
      const vertex=j=>{
        const k=indices?indices.value(j):j;
        requireValue(Number.isInteger(k)&&k>=0&&k<positions.size,"Invalid glTF index.");
        return base+k;
      };
      requireValue(count%3===0,"Incomplete glTF triangle.");
      for(let j=0;j<count;j+=3)result.face(vertex(j),vertex(j+1),vertex(j+2),!normals);
      if(count)result.parts.push({first,count,image});
    }
    for(const child of node.children||[])await visit(child,matrix,depth+1);
  }
  const roots=doc.scenes?.[doc.scene??0]?.nodes;
  requireValue(roots,"This glTF has no scene.");
  for(const i of roots)await visit(i,new DOMMatrix(),0);
  return result.pack();
}
async function decodeAsset(asset) {
  if(asset.type==="image")return sprite(await picture(asset.data));
  const raw=sourceBytes(asset.data);
  return asset.type==="obj"?obj(raw):gltf(raw,asset.type==="glb");
}

export async function decodeAssets(project) {
  const files=new Map();
  for(const [index,asset] of project.assets.entries()){
    if(asset.art)continue;
    const decoded=await decodeAsset(asset);
    files.set(index+1,decoded);
  }
  for(const sound of project.audio)if(!sound.synth)sourceBytes(sound.data);
  return files;
}
export async function addFiles(files,project) {
  const doc=structuredClone(project);
  for(const file of files) {
    requireValue(file.size>0 && file.size<=MAX_BYTES,"Use nonempty files up to 24 MiB.");
    const type=file.name.split(".").pop().toLowerCase();
    const name=file.name.replace(/\.[^.]*$/,"").slice(0,180)||"Asset";
    if(type==="oil"){doc.script=await file.text();continue;}
    const data=await dataURL(file);
    if(file.type.startsWith("audio/")||["mp3","wav","m4a","ogg","flac","aac","opus"].includes(type)){
      doc.audio.push({name,data});
      continue;
    }
    const asset={name,art:0,type:file.type.startsWith("image/")?"image":type,data};
    requireValue(["glb","gltf","obj","image"].includes(asset.type),"Choose a sprite, GLB, embedded glTF, OBJ, audio file or OIL script.");
    const mesh=await decodeAsset(asset);
    if(asset.type==="image"){
      const w=mesh.image.naturalWidth,h=mesh.image.naturalHeight;
      asset.width=Math.max(1,Math.round(2000*w/Math.max(w,h)));
      asset.height=Math.max(1,Math.round(2000*h/Math.max(w,h)));
    } else {asset.width=mesh.width;asset.height=mesh.height;}
    doc.assets.push(asset);
  }
  return doc;
}
