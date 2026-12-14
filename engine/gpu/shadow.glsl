uniform highp sampler2D sunDepth;
float shade(vec3 world) {
    vec3 p=sunlight(world)*.5+.5;
    float edge=max(abs(p.x-.5),abs(p.y-.5));
    if (edge>=.5 || p.z>=1. || p.z<0.) return 0.;
    vec2 stepUV=1.35/vec2(textureSize(sunDepth,0));
    p.z-=.00043;
    float lit=0.;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
        lit+=step(p.z,texture(sunDepth,p.xy+stepUV*vec2(i,j)).r);
    }
    return (1.-lit/9.)*(1.-smoothstep(.42,.5,edge));
}
