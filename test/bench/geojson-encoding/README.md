# GeoJSON tile encoding

Open the HTML report and select a source size and zoom. The initial numbers come from the browser that built the report. **Run benchmark** measures the same tile in your browser.

[benchmark.ts](benchmark.ts) times the two wrappers and encoders. The build checks that both versions of geojson-vt produce identical features, then embeds the tile inputs and code in the report. Runs need no network access. The timings cover one buffered tile and exclude indexing, rendering and queries.

## Rebuild the report

Run from the repository root after `npm ci`. The extra packages live under `.cache` so the two versions of geojson-vt can run together. The build checks the SHA-256 of the MLT wrapper before bundling it.

```sh
cache=.cache/sf-encoders
mkdir -p "$cache"
npm install --prefix "$cache" --no-save --ignore-scripts @maplibre/geojson-vt@7.1.0 @maplibre/mlt@1.5.0
curl -fsSL 'https://raw.githubusercontent.com/maplibre/maplibre-gl-js/b349173dab57b2456ffd5191935fbc0d3ff4b20c/src/source/encode_mlt.ts' -o "$cache/encode_mlt.ts"
curl -fsSL --compressed 'https://data.sf.gov/resource/tkzw-k3nq.json?%24select=treeid,longitude,latitude,species,mapdbh,dbhrange,legalstatus,analysis_neighborhood,planttype,siteinfo,description&%24where=latitude%20is%20not%20null%20and%20longitude%20is%20not%20null&%24order=treeid&%24limit=200000' -o "$cache/trees.json"
node test/bench/geojson-encoding/build.mjs "$cache/trees.json"
```

Open `dist/geojson-encoding.html`. The [San Francisco Street Tree Inventory](https://data.sf.gov/d/tkzw-k3nq) changes over time. The report records the input hash and embeds the points from that run, with tree ID, species and trunk diameter range.
