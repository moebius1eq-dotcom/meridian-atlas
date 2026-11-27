import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getProject, fmtMoney, fmtDate, statusClass, esc } from './data.js';
import { buildModel } from './models.js';
import { drawingSVG } from './drawings.js';

const $ = id => document.getElementById(id);
const p = getProject(new URLSearchParams(location.search).get('id'));

if (!p) {
  $('main').innerHTML = `<div class="notfound"><div><h1>That project isn't in the portfolio.</h1><a class="btn" href="index.html">Back to the globe</a></div></div>`;
  $('name').textContent = 'Project not found';
  $('status').remove();
  $('site-link').remove();
} else {
  document.title = `${p.name} — Meridian`;
  $('name').textContent = p.name;
  $('loc').textContent = `${p.city}, ${p.country} — ${p.sector}`;
  $('site-link').href = `index.html?site=${p.id}`;
  $('status').textContent = p.status;
  $('status').classList.add(statusClass(p.status));
  renderOverview(); renderTabs(); initViewer();
}

// ── Overview ─────────────────────────────────────────────────────────────────
function renderOverview() {
  $('summary').textContent = p.summary;
  $('team').innerHTML = [['Architect', p.architect], ['Contractor', p.contractor], ['Started', fmtDate(p.start, { month: 'long', year: 'numeric' })]]
    .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  const months = Math.max(0, Math.round((new Date(p.handover) - Date.now()) / (864e5 * 30.44)));
  $('kpis').innerHTML = `
    <div class="kpi"><span>Completion</span><b>${p.progress}%</b><div class="bar"><i style="width:${p.progress}%"></i></div><small>${esc(p.status)}</small></div>
    <div class="kpi"><span>Budget</span><b>${fmtMoney(p.budget)}</b><div class="bar"><i style="width:${Math.round(p.spent / p.budget * 100)}%"></i></div><small>${fmtMoney(p.spent)} spent · ${Math.round(p.spent / p.budget * 100)}%</small></div>
    <div class="kpi"><span>Handover</span><b>${fmtDate(p.handover, { month: 'short', year: 'numeric' })}</b><small>${months} months to go</small></div>
    <div class="kpi"><span>Next milestone</span><b class="small">${esc(p.nextMilestone)}</b></div>`;
}

// ── Tabs: updates, drawings, proposals, materials ────────────────────────────
function renderTabs() {
  const tabs = [['updates', 'Recent updates', p.updates.length], ['drawings', 'Drawings', p.drawings.length], ['proposals', 'Proposals', p.proposals.length], ['materials', 'Materials', p.materials.length]];
  $('tabs').innerHTML = tabs.map(([id, label, n]) => `<button role="tab" data-tab="${id}" aria-controls="panel-${id}">${label}<span class="count">${n}</span></button>`).join('');
  const select = id => {
    if (!tabs.some(t => t[0] === id)) id = 'updates';
    tabs.forEach(([t]) => { $(`panel-${t}`).hidden = t !== id; });
    $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === id));
  };
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { history.replaceState(null, '', '#' + b.dataset.tab); select(b.dataset.tab); } });
  select(location.hash.slice(1));

  $('panel-updates').innerHTML = `<ul class="feed">${p.updates.map(u => `
    <li><time datetime="${u.date}">${fmtDate(u.date, { day: 'numeric', month: 'short' })}</time>
      <div><span class="tag ${u.tag}">${u.tag}</span><h3>${esc(u.title)}</h3><p>${esc(u.body)}</p><p class="by">${esc(u.by)}</p></div></li>`).join('')}</ul>`;

  $('panel-drawings').innerHTML = `<div class="dgrid">${p.drawings.map((d, i) => `
    <button class="dcard" data-i="${i}">${drawingSVG(d, p)}<div><b>${esc(d.title)}</b><small>${d.no} · Rev ${d.rev} · ${d.scale} · ${fmtDate(d.date)}</small></div></button>`).join('')}</div>`;
  $('panel-drawings').addEventListener('click', e => {
    const c = e.target.closest('.dcard'); if (!c) return;
    const d = p.drawings[c.dataset.i];
    if (d.file) return void window.open(d.file, '_blank', 'noopener');
    openDialog(`<b>${esc(d.title)}</b><small>${d.no} · Rev ${d.rev}</small>`, drawingSVG(d, p));
  });

  $('panel-proposals').innerHTML = `<ul class="docs">${p.proposals.map((d, i) => `
    <li><span class="doc-ico">PDF</span>
      <span class="main"><b>${esc(d.title)}</b><small>${esc(d.by)} · ${fmtDate(d.date)} · ${d.size}</small></span>
      <span class="status ${d.status === 'Approved' ? 'ok' : d.status === 'Draft' ? 'neutral' : 'warn'}">${d.status}</span>
      <button class="btn ghost view" data-i="${i}">View</button></li>`).join('')}</ul>`;
  $('panel-proposals').addEventListener('click', e => {
    const b = e.target.closest('.view'); if (!b) return;
    const d = p.proposals[b.dataset.i];
    if (d.file) return void window.open(d.file, '_blank', 'noopener');
    openDialog(`<b>${esc(d.title)}</b>`, `<p>This is a sample entry with no file attached yet. To link the real document, add <code>file: 'docs/your-file.pdf'</code> to this proposal in <code>js/data.js</code>.</p>`, true);
  });

  $('panel-materials').innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>Material</th><th>Supplier</th><th class="num">Quantity</th><th class="num">Lead time</th><th>Delivered to site</th><th>Status</th></tr></thead>
    <tbody>${p.materials.map(m => `<tr>
      <td><b>${esc(m.name)}</b><small>${esc(m.spec)}</small></td><td>${esc(m.supplier)}</td>
      <td class="num">${m.qty.toLocaleString('en-GB')} ${m.unit}</td><td class="num">${m.lead} wk</td>
      <td><span class="bar"><i style="width:${m.delivered}%"></i></span>${m.delivered}%</td>
      <td><span class="status ${m.delivered >= 100 ? 'ok' : m.delivered > 0 ? 'warn' : 'neutral'}">${m.status}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function openDialog(head, body, small = false) {
  const dlg = $('dlg');
  dlg.className = small ? 'small' : '';
  dlg.innerHTML = `<div class="dlg-head"><span>${head}</span><button class="btn ghost dlg-close">Close</button></div><div class="dlg-body ${small ? 'pad' : ''}">${body}</div>`;
  dlg.querySelector('.dlg-close').onclick = () => dlg.close();
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  dlg.showModal();
}

// ── 3D viewer ────────────────────────────────────────────────────────────────
function initViewer() {
  const canvas = $('model'), host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: Math.PI / 2 - 0.04, autoRotate: true, autoRotateSpeed: 0.7 });
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  // the wheel scrolls the page until the viewer has been clicked, so the model never traps scrolling
  controls.enableZoom = false;
  canvas.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  canvas.addEventListener('pointerleave', () => { controls.enableZoom = false; });

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d0c0, 1.7));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.3);
  sun.position.set(14, 26, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 });
  scene.add(sun);

  // presentation-model base: a pale plinth that fades into the backdrop
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xefeae1, roughness: 1 }));
  ground.receiveShadow = true; ground.position.y = -0.01;
  scene.add(ground);
  scene.background = new THREE.Color(0xefeae1);
  scene.fog = new THREE.Fog(0xefeae1, 45, 120);

  function frameModel(obj) {
    const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    controls.target.copy(c);
    const fit = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.02;   // whole model in frame
    camera.position.copy(c).add(new THREE.Vector3(1, 0.45, 1.15).normalize().multiplyScalar(fit));
    controls.minDistance = r * 0.5; controls.maxDistance = r * 6;
  }
  let model = buildModel(p);
  scene.add(model); frameModel(model);

  // Optional: your own exported model (.glb) replaces the massing model
  if (p.modelUrl) {
    import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load(p.modelUrl, gltf => {
      const o = gltf.scene, b = new THREE.Box3().setFromObject(o), s = 20 / b.getSize(new THREE.Vector3()).length();
      o.scale.setScalar(s); o.position.sub(b.getCenter(new THREE.Vector3()).multiplyScalar(s)); o.position.y = -b.min.y * s;
      o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
      scene.remove(model); model = o; scene.add(o); frameModel(o);
      $('legend').hidden = true;
    }));
  }

  new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }).observe(host);

  let running = true;
  (function loop() { if (running) { controls.update(); renderer.render(scene, camera); } requestAnimationFrame(loop); })();

  // Unreal Engine 5: the engine renders on a GPU server and streams the view here (Pixel Streaming)
  const ue5 = $('ue5');
  function setMode(live) {
    $('mode-web').setAttribute('aria-pressed', !live); $('mode-ue5').setAttribute('aria-pressed', live);
    ue5.hidden = !live; running = !live;
    $('legend').style.visibility = $('viewer-hint').style.visibility = live ? 'hidden' : '';
    if (!live) { ue5.innerHTML = ''; return; }
    if (p.ue5StreamUrl) {
      const f = document.createElement('iframe');
      f.src = p.ue5StreamUrl; f.allow = 'autoplay; fullscreen; microphone; gamepad; xr-spatial-tracking'; f.title = `${p.name} — Unreal Engine live view`;
      const full = document.createElement('button');
      full.className = 'pill ue5-full'; full.textContent = 'Play full screen';
      full.onclick = () => (ue5.requestFullscreen?.() || ue5.webkitRequestFullscreen?.(), f.focus());
      ue5.replaceChildren(f, full);
    } else {
      ue5.innerHTML = `<div class="ue5-empty"><p class="eyebrow">Unreal Engine 5</p><h2>No Unreal Engine stream connected yet</h2>
        <p>When this project's UE5 scene is running with Pixel Streaming, paste its player address into <code>ue5StreamUrl</code> for “${esc(p.name)}” in <code>js/data.js</code> and the live, walkable scene appears here.</p></div>`;
    }
  }
  $('mode-web').onclick = () => setMode(false);
  $('mode-ue5').onclick = () => setMode(true);
}
