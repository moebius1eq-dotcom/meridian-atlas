import { PROJECTS, fmtMoney, statusClass, esc } from './data.js';
import { initBuildings } from './buildings.js';
import { GOOGLE_MAPS_API_KEY } from './config.js';
import { initStory, ROUTE } from './story.js';
import { prefetchSites } from './prefetch.js';
import { initClouds } from './clouds.js';

const C = window.Cesium;
const $ = id => document.getElementById(id);

// ── Imagery sources ──────────────────────────────────────────────────────────
// From orbit: NASA Blue Marble with clouds (8192×4096, NASA Visible Earth).
// Mid-zoom: NASA Blue Marble shaded relief and ocean floor, cloud-free (8192×4096, NASA GIBS).
const ORBIT_IMAGE = ['assets/earth-clouds-8k.jpg', 'NASA Blue Marble'];
const RELIEF_IMAGE = ['assets/earth-relief-8k.jpg', 'NASA Blue Marble relief'];
// Night side: NASA Black Marble city lights (VIIRS, 8192×4096, NASA GIBS)
const NIGHT_IMAGE = ['assets/earth-night-8k.jpg', 'NASA Black Marble'];
// Close-up views fade in as you zoom toward the ground
const SATELLITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const PLACE_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const STREET_MAP = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

const GLOBE_HEIGHT = 12_500_000;

// ── Viewer ───────────────────────────────────────────────────────────────────
const viewer = new C.Viewer('cesium', {
  baseLayer: false, animation: false, timeline: false, baseLayerPicker: false, geocoder: false,
  homeButton: false, sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false,
  infoBox: false, selectionIndicator: false, skyBox: false, creditContainer: $('credits'),
  contextOptions: { webgl: { alpha: true } }, msaaSamples: 4,
});
const { scene, camera } = viewer;
viewer.useBrowserRecommendedResolution = false;   // full-resolution rendering on retina screens
scene.backgroundColor = C.Color.TRANSPARENT;
if (scene.sun) scene.sun.show = false;
if (scene.moon) scene.moon.show = false;
scene.globe.baseColor = C.Color.fromCssColorString('#cfd8dc');
scene.skyAtmosphere.show = false;   // its glow draws a dark rim against the ivory page

// Real time and the real sun: the clock runs at 1× from now, so the day/night line sits where it
// does on Earth right now and creeps west as the minutes pass
viewer.clock.currentTime = C.JulianDate.now();
viewer.clock.multiplier = 1;
viewer.clock.shouldAnimate = true;
scene.light = new C.SunLight();
const globe = scene.globe;
globe.enableLighting = true;
globe.dynamicAtmosphereLighting = true;
globe.dynamicAtmosphereLightingFromSun = true;
// Cesium only shades the far-away globe by default; keep day and night at every height, so a city
// at night is dark even at street level
globe.lightingFadeOutDistance = 1; globe.lightingFadeInDistance = 2;
globe.showGroundAtmosphere = false;   // its night shading would paint over the city lights
scene.globe.maximumScreenSpaceError = 1.5;
scene.globe.tileCacheSize = 1000;   // keep visited sites in memory so revisiting is instant
const ssc = scene.screenSpaceCameraController;
ssc.minimumZoomDistance = 120;
ssc.maximumZoomDistance = 40_000_000;

const layers = viewer.imageryLayers;
const nasaLayer = ([url, credit]) => C.ImageryLayer.fromProviderAsync(C.SingleTileImageryProvider.fromUrl(url, { credit }));
layers.add(nasaLayer(RELIEF_IMAGE));
// Blue Marble with its own (static) clouds: only used if the live cloud map can't be reached
const orbitLayer = nasaLayer(ORBIT_IMAGE);
layers.add(orbitLayer);
let bakedClouds = false;
$('earth-credit').textContent = 'Earth imagery: NASA · Live clouds: Matt Eason, EUMETSAT, NOAA';

const satLayer = layers.addImageryProvider(new C.UrlTemplateImageryProvider({
  url: SATELLITE, maximumLevel: 19, credit: 'Imagery © Esri, Maxar, Earthstar Geographics',
}));
const labelLayer = layers.addImageryProvider(new C.UrlTemplateImageryProvider({
  url: PLACE_LABELS, maximumLevel: 19, credit: 'Labels © Esri',
}));
const mapLayer = layers.addImageryProvider(new C.UrlTemplateImageryProvider({
  url: STREET_MAP, maximumLevel: 19, credit: 'Map © Esri, HERE, Garmin, OpenStreetMap contributors',
}));
const nightLayer = nasaLayer(NIGHT_IMAGE);
nightLayer.dayAlpha = 0; nightLayer.nightAlpha = 1;   // city lights only where it is night
nightLayer.brightness = 2.6; nightLayer.contrast = 1.5; nightLayer.gamma = 0.7;   // deep night, bright cities
layers.add(nightLayer);
layers.raiseToTop(labelLayer);

const clouds = initClouds(C, viewer);
clouds.ready.catch(() => { bakedClouds = true; console.warn('Live clouds unavailable, using NASA Blue Marble clouds'); });
let basemap = 'sat';
function setBasemap(b) {
  basemap = b;
  $('base-sat').setAttribute('aria-pressed', b === 'sat');
  $('base-map').setAttribute('aria-pressed', b === 'map');
}
$('base-sat').onclick = () => setBasemap('sat');
$('base-map').onclick = () => setBasemap('map');

// 3D: photorealistic Google tiles when a key is set in config.js, otherwise OpenStreetMap buildings
let google3D = null;
const buildings = initBuildings(C, viewer);
const googleReady = GOOGLE_MAPS_API_KEY
  ? C.createGooglePhotorealistic3DTileset({ key: GOOGLE_MAPS_API_KEY })
    .then(t => {
      google3D = scene.primitives.add(t);
      buildings.setEnabled(false);
      // Google's cities sit on real terrain, so lift each flag onto the actual ground
      markers.forEach(m => ground(sitePoint(m.p)).then(pos => { m.pos = pos; }));
    })
    .catch(e => console.warn('Google 3D tiles unavailable, using OpenStreetMap buildings', e))
  : Promise.resolve();

// Real ground position under a point (Google terrain + buildings), or sea level without Google tiles
async function ground(pos) {
  if (!google3D) return pos;
  try {
    const [hit] = await scene.clampToHeightMostDetailed([pos.clone()]);
    return hit || pos;
  } catch { return pos; }
}
// What's under a screen pixel: the 3D surface when Google tiles are showing, else the globe
function pickGround(win) {
  if (google3D?.show && scene.pickPositionSupported) {
    const p = scene.pickPosition(win);
    if (p) return p;
  }
  return camera.pickEllipsoid(win);
}

const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

// ── Camera helpers ───────────────────────────────────────────────────────────
const height = () => camera.positionCartographic.height;
const sitePoint = p => C.Cartesian3.fromDegrees(p.lon, p.lat, 0);

function flyGlobe(lon = 32, lat = 18, duration = 2) {
  camera.flyTo({ destination: C.Cartesian3.fromDegrees(lon, lat, GLOBE_HEIGHT), duration });
}
function flyRegion(p) {
  camera.flyTo({ destination: C.Cartesian3.fromDegrees(p.lon, p.lat, 3_200_000), duration: 2 });
}
async function flySite(p, duration = 3.2) {
  await googleReady;
  const target = await ground(sitePoint(p));
  camera.flyToBoundingSphere(new C.BoundingSphere(target, 300), {
    offset: new C.HeadingPitchRange(C.Math.toRadians(20), C.Math.toRadians(-30), 1300),
    duration,
  });
}
// ── Free exploration: tilt, double-click, place search ───────────────────────
function screenCentre() {
  const c = scene.canvas;
  return pickGround(new C.Cartesian2(c.clientWidth / 2, c.clientHeight / 2));
}
function orbitTo(target, pitchDeg, range, duration = 1.4) {
  camera.flyToBoundingSphere(new C.BoundingSphere(target, 0), {
    offset: new C.HeadingPitchRange(camera.heading, C.Math.toRadians(pitchDeg), range), duration,
  });
}
const isTilted = () => camera.pitch > C.Math.toRadians(-70);
$('tilt').onclick = () => {
  stopSpin();
  const target = screenCentre(); if (!target) return;
  const range = C.Cartesian3.distance(camera.positionWC, target);
  orbitTo(target, isTilted() ? -90 : -38, Math.min(range, 30_000));
};
new C.ScreenSpaceEventHandler(scene.canvas).setInputAction(e => {
  stopSpin();
  const target = pickGround(e.position); if (!target) return;
  const range = Math.max(C.Cartesian3.distance(camera.positionWC, target) * 0.3, 700);   // stay above the rooftops
  // tilt into a 3D view once you're down at city scale
  const pitch = range < 15_000 ? -35 : C.Math.toDegrees(camera.pitch);
  orbitTo(target, pitch, range, 1.6);
}, C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

const placeMsg = $('place-msg');
$('place-search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('place-q').value.trim(); if (!q) return;
  stopSpin(); closeCard();
  placeMsg.hidden = false; placeMsg.textContent = 'Searching…';
  try {
    // OpenStreetMap Nominatim: searches on Enter only, as its usage policy asks
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`);
    const [hit] = await r.json();
    if (!hit) { placeMsg.textContent = `No place found for “${q}”.`; return; }
    placeMsg.hidden = true;
    const [s, n, w, ea] = hit.boundingbox.map(Number);
    const target = await ground(C.Cartesian3.fromDegrees(Number(hit.lon), Number(hit.lat)));
    const span = C.Cartesian3.distance(C.Cartesian3.fromDegrees(w, s), C.Cartesian3.fromDegrees(ea, n));
    const range = Math.min(Math.max(span * 1.6, 1500), 4_000_000);
    camera.flyToBoundingSphere(new C.BoundingSphere(target, 0), {
      offset: new C.HeadingPitchRange(0, C.Math.toRadians(range < 20_000 ? -35 : -90), range), duration: 3,
    });
  } catch { placeMsg.textContent = 'Search is unavailable right now.'; }
});
$('place-q').addEventListener('input', () => { placeMsg.hidden = true; });

$('zoom-in').onclick = () => { stopSpin(); camera.zoomIn(height() * 0.45); };
$('zoom-out').onclick = () => { stopSpin(); camera.zoomOut(height() * 0.8); };
$('home').onclick = () => {
  closeCard();
  const c = camera.positionCartographic;
  flyGlobe(C.Math.toDegrees(c.longitude), 18);
};

// Slow idle rotation until the viewer takes the controls
let spinning = false;
function stopSpin() { spinning = false; }
viewer.clock.onTick.addEventListener(() => {
  if (spinning && mode === 'explore' && height() > 6_000_000) camera.rotate(C.Cartesian3.UNIT_Z, -0.00045);
});
for (const ev of ['pointerdown', 'wheel', 'touchstart']) $('map').addEventListener(ev, stopSpin, { passive: true });

// ── Panel ────────────────────────────────────────────────────────────────────
const countries = new Set(PROJECTS.map(p => p.country)).size;
$('panel-sub').textContent = `${PROJECTS.length} projects in ${countries} countries`;

const total = PROJECTS.reduce((s, p) => s + p.budget, 0);
const avg = Math.round(PROJECTS.reduce((s, p) => s + p.progress, 0) / PROJECTS.length);
const onTrack = PROJECTS.filter(p => p.status === 'On track').length;
const soon = PROJECTS.filter(p => new Date(p.handover).getFullYear() <= 2027).length;
$('stats').innerHTML = [
  [fmtMoney(total), 'Portfolio value'],
  [avg + '%', 'Average completion'],
  [`${onTrack} of ${PROJECTS.length}`, 'On schedule'],
  [soon, 'Handovers by 2027'],
].map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');

const plist = $('plist');
function renderList(q = '') {
  q = q.trim().toLowerCase();
  const rows = PROJECTS.filter(p => !q || `${p.name} ${p.city} ${p.country} ${p.sector}`.toLowerCase().includes(q));
  plist.innerHTML = rows.map(p => `
    <li><button class="prow" data-id="${p.id}">
      <span class="prow-main"><b>${esc(p.name)}</b><small>${esc(p.city)}, ${esc(p.country)}</small></span>
      <span class="prow-side"><span class="pct">${p.progress}%</span><i class="dot ${statusClass(p.status)}" title="${esc(p.status)}"></i></span>
    </button></li>`).join('') || '<li class="empty">No projects match that search.</li>';
  markActive();
}
$('search').addEventListener('input', e => renderList(e.target.value));
plist.addEventListener('click', e => {
  const b = e.target.closest('.prow'); if (!b) return;
  const p = PROJECTS.find(x => x.id === b.dataset.id);
  stopSpin(); openCard(p); flyRegion(p);
});

// ── Markers (HTML, positioned over the globe every frame) ───────────────────
const FLAG = `<svg class="flag" viewBox="0 0 26 34" aria-hidden="true"><path class="pole" d="M3 2v31"/><path class="cloth" d="M4 3h18l-4.5 5.5L22 14H4z"/><circle class="foot" cx="3" cy="33" r="2"/></svg>`;
const markersEl = $('markers');
const markers = PROJECTS.map(p => {
  const el = document.createElement('button');
  el.className = 'marker';
  el.innerHTML = `${FLAG}<span class="m-label">${esc(p.name)}</span>`;
  el.setAttribute('aria-label', `${p.name}, ${p.city}`);
  el.onclick = e => { e.stopPropagation(); stopSpin(); openCard(p); };
  markersEl.append(el);
  return { p, el, pos: sitePoint(p) };
});

// ── Project card ─────────────────────────────────────────────────────────────
const card = $('card');
let selected = null;
function openCard(p) {
  selected = p;
  card.hidden = false;
  card.innerHTML = `
    <button class="card-x" aria-label="Close">×</button>
    <p class="card-loc">${esc(p.city)}, ${esc(p.country)} · ${esc(p.sector)}</p>
    <h2>${esc(p.name)}</h2>
    <div class="card-row"><span class="status ${statusClass(p.status)}">${esc(p.status)}</span><span class="card-val">${fmtMoney(p.budget)}</span></div>
    <div class="bar"><i style="width:${p.progress}%"></i></div>
    <p class="card-meta">${p.progress}% complete · Next: ${esc(p.nextMilestone)}</p>
    <div class="card-actions">
      <a class="pill" href="project.html?id=${p.id}" data-act="enter">Open project</a>
      <button class="pill ghost" data-act="site">View in 3D</button>
    </div>`;
  card.querySelector('.card-x').onclick = closeCard;
  card.querySelector('[data-act="site"]').onclick = () => flySite(p);
  card.querySelector('[data-act="enter"]').onclick = e => { e.preventDefault(); leaveTo(`project.html?id=${p.id}`); };
  markActive();
}
function closeCard() { selected = null; card.hidden = true; markActive(); }
function markActive() {
  plist.querySelectorAll('.prow').forEach(b => b.classList.toggle('active', selected?.id === b.dataset.id));
  markers.forEach(m => m.el.classList.toggle('active', selected === m.p));
}
function leaveTo(url) { document.body.classList.add('leaving'); setTimeout(() => { location.href = url; }, 300); }
addEventListener('pageshow', () => document.body.classList.remove('leaving'));
new C.ScreenSpaceEventHandler(scene.canvas).setInputAction(() => closeCard(), C.ScreenSpaceEventType.LEFT_CLICK);
renderList();

// Bar shown while looking at a site up close
const sitebar = $('sitebar');
function renderSitebar(p) {
  sitebar.innerHTML = `<div class="sb-text"><p>${esc(p.city)}, ${esc(p.country)}</p><b>${esc(p.name)}</b></div>
    <button class="pill ghost" data-act="globe">Back to globe</button>
    <a class="pill" href="project.html?id=${p.id}">Open project</a>`;
  sitebar.querySelector('[data-act="globe"]').onclick = () => flyGlobe(p.lon, Math.max(-30, Math.min(40, p.lat)), 2.6);
  sitebar.dataset.id = p.id;
}

// ── Per-frame updates ────────────────────────────────────────────────────────
const toWindow = (C.SceneTransforms.worldToWindowCoordinates || C.SceneTransforms.wgs84ToWindowCoordinates).bind(C.SceneTransforms);
const scratch = new C.Cartesian2();
scene.preRender.addEventListener(() => {
  const h = height();
  if (google3D) { google3D.show = h < 60_000; scene.globe.show = !google3D.show; }
  orbitLayer.alpha = bakedClouds ? smooth(4_500_000, 9_000_000, h) : 0;   // fallback clouds clear as you descend
  nightLayer.alpha = smooth(12_000, 120_000, h);   // city lights from orbit; up close the city itself is dark
  orbitLayer.show = orbitLayer.alpha > 0.01;
  const close = smooth(3_500_000, 1_200_000, h);
  satLayer.alpha = basemap === 'sat' ? close : 0;
  labelLayer.alpha = basemap === 'sat' ? smooth(3_000_000, 900_000, h) * 0.95 : 0;
  mapLayer.alpha = basemap === 'map' ? close : 0;
  $('tilt').setAttribute('aria-pressed', isTilted());
  satLayer.show = satLayer.alpha > 0.01;
  labelLayer.show = labelLayer.alpha > 0.01;
  mapLayer.show = mapLayer.alpha > 0.01;
});
scene.postRender.addEventListener(() => {
  const occluder = new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, camera.positionWC);
  const big = height() < 400_000;
  let cardXY = null, nearest = null, nearestD = Infinity;
  for (const m of markers) {
    const xy = occluder.isPointVisible(m.pos) ? toWindow(scene, m.pos, scratch) : undefined;
    if (!xy) { m.el.style.visibility = 'hidden'; continue; }
    m.el.style.visibility = 'visible';
    m.el.style.transform = `translate(${xy.x}px, ${xy.y}px)`;
    m.el.classList.toggle('big', big);
    m.el.classList.toggle('quiet', mode === 'story' && height() > 6_000_000);   // flags only, no labels, on the opening globe
    if (m.p === selected) cardXY = { x: xy.x, y: xy.y };
    const d = C.Cartesian3.distance(camera.positionWC, m.pos);
    if (d < nearestD) { nearestD = d; nearest = m.p; }
  }
  // the card follows its flag
  if (selected) {
    card.style.visibility = cardXY ? 'visible' : 'hidden';
    if (cardXY) {
      const W = markersEl.clientWidth, H = markersEl.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
      const x = cardXY.x + 34 + cw > W - 16 ? cardXY.x - 26 - cw : cardXY.x + 34;
      const y = Math.min(Math.max(cardXY.y - ch / 2 - 20, 76), H - ch - 60);
      card.style.transform = `translate(${x}px, ${y}px)`;
    }
  }
  // the site bar appears once you are down at a project
  const showBar = nearest && nearestD < 60_000;
  if (showBar && sitebar.dataset.id !== nearest.id) renderSitebar(nearest);
  sitebar.hidden = !showBar;
  if (showBar && selected) closeCard();
});

// ── Story ⇄ explore ──────────────────────────────────────────────────────────
let mode = 'story';
const story = initStory({ C, viewer, root: $('story'), chapterLabel: $('nav-chapter'), onExplore: () => setMode('explore') });
function setMode(m) {
  mode = m;
  document.body.classList.toggle('story-mode', m === 'story');
  document.body.classList.toggle('explore-mode', m === 'explore');
  ssc.enableInputs = m === 'explore';
  closeCard();
  if (m === 'explore') {
    story.stop();
    if (!location.search) history.replaceState(null, '', '#explore');
    // from the opening or closing globe, re-centre it and keep it turning until someone grabs it
    if (height() > 6_000_000) {
      const c = camera.positionCartographic;
      flyGlobe(C.Math.toDegrees(c.longitude), 18, 1.4);
      spinning = true;
    }
  } else {
    spinning = false;
    history.replaceState(null, '', location.pathname);
    scrollTo(0, 0);
    story.start();
  }
}
$('to-explore').onclick = () => setMode('explore');
$('to-story').onclick = () => setMode('story');

// ── Start ────────────────────────────────────────────────────────────────────
const focus = PROJECTS.find(p => p.id === new URLSearchParams(location.search).get('site'));
if (focus) {
  setMode('explore');
  spinning = false;
  camera.setView({ destination: C.Cartesian3.fromDegrees(focus.lon, focus.lat, GLOBE_HEIGHT) });
  setTimeout(() => flySite(focus, 4), 500);
} else if (location.hash === '#explore') {
  setMode('explore');
  camera.setView({ destination: C.Cartesian3.fromDegrees(32, 18, GLOBE_HEIGHT) });
} else {
  setMode('story');
}

// Download every site's imagery and buildings in the background, in story order (the site
// being opened goes first), so each one is ready before the camera gets there
const order = [focus, ...ROUTE.map(id => PROJECTS.find(p => p.id === id)), ...PROJECTS].filter((p, i, a) => p && a.indexOf(p) === i);
setTimeout(() => prefetchSites(order, { imagery: SATELLITE, labels: PLACE_LABELS, buildings }), 1200);
