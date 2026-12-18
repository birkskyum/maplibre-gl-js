import {Uniform1f, Uniform2f, Uniform3f, UniformColor, UniformMatrix4f} from '../uniform_binding.ts';
import {vec3} from 'gl-matrix';
import {calculateFogBlendOpacity} from '../../style/sky.ts';
import {renderedProjectedCamera} from '../../camera/projected_camera.ts';
import {lerp} from '../../util/util.ts';
import {getAtmosphereAltitudeBlend, getGlobeFogRange} from '../../geo/projection/globe_utils.ts';
import {getTileRelativeCameraPosition} from '../../camera/vertical_perspective_camera_math.ts';
import {getSkyHorizonUniforms} from './sky_program.ts';

import type {SkyPropsPossiblyEvaluated} from '../../style/sky_properties.g.ts';
import type {mat4} from 'gl-matrix';
import type {UniformValues, UniformLocations} from '../uniform_binding.ts';
import type {Context} from '../context.ts';
import type {ProjectedCamera} from '../../camera/projected_camera.ts';
import type {SkyHorizonUniforms} from './sky_program.ts';

export type FogUniformsType = {
    'u_ele_delta': Uniform1f;
    'u_fog_matrix': UniformMatrix4f;
    'u_fog_color': UniformColor;
    'u_fog_ground_blend': Uniform1f;
    'u_fog_ground_blend_opacity': Uniform1f;
    'u_horizon_color': UniformColor;
    'u_horizon_fog_blend': Uniform1f;
    'u_fog_camera_pos': Uniform3f;
    'u_globe_fog_range': Uniform2f;
    'u_sky_color': UniformColor;
    'u_horizon': Uniform2f;
    'u_horizon_normal': Uniform2f;
    'u_sky_horizon_blend': Uniform1f;
};

/** Fog parameters shared by the ground and fill extrusions in one frame. */
export type FogFrameData = {
    readonly sky: Readonly<SkyPropsPossiblyEvaluated>;
    readonly opacity: number;
    readonly cameraPosition: vec3;
    readonly globeRange: [number, number];
    readonly horizonUniforms: SkyHorizonUniforms;
};

const ZERO_CAMERA_POS: vec3 = [0, 0, 0];
const DEFAULT_GLOBE_FOG_RANGE: [number, number] = [1, 2];

const fogUniforms = (context: Context, locations: UniformLocations): FogUniformsType => ({
    'u_ele_delta': new Uniform1f(context, locations.u_ele_delta),
    'u_fog_matrix': new UniformMatrix4f(context, locations.u_fog_matrix),
    'u_fog_color': new UniformColor(context, locations.u_fog_color),
    'u_fog_ground_blend': new Uniform1f(context, locations.u_fog_ground_blend),
    'u_fog_ground_blend_opacity': new Uniform1f(context, locations.u_fog_ground_blend_opacity),
    'u_horizon_color': new UniformColor(context, locations.u_horizon_color),
    'u_horizon_fog_blend': new Uniform1f(context, locations.u_horizon_fog_blend),
    'u_fog_camera_pos': new Uniform3f(context, locations.u_fog_camera_pos),
    'u_globe_fog_range': new Uniform2f(context, locations.u_globe_fog_range),
    'u_sky_color': new UniformColor(context, locations.u_sky_color),
    'u_horizon': new Uniform2f(context, locations.u_horizon),
    'u_horizon_normal': new Uniform2f(context, locations.u_horizon_normal),
    'u_sky_horizon_blend': new Uniform1f(context, locations.u_sky_horizon_blend)
});

/** Returns null when the sky has no fog or the camera is outside its pitch or altitude range. */
export function createFogFrameData(
    sky: Readonly<SkyPropsPossiblyEvaluated> | undefined,
    projectedCamera: ProjectedCamera,
    projectionTransition: number,
    pixelRatio: number
): FogFrameData | null {
    if (!sky || sky['fog-ground-blend'] >= 1) return null;
    let opacity = calculateFogBlendOpacity(projectedCamera.pitch);
    const renderedCamera = renderedProjectedCamera(projectedCamera);
    const isGlobe = renderedCamera.projection === 'vertical-perspective';
    if (isGlobe) {
        const altitudeBlend = getAtmosphereAltitudeBlend(vec3.length(renderedCamera.cameraPosition) - 1, 1);
        const limbOpacity = (1 - altitudeBlend) * (1 - sky['atmosphere-blend'] * altitudeBlend);
        opacity *= lerp(1, limbOpacity, projectionTransition);
    }
    if (opacity <= 0) return null;

    return {
        sky,
        opacity,
        cameraPosition: isGlobe ? renderedCamera.cameraPosition : ZERO_CAMERA_POS,
        globeRange: isGlobe ? getGlobeFogRange(renderedCamera) : DEFAULT_GLOBE_FOG_RANGE,
        horizonUniforms: getSkyHorizonUniforms(sky, projectedCamera, pixelRatio),
    };
}

/**
 * Fog uniforms for a ground mesh or a fill extrusion.
 * @param eleDelta - terrain skirt drop in meters, or 0 for meshes without skirts
 * @param fogMatrix - projects tile coordinates and elevation to the fog's depth
 * @param tileOrigin - the tile's sphere origin from `ProjectionData`
 * @param frameData - frame-invariant fog values from `createFogFrameData`
 */
const fogUniformValues = (
    eleDelta: number,
    fogMatrix: mat4,
    tileOrigin: readonly [number, number, number, number],
    frameData: FogFrameData
): UniformValues<FogUniformsType> => ({
    'u_ele_delta': eleDelta,
    'u_fog_matrix': fogMatrix,
    'u_fog_color': frameData.sky['fog-color'],
    'u_fog_ground_blend': frameData.sky['fog-ground-blend'],
    'u_fog_ground_blend_opacity': frameData.opacity,
    'u_horizon_color': frameData.sky['horizon-color'],
    'u_horizon_fog_blend': frameData.sky['horizon-fog-blend'],
    'u_fog_camera_pos': getTileRelativeCameraPosition(frameData.cameraPosition, tileOrigin),
    'u_globe_fog_range': frameData.globeRange,
    'u_sky_color': frameData.sky['sky-color'],
    ...frameData.horizonUniforms,
});

export {fogUniforms, fogUniformValues};
