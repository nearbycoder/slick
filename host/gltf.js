import { drawData, meshData } from "./webgl.js";

// GLB is an interchange format. Geometry and the transforms below come from
// the exact same Oil buffers as the live view. Keep repeated meshes shared.
export function glb(oil,assets,files=new Map()) {
  const data=meshData(oil);
  const {ranges,records}=drawData(oil,1000,true);
  const doc={asset:{version:"2.0",generator:"Slick / Oil"},scene:0,
    scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[],buffers:[{}]};
  const blocks=[], cache=new Map(), forms=new Map(), materials=new Map(), parents=new Map();
  let offset=0;
  function append(bytes,target) {
    const view=doc.bufferViews.length;
    doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength,target});
    blocks.push(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength));
    offset+=bytes.byteLength;
    if (offset%4) {const pad=new Uint8Array(4-offset%4);blocks.push(pad);offset+=pad.length;}
    return view;
  }
  function attribute(values,size,extents=false) {
    const result={bufferView:append(values,size===1?34963:34962),componentType:size===1?5125:5126,
      count:values.length/size,type:size===1?"SCALAR":"VEC"+size};
    if(extents) {
      result.min=[Infinity,Infinity,Infinity];result.max=[-Infinity,-Infinity,-Infinity];
      values.forEach((v,i)=>{const k=i%3;result.min[k]=Math.min(v,result.min[k]);result.max[k]=Math.max(v,result.max[k]);});
    }
    return doc.accessors.push(result)-1;
  }
  function form(id) {
    if(forms.has(id))return forms.get(id);
    const external=files.get(id-31);
    const src=external || data;
    const [start,n,base,count]=external ? [0,external.indices.length,0,external.vertices.length/8] : data.table[id];
    const pos=new Float32Array(count*3), normals=new Float32Array(count*3), uv=new Float32Array(count*2);
    for(let i=0;i<count;i++) {
      const index=(i+base)*8;
      const [x,y,z,nx,ny,nz,u,v]=src.vertices.subarray(index,index+8);
      const len=Math.hypot(nx,ny,nz)||1;
      pos.set([x/1e5,y/1e5,z/1e5],i*3);
      normals.set([nx/len,ny/len,nz/len],i*3);
      uv.set([u/1e5,v/1e5],i*2);
    }
    const attributes={POSITION:attribute(pos,3,true),NORMAL:attribute(normals,3),TEXCOORD_0:attribute(uv,2)};
    if(external?.colors) attributes.COLOR_0=attribute(Float32Array.from(external.colors,(n,i)=>Math.pow(n/255,i%4===3?1:2.2)),4);
    const parts=external?.parts ?? [{first:start,count:n}];
    const result=parts.map(part=>({attributes,texture:part.image,
      indices:attribute(Uint32Array.from(src.indices.subarray(part.first,part.first+part.count),x=>x-base),1)}));
    forms.set(id,result);
    return result;
  }
  function material(rgb,texture) {
    const key=texture||rgb;
    if(materials.has(key))return materials.get(key);
    const baseColorFactor=[rgb>>16,(rgb>>8)&255,rgb&255].map(v=>Math.pow(v/255,2.2)).concat(1);
    const mat={pbrMetallicRoughness:{baseColorFactor,metallicFactor:0,roughnessFactor:.63},doubleSided:true};
    if(texture) {
      doc.images??=[];doc.textures??=[];
      const canvas=document.createElement("canvas");
      canvas.width=texture.naturalWidth;canvas.height=texture.naturalHeight;
      canvas.getContext("2d").drawImage(texture,0,0);
      const view=append(Uint8Array.from(atob(canvas.toDataURL().split(",")[1]),c=>c.charCodeAt(0)));
      const source=doc.images.push({bufferView:view,mimeType:"image/png"})-1;
      mat.pbrMetallicRoughness.baseColorTexture={index:doc.textures.push({source})-1};
      mat.alphaMode="MASK";
    }
    const index=doc.materials.push(mat)-1;
    materials.set(key,index);
    return index;
  }
  for(const {kind,at,count} of ranges) {
    for (let i=at;i<at+count;i++) {
      const t=records.subarray(i*16,i*16+16);
      const rgb=t[12],owner=t[13],key=kind+":"+rgb;
      if(!cache.has(key)){
        const primitives=form(kind).map(({attributes,indices,texture})=>({attributes,indices,material:material(rgb,texture)}));
        cache.set(key,doc.meshes.push({primitives})-1);
      }
      if(!parents.has(owner)){
        const name=assets[oil.read(4104+(owner-1)*10)-1]?.name || "Object";
        const parent={name:name+" "+owner,children:[]};
        doc.scenes[0].nodes.push(doc.nodes.push(parent)-1);
        parents.set(owner,parent);
      }
      const matrix=[t[0]/1e5,t[4]/1e5,t[8]/1e5,0,t[1]/1e5,t[5]/1e5,t[9]/1e5,0,
        t[2]/1e5,t[6]/1e5,t[10]/1e5,0,t[3]/1000-50,t[7]/1000-50,t[11]/1000-50,1];
      parents.get(owner).children.push(doc.nodes.push({mesh:cache.get(key),matrix})-1);
    }
  }
  doc.buffers[0].byteLength=offset;
  const json=new TextEncoder().encode(JSON.stringify(doc));
  const length=(json.length+3)&~3;
  const out=new Uint8Array(28+length+offset);
  new Uint32Array(out.buffer,0,5).set([0x46546c67,2,out.length,length,0x4e4f534a]);
  out.fill(32,20,20+length);
  out.set(json,20);
  new Uint32Array(out.buffer,20+length,2).set([offset,0x004e4942]);
  let cursor=28+length;
  for(const block of blocks){out.set(block,cursor);cursor+=block.length;}
  return out;
}
