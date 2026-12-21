import type {SegmentVector} from '../data/segment.ts';
import type {BackendIndexBuffer, BackendVertexBuffer} from './backend_context.ts';

export class Mesh {
    vertexBuffer: BackendVertexBuffer;
    indexBuffer: BackendIndexBuffer;
    segments: SegmentVector;

    constructor(vertexBuffer: BackendVertexBuffer, indexBuffer: BackendIndexBuffer, segments: SegmentVector) {
        this.vertexBuffer = vertexBuffer;
        this.indexBuffer = indexBuffer;
        this.segments = segments;
    }

    destroy(): void {
        this.vertexBuffer.destroy();
        this.indexBuffer.destroy();
        this.segments.destroy();

        this.vertexBuffer = null;
        this.indexBuffer = null;
        this.segments = null;
    }
}
