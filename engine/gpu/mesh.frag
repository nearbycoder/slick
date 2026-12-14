in vec3 world;
in vec3 normal;
in vec3 base;
in vec2 uv;
in float ambient;
flat in ivec3 meta;
uniform sampler2D art;
uniform bool textured;
uniform bool billboard;
out vec4 frag;
vec3 lagoon(vec3 p,float d){
    vec2 v=p.xz*vec2(.98,2.27);
    float a=sin(v.x+TIME*.63+sin(v.y*.51))+.51*sin(v.y-TIME*.8)+.2*sin(2.*v.x+1.4*v.y+TIME);
    float glint=smoothstep(1.44,1.56,a);
    vec3 sea=mix(vec3(.138,.59,.89),vec3(.22,.911,.96),.47+.29*a);
    sea=mix(sea,vec3(.88,1.,.99),glint*.9);
    return mix(sea,vec3(.82,.96,.99),smoothstep(24.,95.,d));
}
void main(){
    int id=meta.z;
    vec4 pixel=textured ? texture(art,uv) : vec4(1.);
    if (pixel.a<.33) discard;
    if (pass==1) {frag=vec4(1.);return;}
    if (pass==2) {
        frag=vec4(float(meta.x)/255.,0.,0.,1.);
        return;
    }
    float dist=distance(EYE,world);
    vec3 col=base*pixel.rgb;
    float alpha=float(meta.y)*.001*pixel.a;
    if(id==29){frag=vec4(lagoon(world,dist),1.);return;}
    if(id==19){
        float a=1.-smoothstep(.15,.5,length(uv-.5));
        frag=vec4(col,a*.46);
        return;
    }
    vec3 n=normalize(normal);
    vec3 eye=normalize(EYE-world);
    if(id==27) {
        col=mix(vec3(.77,.9,1.),vec3(1.,1.,.965),smoothstep(-.69,.42,n.y));
    } else if(!billboard){
        float l=dot(n,SUN);
        float shadow=shade(world+n*.026);
        float diffuse=max(0.,l)*(.99-.82*shadow);
        float bounce=.5+.5*n.y;
        float volume=1.-(1.-ambient)*((id==17||id==18||id==23)?.19:.06);
        vec3 sky=mix(vec3(.49,.386,.445),vec3(.74,.81,.94),bounce);
        sky*=.93-.16*shadow;
        vec3 light=sky*(STUDIO?.63+POWER*.32:1.) + vec3(.754,.69,.57)*diffuse*POWER;
        vec3 lit=col*col*light*volume;
        float glancing=pow(max(0.,1.-clamp(dot(eye,n),0.,1.)),3.);
        float rim=max(0.,dot(n,normalize(vec3(.54,.51,-.82))));
        lit+=col*vec3(.205,.172,.126)*rim*rim;
        float highlight=pow(max(0.,dot(n,normalize(SUN+eye))),id==30 ? 35. : 23.);
        float shine=id==30 ? .53 : (id==17||id==15||id==10 ? .11 : .021);
        lit+=vec3(1.,.939,.835)*shine*highlight*(1.-shadow)*POWER;
        lit+=glancing*vec3(.058,.086,.092)*bounce;
        if(id==30||id==28)lit+=vec3(.153,.056,.003);
        col=sqrt(max(lit,vec3(0.)));
    }
    if(!STUDIO){
        float fog=smoothstep(13.,78.,dist);
        col=mix(col,vec3(.696,.923,1.),fog);
    }
    frag=vec4(col,alpha);
}
