// These uniforms come directly from gpu_camera in engine/gpu/math.oil.
precision highp float;
precision highp int;
uniform ivec4 camera[8];
uniform int pass;
#define EYE (vec3(camera[0].xyz)*.001)
#define ASPECT (float(camera[0].w)*.001)
#define RIGHT (vec3(camera[1].xyz)*.00001)
#define FOCAL (float(camera[1].w)*.00001)
#define UP (vec3(camera[2].xyz)*.00001)
#define TIME (float(camera[2].w)/60.)
#define BACK (vec3(camera[3].xyz)*.00001)
#define STUDIO (camera[3].w==1)
#define TARGET (vec3(camera[4].xyz)*.001)
#define EXTENT (float(camera[4].w)*.001)
#define LIGHT_RIGHT (vec3(camera[5].xyz)*.00001)
#define POWER (float(camera[5].w)*.001)
#define LIGHT_UP (vec3(camera[6].xyz)*.00001)
#define SUN (vec3(camera[7].xyz)*.00001)

vec3 sunlight(vec3 point) {
    vec3 p=point-TARGET;
    return vec3(dot(p,LIGHT_RIGHT)/EXTENT,dot(p,LIGHT_UP)/EXTENT,-dot(p,SUN)/max(36.,EXTENT*2.));
}
