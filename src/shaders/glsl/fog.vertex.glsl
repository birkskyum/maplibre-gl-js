#ifdef TERRAIN3D
layout(location = 0) in vec3 a_pos3d;
uniform float u_ele_delta;
#else
layout(location = 0) in vec2 a_pos;
#endif

invariant gl_Position;

void main() {
#ifdef TERRAIN3D
    vec2 tile_pos = a_pos3d.xy;
    float ele = get_elevation(tile_pos);
    float ele_delta = a_pos3d.z == 1.0 ? u_ele_delta : 0.0;
#else
    vec2 tile_pos = a_pos;
    float ele = 0.0;
    float ele_delta = 0.0;
#endif
    gl_Position = projectTileFor3D(tile_pos, ele - ele_delta);
    setMercatorFogPosition(tile_pos, ele);
#ifdef GLOBE
    setGlobeFogPosition(projectToSphereOffset(tile_pos, tile_pos), ele);
#endif
}
