// Warm the browser cache with the map tiles each site needs, in story order, so the camera
// arrives to a sharp view instead of waiting for downloads. The globe later requests the
// same URLs and the browser serves them from cache (the tile servers allow a day of caching).

// [zoom, tiles either side of the site] — wide at low zoom, tight near street level
const IMAGERY_LEVELS = [[10, 1], [11, 1], [12, 1], [13, 2], [14, 2], [15, 3], [16, 3], [17, 3], [18, 1]];
const LABEL_LEVELS = [[11, 1], [12, 1], [13, 2], [14, 2], [15, 2]];
const PARALLEL = 6;

const tileX = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const tileY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z); };

function urlsFor(site, template, levels) {
  const out = [];
  for (const [z, r] of levels) {
    const cx = tileX(site.lon, z), cy = tileY(site.lat, z);
    // centre first, then rings outward
    const cells = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) cells.push([dx, dy]);
    cells.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const [dx, dy] of cells) out.push(template.replace('{z}', z).replace('{x}', cx + dx).replace('{y}', cy + dy));
  }
  return out;
}

export function prefetchSites(sites, { imagery, labels, buildings }) {
  const queue = [];
  for (const s of sites) {
    queue.push(...urlsFor(s, imagery, IMAGERY_LEVELS), ...urlsFor(s, labels, LABEL_LEVELS));
    queue.push(() => buildings?.prefetch(s.lon, s.lat));
  }
  let i = 0;
  const worker = async () => {
    while (i < queue.length) {
      const job = queue[i++];
      try {
        if (typeof job === 'function') await job();
        else await fetch(job, { mode: 'cors', credentials: 'omit', priority: 'low' }).then(r => r.blob());
      } catch { /* a missed tile just loads normally later */ }
    }
  };
  for (let k = 0; k < PARALLEL; k++) worker();
}
