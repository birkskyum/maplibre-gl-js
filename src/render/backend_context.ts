import type {ProgramConfiguration} from '../data/program_configuration.ts';
import type {SegmentVector} from '../data/segment.ts';
import type {ProjectionData} from '../geo/projection/projection_data.ts';
import type {StructArray, StructArrayMember} from '../util/struct_array.ts';
import type {ColorMode} from '../webgl/color_mode.ts';
import type {CullFaceMode} from '../webgl/cull_face_mode.ts';
import type {DepthMode} from '../webgl/depth_mode.ts';
import type {DrawMode} from '../webgl/program.ts';
import type {StencilMode} from '../webgl/stencil_mode.ts';
import type {TextureImage, TextureOptions} from '../webgl/texture.ts';
import type {ViewportType} from '../webgl/types.ts';
import type {ProjectionShaderVariant} from './frame_render_context.ts';
import type {TerrainData} from './terrain.ts';
import type {RenderTextureFormat, TextureFilter, TextureFormat, TextureMinification, TextureWrap} from './texture_settings.ts';
import type {Color} from '@maplibre/maplibre-gl-style-spec';

/** The WebGL constants the shared code describes its draws with. */
export type BackendConstant =
    'LINES' | 'LINE_STRIP' | 'TRIANGLES' |
    'ONE' | 'ONE_MINUS_SRC_ALPHA' | 'CONSTANT_COLOR' | 'FUNC_ADD' |
    'LESS' | 'EQUAL' | 'LEQUAL' | 'GREATER' | 'NOTEQUAL' | 'GEQUAL' | 'ALWAYS' |
    'KEEP' | 'REPLACE' |
    'TEXTURE0' | 'TEXTURE1' | 'TEXTURE4' |
    'DEPTH_COMPONENT16';

/** A piece of a backend's state, such as the viewport. */
export interface BackendValue<T> {
    get(): T;
    set(value: T): void;
}

/** @internal */
export interface BackendVertexBuffer {
    /** The handle the backend knows the buffer by, which is gone once the buffer is destroyed. */
    buffer: WebGLBuffer;
    itemSize: number;
    updateData(array: StructArray): void;
    destroy(): void;
}

/** @internal */
export interface BackendIndexBuffer {
    updateData(array: StructArray): void;
    destroy(): void;
}

/** @internal */
export interface BackendTexture {
    size: [number, number];
    /** The handle the backend knows the texture by. */
    texture: WebGLTexture;
    update(image: TextureImage, options?: TextureOptions | null, position?: {x: number; y: number}): void;
    bind(magFilter: TextureFilter, wrap: TextureWrap, minification?: TextureMinification): void;
    enableAnisotropicFiltering(): void;
    generateMipmap(): void;
    destroy(): void;
}

/** @internal */
export interface BackendFramebuffer {
    width: number;
    height: number;
    /** The handle {@link BackendContext.bindFramebuffer} takes. */
    framebuffer: WebGLFramebuffer;
    colorAttachment: BackendValue<WebGLTexture>;
    depthAttachment: BackendValue<WebGLRenderbuffer>;
    createColorAttachment(format: RenderTextureFormat, filter: TextureFilter): void;
    createMultisampledColorAttachment(format: RenderTextureFormat, filter: TextureFilter, maxSamples: number): void;
    bindMultisampled(): void;
    resolveMultisampled(): void;
    bindColorTexture(): void;
    destroy(): void;
}

/**
 * @internal
 * What the rendering code shared by the backends uses of a backend's context. The shared code takes this type, so using
 * anything a backend doesn't have to provide is a type error. The WebGL2 backend implements it with `Context`.
 */
export interface BackendContext {
    gl: Pick<WebGL2RenderingContext, BackendConstant | 'drawingBufferWidth' | 'drawingBufferHeight' | 'isContextLost'>;
    maxTextureSize: number;
    activeTexture: Pick<BackendValue<number>, 'set'>;
    viewport: BackendValue<ViewportType>;
    bindFramebuffer: BackendValue<WebGLFramebuffer>;
    cullFace: Pick<BackendValue<boolean>, 'set'>;
    blendEquation: Pick<BackendValue<number>, 'set'>;
    pixelStoreUnpackPremultiplyAlpha: Pick<BackendValue<boolean>, 'set'>;
    /** The program drawn with last. */
    program: Pick<BackendValue<WebGLProgram>, 'get'>;
    /** The values every shader reads, written at the offsets of the frame block. */
    frameUniformBuffer: {pending: Float32Array; context: Pick<BackendContext, 'gl'>; upload(): void};
    /** The buffers of projection data the frame has used and those it can use. */
    keyedProjectionUniformBuffers: Map<string, unknown>;
    freeProjectionUniformBuffers: unknown[];
    createVertexBuffer(array: StructArray, attributes: readonly StructArrayMember[], dynamicDraw?: boolean): BackendVertexBuffer;
    createIndexBuffer(array: StructArray, dynamicDraw?: boolean): BackendIndexBuffer;
    createTexture(image: TextureImage, format: TextureFormat, options?: TextureOptions | null): BackendTexture;
    createFramebuffer(width: number, height: number, hasDepth: boolean, hasStencil: boolean): BackendFramebuffer;
    createRenderbuffer(storageFormat: number, width: number, height: number): WebGLRenderbuffer;
    bindOffscreenTarget(fbo: BackendFramebuffer | null, options: {
        width: number;
        height: number;
        colorTexture?: BackendTexture;
        sampledThisFrame?: boolean;
    }): BackendFramebuffer;
    bindFramebufferCopy(region: ViewportType): void;
    setColorMode(colorMode: Readonly<ColorMode>): void;
    setDepthMode(depthMode: Readonly<DepthMode>): void;
    setScissor(bounds: ViewportType | null): void;
    clear(values: {color?: Color; depth?: number; stencil?: number}): void;
    setDefault(): void;
    setDirty(): void;
    destroy(): void;
}

/** Which shader to draw with, and what it is compiled for. */
export type ProgramVariant = {
    name: string;
    programConfiguration?: ProgramConfiguration | null;
    projectionShaderVariant: ProjectionShaderVariant;
    showOverdrawInspector: boolean;
    useTerrain: boolean;
    defines: string[];
};

/** @internal */
export interface BackendProgram {
    /** What {@link BackendContext.program} holds while the program is bound. */
    program: WebGLProgram;
    draw(context: BackendContext,
        drawMode: DrawMode,
        depthMode: Readonly<DepthMode>,
        stencilMode: Readonly<StencilMode>,
        colorMode: Readonly<ColorMode>,
        cullFaceMode: Readonly<CullFaceMode>,
        uniformValues: Record<string, any> | null,
        terrain: TerrainData | null,
        projectionData: ProjectionData | null,
        layerID: string,
        layoutVertexBuffer: BackendVertexBuffer,
        indexBuffer: BackendIndexBuffer,
        segments: SegmentVector,
        currentProperties?: any,
        zoom?: number | null,
        configuration?: ProgramConfiguration | null,
        dynamicLayoutBuffer?: BackendVertexBuffer | null,
        dynamicLayoutBuffer2?: BackendVertexBuffer | null,
        dynamicLayoutBuffer3?: BackendVertexBuffer | null): void;
}

/** @internal */
export interface BackendProgramCache {
    getProgram(variant: ProgramVariant): BackendProgram;
    destroy(): void;
}
