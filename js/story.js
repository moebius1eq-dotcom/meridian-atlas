// Scroll-driven tour: each chapter is a camera keyframe, and scrolling glides the camera
// between them — from orbit down to each site, then back out to hand over the globe.
import { PROJECTS, fmtMoney, fmtDate, esc } from './data.js';

// Route around the world, in story order
export const ROUTE = ['northlight-terminal', 'harbourline-tower', 'savanna-science-museum', 'tidewater-campus', 'aoyama-vertical', 'kestrel-crossing', 'arena-solara'];
// How each site is framed: range (m), heading and pitch (deg); the camera orbits by `drift` degrees while you read
const SHOTS = {
  tower: { range: 1900, heading: 25, pitch: -24, drift: 30 },
  bridge: { range: 3600, heading: 60, pitch: -22, drift: 22 },
  stadium: { range: 1700, heading: 15, pitch: -32, drift: 30 },
  terminal: { range: 2600, heading: -20, pitch: -28, drift: 24 },
  campus: { range: 1500, heading: 30, pitch: -34, drift: 30 },
};
const ACCENT = {   // one italic word per chapter title
  'Harbourline Tower': ['Harbourline', 'Tower'], 'Kestrel Crossing': ['Kestrel', 'Crossing'], 'Arena Solara': ['Arena', 'Solara'],
  'Northlight Terminal': ['Northlight', 'Terminal'], 'Tidewater Campus': ['Tidewater', 'Campus'], 'Aoyama Vertical': ['Aoyama', 'Vertical'],
  'Savanna Science Museum': ['Savanna Science', 'Museum'],
};
const EARTH_R = 6_371_000;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function initStory({ C, viewer, root, chapterLabel, onExplore }) {
  const { camera, scene } = viewer;
  const projects = ROUTE.map(id => PROJECTS.find(p => p.id === id)).filter(Boolean)
    .concat(PROJECTS.filter(p => !ROUTE.includes(p.id)));
  const total = PROJECTS.reduce((s, p) => s + p.budget, 0);
  const countries = new Set(PROJECTS.map(p => p.country)).size;
  const onTrack = PROJECTS.filter(p => p.status === 'On track').length;
  const avg = Math.round(PROJECTS.reduce((s, p) => s + p.progress, 0) / PROJECTS.length);

  // ── Chapters ──────────────────────────────────────────────────────────────
  const first = projects[0];
  const keys = [];
  const html = [];

  keys.push({ lon: 22, lat: 24, range: 19_000_000, heading: 0, pitch: -90, shift: 0.42, spin: true, label: '' });
  html.push(`
    <section class="ch ch-hero">
      <p class="kicker">Meridian Development Group — Portfolio, ${new Date().getFullYear()}</p>
      <h1>We build the places cities are <em>remembered</em> by.</h1>
      <p class="lede">${cap(WORDS[PROJECTS.length] || PROJECTS.length)} landmark projects across ${WORDS[countries] || countries} countries, ${fmtMoney(total)} in active construction. Scroll to visit each site.</p>
      <div class="scroll-cue" aria-hidden="true"><span></span>Scroll</div>
    </section>`);

  keys.push({ lon: 40, lat: 22, range: 19_000_000, heading: 0, pitch: -90, shift: -0.42, label: 'The portfolio' });
  html.push(`
    <section class="ch ch-right">
      <div class="block">
        <p class="kicker">The portfolio</p>
        <p class="bignum">${fmtMoney(total)}</p>
        <p class="lede">in towers, bridges, terminals and civic buildings now on site — tracked here as they rise, from the first pile to handover.</p>
        <dl class="rows">
          <div><dt>Average completion</dt><dd>${avg}%</dd></div>
          <div><dt>On schedule</dt><dd>${onTrack} of ${PROJECTS.length}</dd></div>
          <div><dt>Countries</dt><dd>${countries}</dd></div>
        </dl>
      </div>
    </section>`);

  projects.forEach((p, i) => {
    const s = SHOTS[p.type] || SHOTS.campus;
    keys.push({ lon: p.lon, lat: p.lat, range: s.range, heading: s.heading, pitch: s.pitch, drift: s.drift, shift: 0.2, label: `${pad(i + 1)} — ${p.city}` });
    const [plain, ital] = ACCENT[p.name] || [p.name, ''];
    html.push(`
      <section class="ch ch-site">
        <article class="site-card">
          <p class="kicker"><span>${pad(i + 1)} / ${pad(projects.length)}</span>${esc(p.city)}, ${esc(p.country)}</p>
          <h2>${esc(plain)}${ital ? ` <em>${esc(ital)}</em>` : ''}</h2>
          <p class="sector">${esc(p.sector)}</p>
          <p class="body">${esc(p.summary)}</p>
          <dl class="facts">
            <div><dt>Complete</dt><dd>${p.progress}%</dd></div>
            <div><dt>Value</dt><dd>${fmtMoney(p.budget)}</dd></div>
            <div><dt>Handover</dt><dd>${fmtDate(p.handover, { month: 'short', year: 'numeric' })}</dd></div>
          </dl>
          <div class="progress"><i style="width:${p.progress}%"></i></div>
          <a class="pill" href="project.html?id=${p.id}">Open the project <span aria-hidden="true">→</span></a>
        </article>
      </section>`);
  });

  keys.push({ lon: first.lon - 40, lat: 20, range: 22_000_000, heading: 0, pitch: -90, shift: 0, lift: 0.62, spin: true, label: 'Explore' });
  html.push(`
    <section class="ch ch-end">
      <p class="kicker">Your turn</p>
      <h2>Every site, <em>live</em>. Go anywhere.</h2>
      <p class="lede">Spin the globe, search any address, or dive to street level and see each project in 3D.</p>
      <button class="pill big" data-explore>Explore the globe <span aria-hidden="true">→</span></button>
      <p class="copyright">© ${new Date().getFullYear()} Multiplicity LLC. All rights reserved.</p>
    </section>`);

  root.innerHTML = html.join('');
  root.querySelectorAll('[data-explore]').forEach(b => b.addEventListener('click', onExplore));
  const sections = [...root.querySelectorAll('.ch')];

  // fade chapters in as they arrive
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('in', e.isIntersecting)), { threshold: 0.25 });
  sections.forEach(s => io.observe(s));

  // ── Scroll position → keyframe index ────────────────────────────────────────
  let centers = [];
  function measure() {
    centers = sections.map(s => s.offsetTop + s.offsetHeight / 2 - innerHeight / 2);
  }
  function targetPos() {
    const y = scrollY;
    if (y <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) {
      if (y < centers[i + 1]) return i + (y - centers[i]) / (centers[i + 1] - centers[i]);
    }
    return centers.length - 1;
  }
  addEventListener('resize', measure);
  measure();

  // ── Camera interpolation ────────────────────────────────────────────────────
  const toVec = k => C.Cartesian3.normalize(C.Cartesian3.fromDegrees(k.lon, k.lat, 0), new C.Cartesian3());
  const vecs = keys.map(toVec);
  const ease = f => { const t = Math.min(Math.max((f - 0.18) / 0.64, 0), 1); return t * t * (3 - 2 * t); };   // hold still near each chapter
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => ((b - a + 540) % 360) - 180;
  const tmp = new C.Cartesian3();
  let pos = 0, active = true, t0 = performance.now(), last = performance.now();

  function frameAt(s, time) {
    const i = Math.min(Math.floor(s), keys.length - 1), j = Math.min(i + 1, keys.length - 1);
    const f = s - i, e = ease(f);
    const A = keys[i], B = keys[j];
    // great-circle path between the two sites
    const theta = C.Cartesian3.angleBetween(vecs[i], vecs[j]);
    let dir;
    if (theta < 1e-6) dir = vecs[i];
    else {
      const a = Math.sin((1 - e) * theta) / Math.sin(theta), b = Math.sin(e * theta) / Math.sin(theta);
      dir = C.Cartesian3.add(C.Cartesian3.multiplyByScalar(vecs[i], a, new C.Cartesian3()), C.Cartesian3.multiplyByScalar(vecs[j], b, tmp), new C.Cartesian3());
    }
    const carto = C.Cartographic.fromCartesian(C.Cartesian3.multiplyByScalar(C.Cartesian3.normalize(dir, dir), EARTH_R, dir));
    let lon = C.Math.toDegrees(carto.longitude), lat = C.Math.toDegrees(carto.latitude);
    // hop up and over when the next site is far away
    const hop = Math.sin(Math.PI * e) * theta * EARTH_R * 1.25;
    const range = Math.exp(lerp(Math.log(A.range), Math.log(B.range), e)) + hop;
    const up = Math.min(1, hop / 1_500_000);
    // heading drifts while a chapter is on screen, so the camera slowly orbits the site
    const hA = A.heading + (A.drift || 0) * (s - i), hB = B.heading + (B.drift || 0) * (s - j);
    const heading = A.heading === undefined ? 0 : hA + angDiff(hA, hB) * e;
    const pitch = lerp(lerp(A.pitch, B.pitch, e), -90, up);
    const shift = lerp(A.shift, B.shift, e) * (innerWidth > 900 ? 1 : 0);
    const lift = lerp(A.lift || 0, B.lift || 0, e);
    // the opening globe turns slowly on its own
    const spinW = (A.spin ? 1 - e : 0) + (B.spin ? e : 0);
    lon -= spinW * ((((time / 1000) * 1.6) % 360 + 540) % 360 - 180);
    return { lon, lat, range, heading, pitch, shift, lift };
  }

  function apply(v) {
    const target = C.Cartesian3.fromDegrees(v.lon, v.lat, 0);
    camera.lookAt(target, new C.HeadingPitchRange(C.Math.toRadians(v.heading), C.Math.toRadians(Math.min(v.pitch, -5)), v.range));
    camera.lookAtTransform(C.Matrix4.IDENTITY);
    // move the subject off-centre so the text has room
    if (v.shift) camera.moveLeft(v.range * v.shift * (v.pitch < -80 ? 0.55 : 1));
    if (v.lift) camera.moveUp(v.range * v.lift * 0.55);   // sink the globe below the closing text
  }

  scene.preRender.addEventListener(() => {
    if (!active) return;
    const now = performance.now(), dt = Math.min((now - last) / 1000, 0.25); last = now;
    pos += (targetPos() - pos) * (1 - Math.exp(-dt * 5));   // smooth, frame-rate independent
    apply(frameAt(pos, performance.now() - t0));
    const k = keys[Math.round(pos)];
    chapterLabel.textContent = k?.label || '';
  });

  return {
    start() { active = true; measure(); pos = targetPos(); },
    stop() { active = false; chapterLabel.textContent = ''; },
    get active() { return active; },
  };
}

const pad = n => String(n).padStart(2, '0');
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
