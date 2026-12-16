import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {GeoJSONVT} from '@maplibre/geojson-vt';
import puppeteer from 'puppeteer';
import {rolldown} from 'rolldown';
import {GeoJSONVT as NewGeoJSONVT} from '../../../.cache/sf-encoders/node_modules/@maplibre/geojson-vt/dist/geojson-vt.mjs';

const dir = 'test/bench/geojson-encoding';
const cache = './.cache/sf-encoders';
const options = {extent: 8192, maxZoom: 18, buffer: 2048, tolerance: 6};
const tiles = [[11, 327, 791], [12, 655, 1583], [15, 5241, 12666]];
const read = path => readFileSync(path, 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');

assert.equal(hash(read(cache + '/encode_mlt.ts')), '9a6104345234703a8ae9bdc7b9e0bbea6cc4eca4186c3f25f78079648486ea8f');
const raw = read(process.argv[2]);
const records = JSON.parse(raw);
assert.ok(records.length > 10000, 'Expected the full inventory of geolocated trees');
const cases = [];
for (const size of [10000, records.length]) {
    const features = records.slice(0, size).map(tree => ({
        type: 'Feature',
        id: Number(tree.treeid),
        properties: {species: tree.species, dbhrange: Number(tree.dbhrange)},
        geometry: {type: 'Point', coordinates: [Number(tree.longitude), Number(tree.latitude)]}
    }));
    const data = {type: 'FeatureCollection', features};
    const oldIndex = new GeoJSONVT(data, options);
    const newIndex = new NewGeoJSONVT(data, options);
    for (const xyz of tiles) {
        if (size > 10000 && xyz[0] === 11) continue;
        const tile = oldIndex.getTile(...xyz);
        assert.deepEqual(tile.features, newIndex.getTile(...xyz).features);
        const packed = pack(tile.features);
        cases.push({size, xyz, count: tile.features.length, packed});
    }
}

/** The artifact carries only the tile inputs. The browser restores the original point objects outside the timer. */
function pack(features) {
    const species = [...new Set(features.map(f => f.tags.species))];
    const codes = new Map(species.map((s, i) => [s, i]));
    const columns = [
        species,
        features.map((f, i) => f.id - (features[i - 1]?.id ?? 0)),
        features.map(f => f.geometry[0][0]),
        features.map(f => f.geometry[0][1]),
        features.map(f => codes.get(f.tags.species)),
        features.map(f => f.tags.dbhrange)
    ];
    return gzipSync(JSON.stringify(columns), {level: 9}).toString('base64');
}

writeFileSync(cache + '/mlt.mjs', `
    export {encodeMLT} from './encode_mlt.ts';
    export {toVectorTile} from '@maplibre/geojson-vt';
`);

async function bundle(input, name) {
    const build = await rolldown({input, platform: 'browser'});
    try {
        const {output} = await build.generate({format: 'iife', name, minify: true});
        return output[0].code;
    } finally {
        await build.close();
    }
}

const licenses = [
    'LICENSE.txt', 'node_modules/@maplibre/vt-pbf/LICENSE', 'node_modules/pbf/LICENSE',
    'node_modules/@mapbox/point-geometry/LICENSE', cache + '/node_modules/@maplibre/geojson-vt/LICENSE',
    cache + '/node_modules/@maplibre/mlt/LICENSE.txt'
].map(read).join('\n');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const html = read(dir + '/report.html')
    .replace('BENCH_SOURCE', () => escape(read(dir + '/benchmark.ts')))
    .replace('NOTICES', () => escape(licenses))
    .replace('DATA_HASH', hash(raw))
    .replace('TILE_INPUTS', () => JSON.stringify(cases));
const mvt = await bundle(dir + '/benchmark.ts', 'benchmark');
const mlt = await bundle(cache + '/mlt.mjs', 'mlt');
mkdirSync('dist', {recursive: true});
const template = html.replace('BUNDLES', () => mvt + '\n' + mlt);
const browser = await puppeteer.launch();
try {
    const page = await browser.newPage();
    await page.setOfflineMode(true);
    await page.setContent(template.replace('SAVED_RESULTS', '{}'));
    const saved = await page.evaluate(async () => {
        const results = {};
        for (const item of cases) {
            const tile = await unpack(item);
            const key = item.size + '/' + item.xyz[0];
            results[key] = await benchmark.compare(tile, mlt, () => {});
        }
        return results;
    });
    const version = await browser.version();
    console.log(version, saved);
    const report = template.replace('CHROME_VERSION', version).replace('SAVED_RESULTS', JSON.stringify(saved));
    writeFileSync('dist/geojson-encoding.html', report);
} finally {
    await browser.close();
}
