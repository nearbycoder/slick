in vec2 screen;
out vec4 frag;
float line(vec2 pos){
    vec2 grid=abs(fract(pos-.5)-.5)/max(fwidth(pos),vec2(.00001));
    return 1.-min(min(grid.x,grid.y),1.);
}
void main() {
    vec3 ray=normalize(screen.x*ASPECT*RIGHT+screen.y*UP-FOCAL*BACK);
    if(STUDIO) {
        float d=(50.-EYE.y)/ray.y;
        vec3 p=EYE+ray*d;
        vec2 g=p.xz-vec2(50.);
        float mask=line(g*2.)*.16+line(g*.5)*.14;
        if (d<0. || abs(ray.y)<.006) discard;
        float fade=1.-smoothstep(5.,20.,length(g));
        float contact=.45*shade(p);
        frag=vec4(mix(vec3(.70,.812,.93),vec3(.02,.04,.097),min(1.,contact*4.)),(mask+contact)*fade);
    } else {
        vec3 col=mix(vec3(.87,.979,1.),vec3(.34,.796,1.),smoothstep(-.053,.221,ray.y));
        col=mix(col,vec3(.14,.49,.956),smoothstep(.12,.65,ray.y));
        float halo=max(0.,dot(ray,normalize(vec3(.55,.39,-1.))));
        col+=vec3(.6,.48,.26)*pow(halo,22.)*.38;
        col+=vec3(1.,.92,.71)*smoothstep(.996,.997,halo);
        frag=vec4(col,1.);
    }
}
