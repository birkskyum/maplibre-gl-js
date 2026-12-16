import {fromVectorTileJs, GeoJSONWrapper, GEOJSON_TILE_LAYER_NAME} from '@maplibre/vt-pbf';

import type {GeoJSONOptions, VectorTileLike} from '@maplibre/vt-pbf';
import type {GeoJSONVTTile} from '@maplibre/geojson-vt';

type Mlt = {
    toVectorTile: (layers: Record<string, GeoJSONVTTile>, options: GeoJSONOptions) => VectorTileLike;
    encodeMLT: (tile: VectorTileLike) => ArrayBuffer;
};

type Sample = {ms: number; bytes: number};
type Encode = () => Uint8Array | ArrayBuffer;

const options = {version: 2, extent: 8192};
const warmups = 3;
const rounds = 12;

/** Includes the wrapper for each format. Both encoders read the same tile in the same feature order. */
export async function compare(tile: GeoJSONVTTile, mlt: Mlt, onRound: (status: string) => void): Promise<Sample[]> {
    const encodeMvt = () => fromVectorTileJs(new GeoJSONWrapper(tile.features, options), '__$json__:');
    const encodeMlt = () => mlt.encodeMLT(mlt.toVectorTile({[GEOJSON_TILE_LAYER_NAME]: tile}, options));
    const repeats = Math.max(1, Math.round(40000 / tile.features.length));
    const samples: Sample[][] = [[], []];

    for (let round = -warmups; round < rounds; round++) {
        onRound(round < 0 ? 'Warming up' : `Round ${round + 1} of ${rounds}`);
        await new Promise(requestAnimationFrame);

        const order = round % 2 === 0 ? [0, 1] : [1, 0];
        for (const index of order) {
            const sample = measure(index === 0 ? encodeMvt : encodeMlt, repeats);
            if (round >= 0) samples[index].push(sample);
        }
    }
    return samples.map(median);
}

function measure(encode: Encode, repeats: number): Sample {
    let bytes = 0;
    const start = performance.now();
    for (let i = 0; i < repeats; i++) bytes = encode().byteLength;
    return {ms: (performance.now() - start) / repeats, bytes};
}

function median(samples: Sample[]): Sample {
    const times = samples.map(sample => sample.ms).sort((a, b) => a - b);
    const middle = Math.floor(times.length / 2);
    const ms = (times[middle] + times[times.length - 1 - middle]) / 2;
    return {ms, bytes: samples[0].bytes};
}
