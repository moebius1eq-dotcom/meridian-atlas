// 3D buildings for close-up views, anywhere on Earth.
// Footprints and heights come from OpenStreetMap via OpenFreeMap vector tiles (free, no key).
// Tiles around the point you're looking at are loaded as you move and extruded to their real height.
import { VectorTile } from 'https://esm.sh/@mapbox/vector-tile@2.0.3';
import Pbf from 'https://esm.sh/pbf@4.0.1';

const Z = 14;                  // OpenFreeMap carries every building at zoom 14 (~2 km tiles)
const SHOW_BELOW = 9_000;      // metres above ground at which buildings appear
const MAX_TILES = 80;

export function initBuildings(C, viewer) {
  const { scene, camera } = viewer;
  const collection = scene.primitives.add(new C.PrimitiveCollection());
  const tiles = new Map();     // key -> { primitive, x, y }
  let tileUrl = null, enabled = true, busy = 0;

  fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => { tileUrl = j.tiles[0]; update(); })
    .catch(() => console.warn('3D buildings unavailable: could not reach OpenFreeMap'));

  // Shade the buildings from a light that follows the camera, so they read well at any hour or place
  const light = new C.DirectionalLight({ direction: new C.Cartesian3(1, 0, 0), intensity: 2.4 });
  scene.light = light;
  const d = new C.Cartesian3(), r = new C.Cartesian3(), u = new C.Cartesian3();
  scene.preRender.addEventListener(() => {
    C.Cartesian3.multiplyByScalar(camera.rightWC, 0.75, r);
    C.Cartesian3.multiplyByScalar(camera.upWC, -0.45, u);
    C.Cartesian3.add(camera.directionWC, r, d);
    C.Cartesian3.add(d, u, d);
    C.Cartesian3.normalize(d, light.direction);
  });

  const lon2x = lon => Math.floor((lon + 180) / 360 * 2 ** Z);
  const lat2y = lat => { const s = Math.sin(lat * Math.PI / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z); };

  function focusPoint() {
    const c = scene.canvas;
    const p = camera.pickEllipsoid(new C.Cartesian2(c.clientWidth / 2, c.clientHeight * 0.55));
    return C.Cartographic.fromCartesian(p || camera.positionWC);
  }

  function update() {
    const h = camera.positionCartographic.height;
    collection.show = enabled && h < SHOW_BELOW;
    if (!tileUrl || !collection.show) return;
    const f = focusPoint();
    const cx = lon2x(C.Math.toDegrees(f.longitude)), cy = lat2y(C.Math.toDegrees(f.latitude));
    const R = h < 2500 ? 1 : 2;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) load(cx + dx, cy + dy);
    // drop the farthest tiles once the cache is full
    if (tiles.size > MAX_TILES) {
      [...tiles.entries()].map(([k, t]) => [k, t, Math.hypot(t.x - cx, t.y - cy)]).sort((a, b) => b[2] - a[2])
        .slice(0, tiles.size - MAX_TILES).forEach(([k, t]) => { if (t.primitive) collection.remove(t.primitive); tiles.delete(k); });
    }
  }

  async function load(x, y) {
    const key = `${x}/${y}`;
    if (tiles.has(key)) return;
    const entry = { x, y, primitive: null };
    tiles.set(key, entry);
    busy++;
    try {
      const res = await fetch(tileUrl.replace('{z}', Z).replace('{x}', x).replace('{y}', y));
      if (!res.ok) return;
      const layer = new VectorTile(new Pbf(await res.arrayBuffer())).layers.building;
      if (!layer || !tiles.has(key)) return;
      const instances = [];
      for (let i = 0; i < layer.length; i++) {
        const feat = layer.feature(i);
        const top = Math.max(Number(feat.properties.render_height) || 6, 3);
        const base = Number(feat.properties.render_min_height) || 0;
        if (top <= base) continue;
        const geo = feat.toGeoJSON(x, y, Z).geometry;
        const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
        // slightly lighter tops for tall buildings, ivory throughout
        const shade = 0.9 + Math.min(top, 200) / 200 * 0.07;
        const color = C.ColorGeometryInstanceAttribute.fromColor(new C.Color(shade, shade * 0.975, shade * 0.94, 1));
        for (const rings of polys) {
          const toPos = ring => C.Cartesian3.fromDegreesArray(ring.slice(0, -1).flat());
          if (rings[0].length < 4) continue;
          instances.push(new C.GeometryInstance({
            geometry: new C.PolygonGeometry({
              polygonHierarchy: new C.PolygonHierarchy(toPos(rings[0]), rings.slice(1).filter(r => r.length >= 4).map(r => new C.PolygonHierarchy(toPos(r)))),
              height: base, extrudedHeight: top,
              vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT,
            }),
            attributes: { color },
          }));
        }
      }
      if (!instances.length || !tiles.has(key)) return;
      entry.primitive = collection.add(new C.Primitive({
        geometryInstances: instances,
        appearance: new C.PerInstanceColorAppearance({ translucent: false, closed: true }),
        shadows: C.ShadowMode.DISABLED,
      }));
    } catch (e) {
      tiles.delete(key);   // allow a retry later
    } finally { busy--; }
  }

  camera.percentageChanged = 0.1;
  camera.changed.addEventListener(update);
  camera.moveEnd.addEventListener(update);

  return {
    setEnabled(on) { enabled = on; update(); },
    get loading() { return busy > 0; },
  };
}
