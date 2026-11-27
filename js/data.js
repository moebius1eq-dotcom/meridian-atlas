// ─────────────────────────────────────────────────────────────────────────────
// PORTFOLIO DATA  —  everything the site shows comes from this file.
// All projects, companies and people below are fictional sample data.
//
// To add a project, copy one entry in PROJECTS and change it:
//   lat / lon       where the red flag is planted on the globe
//   type            'tower' | 'bridge' | 'stadium' | 'terminal' | 'campus'
//                   (picks the built-in 3D massing model and drawing style)
//   modelUrl        optional .glb/.gltf file to show instead of the massing model
//   ue5StreamUrl    optional Unreal Engine 5 Pixel Streaming player URL
//                   (e.g. 'https://stream.yourcompany.com/harbourline')
//   drawings/proposals[].file   optional link to the real PDF / image
// ─────────────────────────────────────────────────────────────────────────────

const MATERIALS = {
  tower: [
    ['Structural steel', 'S355 / S460 built-up sections', 'Norvik Steelworks', 38500, 't', 22],
    ['High-strength concrete', 'C60/75 pumped, core & slabs', 'Gulfmix Ready-Mix', 186000, 'm³', 2],
    ['Reinforcement', 'B500B rebar, prefabricated cages', 'Tessaro Metals', 29400, 't', 8],
    ['Unitised curtain wall', 'Triple-glazed, low-iron, fritted', 'Lumen Façades', 96500, 'm²', 34],
    ['Vertical transport', 'Double-deck lifts, destination control', 'Altura Elevators', 42, 'units', 46],
    ['Interior fit-out package', 'Stone, timber veneer, raised floors', 'Casa Maren Interiors', 212000, 'm²', 28],
  ],
  bridge: [
    ['Stay cables', 'Parallel-strand, 1860 MPa, HDPE sheathed', 'Tensara Cable Systems', 168, 'cables', 30],
    ['Steel deck segments', 'Orthotropic box girder, 12 m units', 'Pacific Span Fabricators', 14200, 't', 26],
    ['Pylon concrete', 'C50/60 slip-formed', 'Coastline Concrete', 41000, 'm³', 2],
    ['Reinforcement', 'B500C, stainless in splash zone', 'Tessaro Metals', 9800, 't', 8],
    ['Bearings & expansion joints', 'Spherical bearings, modular joints', 'Movex Structural', 36, 'sets', 24],
    ['Deck surfacing & parapets', 'Mastic asphalt, aluminium parapet', 'Northroad Surfacing', 31500, 'm²', 12],
  ],
  stadium: [
    ['Precast seating units', 'Raker beams and terrace units', 'Prefab Paulista', 6400, 'units', 14],
    ['Roof steel', 'Tubular trusses, cable-net ring', 'Norvik Steelworks', 11800, 't', 28],
    ['In-situ concrete', 'C40/50 frames and cores', 'Concremax', 92000, 'm³', 2],
    ['Roof membrane', 'PTFE-coated glass fibre', 'Velaris Membranes', 48000, 'm²', 32],
    ['Seats', 'Tip-up, UV-stable polypropylene', 'Assento Brasil', 54200, 'seats', 20],
    ['Pitch system', 'Hybrid turf, undersoil heating', 'GreenField Sports', 8200, 'm²', 16],
  ],
  terminal: [
    ['Glulam roof beams', 'GL32c spruce, 38 m spans', 'Nordtre Timber', 5200, 'm³', 30],
    ['Structural steel', 'S355 tree columns and nodes', 'Norvik Steelworks', 8700, 't', 24],
    ['Concrete', 'Low-carbon C35/45, 50% GGBS', 'Fjordbetong', 74000, 'm³', 2],
    ['Façade glazing', 'Triple-glazed, 6 m panels', 'Lumen Façades', 38500, 'm²', 34],
    ['Baggage handling system', 'Tilt-tray sorter, 6,000 bags/h', 'Carrix Logistics', 1, 'system', 60],
    ['Stone flooring', 'Larvikite, flamed finish', 'Larvik Stein', 61000, 'm²', 26],
  ],
  campus: [
    ['Cross-laminated timber', 'CLT floor and wall panels', 'Nordtre Timber', 12400, 'm³', 26],
    ['Concrete', 'C32/40 cores and basements', 'Islandmix', 38000, 'm³', 2],
    ['Reinforcement', 'B500B', 'Tessaro Metals', 4100, 't', 8],
    ['Façade system', 'Terracotta rainscreen and glazing', 'Lumen Façades', 27800, 'm²', 30],
    ['MEP plant', 'Chillers, AHUs, switchgear', 'Aerion Building Systems', 64, 'units', 36],
    ['Landscape & green roofs', 'Planting, irrigation, paving', 'Verdant Works', 19500, 'm²', 12],
  ],
};
const DELIVERY_OFFSET = [28, 20, 22, -12, -30, -42];

const OPTION_STUDY = {
  tower: 'Façade value-engineering — option B',
  bridge: 'Stay-cable supplier alternative — tender comparison',
  stadium: 'Roof membrane substitution study',
  terminal: 'Baggage hall phasing proposal',
  campus: 'Mass-timber substitution study',
};

function materialsFor(type, progress) {
  return MATERIALS[type].map(([name, spec, supplier, qty, unit, lead], i) => {
    const delivered = Math.max(0, Math.min(100, Math.round(progress + DELIVERY_OFFSET[i])));
    return { name, spec, supplier, qty, unit, lead, delivered,
      status: delivered >= 100 ? 'Delivered' : delivered > 0 ? 'In delivery' : 'On order' };
  });
}

function drawingsFor(code) {
  return [
    { no: `${code}-A-001`, title: 'Site plan', kind: 'site', scale: '1:1000', rev: 'C', date: '2026-10-28' },
    { no: `${code}-A-101`, title: 'Ground floor plan', kind: 'plan', scale: '1:200', rev: 'F', date: '2026-11-12' },
    { no: `${code}-A-110`, title: 'Typical level plan', kind: 'plan', scale: '1:200', rev: 'D', date: '2026-11-03' },
    { no: `${code}-A-201`, title: 'South elevation', kind: 'elevation', scale: '1:500', rev: 'E', date: '2026-11-18' },
    { no: `${code}-A-301`, title: 'Section A–A', kind: 'section', scale: '1:500', rev: 'D', date: '2026-10-21' },
    { no: `${code}-S-101`, title: 'Structural grid', kind: 'plan', scale: '1:200', rev: 'B', date: '2026-09-30' },
  ];
}

function proposalsFor(p) {
  return [
    { title: 'Stage 4 technical design report', by: p.architect, date: '2026-09-14', size: '48 MB', status: 'Approved' },
    { title: 'Cost plan — revision 7', by: 'Halden & Rook Cost Consultants', date: '2026-11-06', size: '3.2 MB', status: 'Under review' },
    { title: OPTION_STUDY[p.type], by: p.architect, date: '2026-11-17', size: '11 MB', status: 'Under review' },
    { title: p.status === 'On track' ? 'Programme update — Q4 2026' : 'Programme recovery proposal', by: p.contractor, date: '2026-11-21', size: '1.8 MB', status: p.status === 'On track' ? 'Approved' : 'Draft' },
  ];
}

const BASE = [
  {
    id: 'harbourline-tower', code: 'HLT', name: 'Harbourline Tower', type: 'tower', sector: 'Mixed-use tower',
    city: 'Dubai', country: 'United Arab Emirates', lat: 25.0805, lon: 55.1403,
    status: 'On track', progress: 62, budget: 1420, spent: 846, start: '2024-03-01', handover: '2028-06-30',
    architect: 'Studio Arlen Voss', contractor: 'Khalij Build JV', nextMilestone: 'Level 50 slab pour — 9 Dec',
    model: { floors: 68, twist: 1.3, taper: 0.28, w: 4.4 },
    summary: 'A 68-storey twisting tower on the marina waterfront: hotel on the lower third, residences above, and a public sky garden at level 60.',
    updates: [
      { date: '2026-11-24', tag: 'Milestone', by: 'Khalij Build JV', title: 'Core reaches level 46', body: 'Jump-form is cycling at four days per floor. Slabs are following three levels behind, as planned.' },
      { date: '2026-11-19', tag: 'Design', by: 'Studio Arlen Voss', title: 'Sky garden glazing detail signed off', body: 'The revised cold-bent glass detail passed the visual mock-up review. Fabrication drawings are released.' },
      { date: '2026-11-11', tag: 'Site', by: 'Khalij Build JV', title: 'Curtain wall installation starts at level 8', body: 'First 140 unitised panels installed on the north face. Rate target is 60 panels per week from December.' },
      { date: '2026-10-30', tag: 'Cost', by: 'Halden & Rook', title: 'Contingency drawdown at 31%', body: 'Spend is tracking 1.4% under the cost plan. Steel price exposure is now fully hedged through 2027.' },
    ],
  },
  {
    id: 'kestrel-crossing', code: 'KCX', name: 'Kestrel Crossing', type: 'bridge', sector: 'Cable-stayed bridge',
    city: 'Vancouver', country: 'Canada', lat: 49.2965, lon: -123.0300,
    status: 'At risk', progress: 41, budget: 890, spent: 402, start: '2024-09-01', handover: '2028-11-30',
    architect: 'Okafor Lindqvist Engineers', contractor: 'Pacific Span Constructors', nextMilestone: 'Deck segment 9 lift — 3 Dec',
    model: {},
    summary: 'A 1.1 km cable-stayed crossing of the inlet carrying four traffic lanes, light rail provision and a separated walking and cycling deck.',
    updates: [
      { date: '2026-11-25', tag: 'Risk', by: 'Pacific Span Constructors', title: 'Winter wind window narrows segment lifts', body: 'Two lifts were stood down this month for wind above 14 m/s. Three weeks of float remain on the deck erection path.' },
      { date: '2026-11-16', tag: 'Milestone', by: 'Pacific Span Constructors', title: 'Both pylons topped out', body: 'North and south pylons reached full height of 162 m. Cable anchor boxes are installed and surveyed.' },
      { date: '2026-11-04', tag: 'Site', by: 'Okafor Lindqvist Engineers', title: 'First eight stay cables stressed', body: 'Measured forces are within 2% of the erection model. Deck geometry is 11 mm high at the cantilever tip, within tolerance.' },
      { date: '2026-10-22', tag: 'Design', by: 'Okafor Lindqvist Engineers', title: 'Damper specification revised', body: 'Wind tunnel results led to a change from viscous to tuned-mass dampers on the longest twelve cables.' },
    ],
  },
  {
    id: 'arena-solara', code: 'ARS', name: 'Arena Solara', type: 'stadium', sector: 'Stadium · 54,000 seats',
    city: 'São Paulo', country: 'Brazil', lat: -23.5275, lon: -46.6784,
    status: 'On track', progress: 78, budget: 640, spent: 512, start: '2023-11-01', handover: '2027-08-15',
    architect: 'Estúdio Marés', contractor: 'Construtora Aurora', nextMilestone: 'Roof compression ring closure — 18 Dec',
    model: {},
    summary: 'A 54,000-seat football and concert venue with a cable-net roof, a naturally ventilated bowl and a public concourse open on non-event days.',
    updates: [
      { date: '2026-11-23', tag: 'Milestone', by: 'Construtora Aurora', title: 'Roof steel 60% erected', body: 'Truss bays 1 to 19 of 32 are in place. The final closure lift is planned for the week before the holidays.' },
      { date: '2026-11-14', tag: 'Site', by: 'Construtora Aurora', title: 'Upper tier seating units complete', body: 'All 6,400 precast terrace units are installed. Seat fixing begins in the east stand in January.' },
      { date: '2026-11-05', tag: 'Design', by: 'Estúdio Marés', title: 'Concourse wayfinding approved', body: 'The club and the city signed off the signage family and the accessible route plan.' },
      { date: '2026-10-27', tag: 'Cost', by: 'Halden & Rook', title: 'Membrane package awarded', body: 'Awarded 3% under budget. Fabrication slots are confirmed for February delivery.' },
    ],
  },
  {
    id: 'northlight-terminal', code: 'NLT', name: 'Northlight Terminal', type: 'terminal', sector: 'Airport terminal',
    city: 'Oslo', country: 'Norway', lat: 60.1976, lon: 11.1004,
    status: 'On track', progress: 23, budget: 1180, spent: 264, start: '2025-08-01', handover: '2030-03-31',
    architect: 'Fjeld + Aas Arkitekter', contractor: 'Nordbygg Alliance', nextMilestone: 'First glulam roof beam lift — 14 Jan',
    model: {},
    summary: 'A timber-roofed terminal expansion adding 14 gates across three piers, designed to operate fossil-free and built alongside a live airfield.',
    updates: [
      { date: '2026-11-22', tag: 'Site', by: 'Nordbygg Alliance', title: 'Main hall substructure complete', body: 'Basement and ground slabs are cast across the full hall footprint. Winter enclosure is up over the baggage hall.' },
      { date: '2026-11-13', tag: 'Design', by: 'Fjeld + Aas Arkitekter', title: 'Roof beam fire test passed', body: 'The full-scale glulam connection achieved 90 minutes in the furnace test, clearing the roof for fabrication.' },
      { date: '2026-11-02', tag: 'Milestone', by: 'Nordbygg Alliance', title: 'Airside hoarding line moved', body: 'The phase 2 boundary change was completed overnight with no impact on stand operations.' },
      { date: '2026-10-19', tag: 'Cost', by: 'Halden & Rook', title: 'Baggage system tender returned', body: 'Three compliant bids received, all within 4% of the pre-tender estimate.' },
    ],
  },
  {
    id: 'tidewater-campus', code: 'TWC', name: 'Tidewater Campus', type: 'campus', sector: 'Research campus',
    city: 'Singapore', country: 'Singapore', lat: 1.2834, lon: 103.8607,
    status: 'On track', progress: 91, budget: 510, spent: 471, start: '2023-05-01', handover: '2027-02-28',
    architect: 'Tan Wijaya Design', contractor: 'Straits Meridian Builders', nextMilestone: 'Building 5 practical completion — 15 Jan',
    model: {},
    summary: 'Five laboratory and office buildings around a shaded garden court, linked by covered walkways and a shared district-cooling plant.',
    updates: [
      { date: '2026-11-26', tag: 'Milestone', by: 'Straits Meridian Builders', title: 'Buildings 1 to 4 handed over', body: 'Tenant fit-out teams have access. Defects are tracking at 0.8 per 100 m², better than target.' },
      { date: '2026-11-17', tag: 'Site', by: 'Straits Meridian Builders', title: 'Garden court planting under way', body: 'All 86 mature trees are in. Irrigation commissioning starts next week.' },
      { date: '2026-11-08', tag: 'Design', by: 'Tan Wijaya Design', title: 'Lab bench layout frozen for building 5', body: 'The anchor tenant confirmed the final layout, releasing joinery for manufacture.' },
      { date: '2026-10-25', tag: 'Cost', by: 'Halden & Rook', title: 'Final account forecast issued', body: 'Forecast outturn is 1.1% under the approved budget, with all provisional sums closed.' },
    ],
  },
  {
    id: 'aoyama-vertical', code: 'AYV', name: 'Aoyama Vertical', type: 'tower', sector: 'Office tower',
    city: 'Tokyo', country: 'Japan', lat: 35.6654, lon: 139.7126,
    status: 'Delayed', progress: 12, budget: 980, spent: 131, start: '2026-01-15', handover: '2030-09-30',
    architect: 'Mori Hayashi Atelier', contractor: 'Tozai Kensetsu', nextMilestone: 'Raft foundation pour — 20 Jan',
    model: { floors: 44, twist: 0, taper: 0.5, w: 5 },
    summary: 'A 44-storey base-isolated office tower with a stepped profile, a timber-lined lobby and a pocket park returned to the street.',
    updates: [
      { date: '2026-11-25', tag: 'Risk', by: 'Tozai Kensetsu', title: 'Excavation six weeks behind', body: 'Unrecorded basement walls from the previous building slowed piling. A second rig starts on 1 December to recover time.' },
      { date: '2026-11-15', tag: 'Site', by: 'Tozai Kensetsu', title: 'Diaphragm wall 85% complete', body: 'Panels 1 to 52 are cast. Dewatering is stable and settlement readings on neighbours are within limits.' },
      { date: '2026-11-06', tag: 'Design', by: 'Mori Hayashi Atelier', title: 'Seismic isolation review closed', body: 'The peer review accepted the isolator layout with no changes to the structural grid.' },
      { date: '2026-10-24', tag: 'Cost', by: 'Halden & Rook', title: 'Delay cost exposure assessed', body: 'Recovery measures are estimated at 0.6% of budget, covered by risk allowance.' },
    ],
  },
  {
    id: 'savanna-science-museum', code: 'SSM', name: 'Savanna Science Museum', type: 'campus', sector: 'Museum & cultural quarter',
    city: 'Nairobi', country: 'Kenya', lat: -1.2864, lon: 36.8172,
    status: 'On track', progress: 54, budget: 210, spent: 109, start: '2025-02-01', handover: '2027-12-15',
    architect: 'Wanjiru Okello Architects', contractor: 'Rift Valley Construction', nextMilestone: 'Gallery roof watertight — 12 Dec',
    model: { blocks: [[-3, -2, 8, 2.6, 5], [4.5, -3, 4, 4.4, 4], [4, 3, 5, 2, 4], [-4, 4, 6, 3.2, 3], [0.5, 0.5, 2.4, 6, 2.4]] },
    summary: 'A science museum, planetarium and learning centre arranged around a courtyard, built with local stone and naturally ventilated galleries.',
    updates: [
      { date: '2026-11-24', tag: 'Site', by: 'Rift Valley Construction', title: 'Main gallery frame complete', body: 'Steel and timber frame is finished on the main gallery. Roof decking is 70% laid.' },
      { date: '2026-11-12', tag: 'Milestone', by: 'Rift Valley Construction', title: 'Planetarium dome shell cast', body: 'The 22 m concrete dome was sprayed in a single continuous operation over two days.' },
      { date: '2026-11-03', tag: 'Design', by: 'Wanjiru Okello Architects', title: 'Stone sample panel approved', body: 'The client approved the split-face Nairobi bluestone coursing and mortar colour.' },
      { date: '2026-10-20', tag: 'Cost', by: 'Halden & Rook', title: 'Exhibition fit-out budget confirmed', body: 'Donor funding for the exhibition package is now fully committed.' },
    ],
  },
];

export const PROJECTS = BASE.map(p => ({
  ue5StreamUrl: '',
  modelUrl: '',
  ...p,
  drawings: drawingsFor(p.code),
  proposals: proposalsFor(p),
  materials: materialsFor(p.type, p.progress),
}));

export const getProject = id => PROJECTS.find(p => p.id === id);

export const fmtMoney = m => (m >= 1000 ? `$${(m / 1000).toFixed(2).replace(/0$/, '')}B` : `$${m}M`);
export const fmtDate = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', opts);
export const statusClass = s => ({ 'On track': 'ok', 'At risk': 'warn', Delayed: 'bad' }[s] || 'ok');
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
