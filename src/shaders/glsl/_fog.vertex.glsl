uniform mat4 u_fog_matrix;
out highp vec2 v_fog_pos;

void setMercatorFogPosition(vec2 tilePos, float elevation) {
    v_fog_pos = (u_fog_matrix * vec4(tilePos, elevation, 1.0)).zw;
}

#ifdef GLOBE
uniform vec3 u_fog_camera_pos;
uniform vec2 u_globe_fog_range;
out highp vec2 v_globe_fog_pos;

void setGlobeFogPosition(vec3 spherePos, float elevation) {
    vec3 elevatedPos = globeElevatedPosition(spherePos, elevation);
    float ratio = distance(elevatedPos, u_fog_camera_pos) / u_globe_fog_range.x;
    v_globe_fog_pos = vec2(ratio - 1.0, ratio * (1.0 - u_globe_fog_range.x / u_globe_fog_range.y));
}
#endif
