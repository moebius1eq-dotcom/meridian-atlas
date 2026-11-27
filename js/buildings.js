// 3D buildings for close-up views, anywhere on Earth.
// Footprints, heights and recorded colours come from OpenStreetMap via OpenFreeMap vector tiles
// (free, no key). Each building is extruded to its real height and drawn with a facade shader:
// its colour, floor-by-floor window bands and glass that reflects the light.
import { VectorTile } from 'https://esm.sh/@mapbox/vector-tile@2.0.3';
import Pbf from 'https://esm.sh/pbf@4.0.1';

const Z = 14;                  // OpenFreeMap carries every building at zoom 14 (~2 km tiles)
const LOAD_BELOW = 9_000;      // metres above ground at which tiles around the view are loaded
const MAX_TILES = 140;

// Stone, concrete and render tones for buildings OpenStreetMap gives no colour for
const PALETTE = [[0.93, 0.91, 0.87], [0.87, 0.85, 0.81], [0.81, 0.81, 0.80], [0.91, 0.87, 0.80], [0.76, 0.75, 0.74], [0.89, 0.89, 0.88]];
const IVORY = [0.94, 0.92, 0.88];

// Facade: window bands on walls, plain roofs. Positions are converted to a local east-north-up
// frame on the CPU so the window grid stays sharp and fixed to the building as the camera moves.
const FACADE = `
in vec4 v_color;
float hash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
czm_material czm_getMaterial(czm_materialInput mi) {
  czm_material m = czm_getDefaultMaterial(mi);
  vec3 base = czm_gammaCorrect(vec4(v_color.rgb, 1.0)).rgb;
  mat3 eyeToLocal = mat3(eyeCol0, eyeCol1, eyeCol2);
  vec3 p = camLocal + eyeToLocal * (-mi.positionToEyeEC);
  vec3 n = normalize(eyeToLocal * mi.normalEC);
  m.diffuse = base; m.specular = 0.03; m.shininess = 8.0;
  if (n.z > 0.6) { m.diffuse = base * 0.88; return m; }          // roof
  float u = dot(p.xy, normalize(vec2(-n.y, n.x))) / 3.1;       // window columns every 3.1 m
  float v = p.z / 3.6;                                           // floors every 3.6 m
  float fu = fwidth(u), fv = fwidth(v);
  float cu = fract(u), cv = fract(v);
  // towers (alpha < 1) get near full-height curtain-wall glass, lower buildings punched windows
  bool tower = v_color.a < 0.75;
  float x0 = tower ? 0.06 : 0.17, x1 = tower ? 0.94 : 0.83, y0 = tower ? 0.14 : 0.30, y1 = tower ? 0.94 : 0.86;
  float pattern = smoothstep(x0 - fu, x0 + fu, cu) * (1.0 - smoothstep(x1 - fu, x1 + fu, cu))
                * smoothstep(y0 - fv, y0 + fv, cv) * (1.0 - smoothstep(y1 - fv, y1 + fv, cv));
  // far away the grid is too fine to draw, so blend to its average: walls still read as glass
  float coverage = (x1 - x0) * (y1 - y0);
  float far = smoothstep(0.18, 0.4, max(fu, fv));
  float win = mix(pattern, coverage, far) * step(0.6, p.z);
  float fres = pow(1.0 - abs(dot(normalize(mi.positionToEyeEC), mi.normalEC)), 3.0);
  float r = mix(hash12(floor(vec2(u, v))), 0.5, far);   // per-pane variation, averaged when far to avoid shimmer
  vec3 glass = mix(vec3(0.17, 0.21, 0.26), vec3(0.58, 0.66, 0.74), clamp(fres + r * 0.28, 0.0, 1.0));
  m.diffuse = mix(base, glass, win);
  m.specular = mix(0.03, 0.45, win); m.shininess = mix(8.0, 60.0, win);
  return m;
}`;
const VS = `
in vec3 position3DHigh; in vec3 position3DLow; in vec3 normal; in vec4 color; in float batchId;
out vec3 v_positionEC; out vec3 v_normalEC; out vec4 v_color;
void main() {
  vec4 p = czm_computePosition();
  v_positionEC = (czm_modelViewRelativeToEye * p).xyz;
  v_normalEC = czm_normal * normal;
  v_color = color;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;
const FS = `
in vec3 v_positionEC; in vec3 v_normalEC;
void main() {
  vec3 toEye = -v_positionEC;
  czm_materialInput mi;
  mi.normalEC = normalize(v_normalEC);
  mi.positionToEyeEC = toEye;
  czm_material m = czm_getMaterial(mi);
  out_FragColor = czm_phong(normalize(toEye), m, czm_lightDirectionEC);
}`;

export function initBuildings(C, viewer) {
  const { scene, camera } = viewer;
  const collection = scene.primitives.add(new C.PrimitiveCollection());
  const tiles = new Map();     // key -> { primitive, x, y }
  let tileUrl = null, enabled = true, busy = 0;
  const ready = fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => { tileUrl = j.tiles[0]; update(); })
    .catch(() => console.warn('3D buildings unavailable: could not reach OpenFreeMap'));

  const material = new C.Material({
    fabric: { type: 'BuildingFacade', uniforms: { eyeCol0: new C.Cartesian3(1, 0, 0), eyeCol1: new C.Cartesian3(0, 1, 0), eyeCol2: new C.Cartesian3(0, 0, 1), camLocal: new C.Cartesian3() }, source: FACADE },
    translucent: false,
  });
  const vertexFormat = C.MaterialAppearance.MaterialSupport.BASIC.vertexFormat;
  const appearance = () => new C.MaterialAppearance({
    material, vertexShaderSource: VS, fragmentShaderSource: FS, translucent: false, closed: true,
    materialSupport: C.MaterialAppearance.MaterialSupport.BASIC,
  });

  // Shade the buildings from a light that follows the camera, so they read well at any hour or place
  const light = new C.DirectionalLight({ direction: new C.Cartesian3(1, 0, 0), intensity: 2.4 });
  scene.light = light;
  const d = new C.Cartesian3(), r = new C.Cartesian3(), u = new C.Cartesian3();
  // Local frame for the facade grid; re-anchored only when the camera is high or far away
  let origin = null, toLocal = new C.Matrix4();
  const m3a = new C.Matrix3(), m3b = new C.Matrix3(), m3c = new C.Matrix3();
  scene.preRender.addEventListener(() => {
    C.Cartesian3.multiplyByScalar(camera.rightWC, 0.75, r);
    C.Cartesian3.multiplyByScalar(camera.upWC, -0.45, u);
    C.Cartesian3.add(camera.directionWC, r, d);
    C.Cartesian3.add(d, u, d);
    C.Cartesian3.normalize(d, light.direction);

    const h = camera.positionCartographic.height;
    const ground = C.Cartesian3.fromRadians(camera.positionCartographic.longitude, camera.positionCartographic.latitude, 0);
    if (!origin || (h > LOAD_BELOW && C.Cartesian3.distance(origin, ground) > 5_000) || C.Cartesian3.distance(origin, ground) > 40_000) {
      origin = ground;
      C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(origin), toLocal);
    }
    C.Matrix4.multiplyByPoint(toLocal, camera.positionWC, material.uniforms.camLocal);
    C.Matrix4.getMatrix3(toLocal, m3a);
    C.Matrix4.getMatrix3(camera.inverseViewMatrix, m3b);
    C.Matrix3.multiply(m3a, m3b, m3c);
    const U = material.uniforms;   // Cesium materials take no mat3 uniforms, so pass the columns
    C.Matrix3.getColumn(m3c, 0, U.eyeCol0); C.Matrix3.getColumn(m3c, 1, U.eyeCol1); C.Matrix3.getColumn(m3c, 2, U.eyeCol2);
  });

  const lon2x = lon => Math.floor((lon + 180) / 360 * 2 ** Z);
  const lat2y = lat => { const s = Math.sin(lat * Math.PI / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z); };

  function focusPoint() {
    const c = scene.canvas;
    const p = camera.pickEllipsoid(new C.Cartesian2(c.clientWidth / 2, c.clientHeight * 0.55));
    return C.Cartographic.fromCartesian(p || camera.positionWC);
  }

  // Skip loading while the camera sweeps quickly over a city: those tiles would only clog the queue
  let last = null, retry = 0;
  function update() {
    collection.show = enabled;
    const h = camera.positionCartographic.height;
    if (!tileUrl || !enabled || h > LOAD_BELOW) return;
    const f = focusPoint();
    const cx = lon2x(C.Math.toDegrees(f.longitude)), cy = lat2y(C.Math.toDegrees(f.latitude));
    const now = performance.now();
    if (last && now - last.t < 1000) {
      const speed = Math.hypot(cx - last.cx, cy - last.cy) / ((now - last.t) / 1000);
      if (speed > 1.5) { last = { cx, cy, t: now }; clearTimeout(retry); retry = setTimeout(update, 400); return; }
    }
    last = { cx, cy, t: now };
    const R = h < 2500 ? 1 : 2;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) load(cx + dx, cy + dy);
    // drop the farthest tiles once the cache is full
    if (tiles.size > MAX_TILES) {
      [...tiles.entries()].map(([k, t]) => [k, t, Math.hypot(t.x - cx, t.y - cy)]).sort((a, b) => b[2] - a[2])
        .slice(0, tiles.size - MAX_TILES).forEach(([k, t]) => { if (t.primitive) collection.remove(t.primitive); tiles.delete(k); });
    }
  }

  function colourOf(props, i, tall) {
    const c = props.colour && C.Color.fromCssColorString(String(props.colour).trim());
    const rgb = c ? [c.red, c.green, c.blue] : PALETTE[i % PALETTE.length];
    // soften recorded colours toward ivory so the city keeps one calm palette
    const k = c ? 0.7 : 0;
    return new C.Color(...rgb.map((v, j) => v * (1 - k) + IVORY[j] * k), tall ? 0.5 : 1);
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
        const props = feat.properties;
        if (props.hide_3d === true || props.hide_3d === 'true') continue;
        const top = Math.max(Number(props.render_height) || 6, 3);
        const base = Number(props.render_min_height) || 0;
        if (top <= base) continue;
        const geo = feat.toGeoJSON(x, y, Z).geometry;
        const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
        const color = C.ColorGeometryInstanceAttribute.fromColor(colourOf(props, (x * 31 + y * 17 + i) >>> 0, top - base > 40));
        for (const rings of polys) {
          const toPos = ring => C.Cartesian3.fromDegreesArray(ring.slice(0, -1).flat());
          if (rings[0].length < 4) continue;
          instances.push(new C.GeometryInstance({
            geometry: new C.PolygonGeometry({
              polygonHierarchy: new C.PolygonHierarchy(toPos(rings[0]), rings.slice(1).filter(r => r.length >= 4).map(r => new C.PolygonHierarchy(toPos(r)))),
              height: base, extrudedHeight: top, vertexFormat,
            }),
            attributes: { color },
          }));
        }
      }
      if (!instances.length || !tiles.has(key)) return;
      entry.primitive = collection.add(new C.Primitive({
        geometryInstances: instances, appearance: appearance(), shadows: C.ShadowMode.DISABLED,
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
    // Load the blocks around a site ahead of time, so they are ready when the camera arrives
    async prefetch(lon, lat) {
      await ready;
      if (!tileUrl) return;
      const cx = lon2x(lon), cy = lat2y(lat);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) await load(cx + dx, cy + dy);
    },
    get loading() { return busy > 0; },
  };
}
