// Live clouds: a global satellite cloud map (refreshed every few hours from weather satellites
// by Matt Eason's Live Cloud Maps) laid on a transparent shell just above the Earth.
// Brightness becomes cloud opacity, the sun lights the day side, and the layer drifts slowly.
const LIVE_CLOUDS = 'https://clouds.matteason.co.uk/images/4096x2048/clouds.jpg';
const SHELL_HEIGHT = 15_000;    // metres above sea level
const DRIFT = 0.25;             // degrees per second, eastward

const SRC = `
czm_material czm_getMaterial(czm_materialInput mi) {
  czm_material m = czm_getDefaultMaterial(mi);
  vec2 st = vec2(mi.st.x + offset, mi.st.y);
  float l = textureGrad(image, vec2(fract(st.x), st.y), dFdx(st), dFdy(st)).r;
  float a = smoothstep(0.40, 0.88, l);
  float sun = dot(normalize(mi.normalEC), czm_lightDirectionEC);
  float day = smoothstep(-0.18, 0.22, sun);
  m.diffuse = vec3(0.0); m.specular = 0.0;
  m.emission = vec3(1.0, 0.995, 0.985) * mix(0.05, 1.0, day);   // white by day, faint grey at night
  m.alpha = a * fade * mix(0.55, 0.95, day);
  return m;
}`;
// Plain fragment shader: the material already holds the final, sun-lit colour
const FS = `
in vec3 v_positionEC; in vec3 v_normalEC; in vec2 v_st;
void main() {
  czm_materialInput mi;
  mi.normalEC = normalize(v_normalEC);
  mi.positionToEyeEC = -v_positionEC;
  mi.st = v_st;
  czm_material m = czm_getMaterial(mi);
  out_FragColor = vec4(m.emission, m.alpha);
}`;

export function initClouds(C, viewer) {
  const { scene, camera } = viewer;
  let primitive = null, material = null;
  const ready = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = LIVE_CLOUDS;
  }).then(img => {
    material = new C.Material({
      fabric: { type: 'LiveClouds', uniforms: { image: img, offset: 0, fade: 1 }, source: SRC },
      translucent: true,
    });
    const r = C.Ellipsoid.WGS84.radii;
    primitive = scene.primitives.add(new C.Primitive({
      geometryInstances: new C.GeometryInstance({
        geometry: new C.EllipsoidGeometry({
          radii: new C.Cartesian3(r.x + SHELL_HEIGHT, r.y + SHELL_HEIGHT, r.z + SHELL_HEIGHT),
          stackPartitions: 128, slicePartitions: 256,
          vertexFormat: C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
        }),
      }),
      appearance: new C.MaterialAppearance({
        material, fragmentShaderSource: FS, translucent: true, closed: true,
        materialSupport: C.MaterialAppearance.MaterialSupport.TEXTURED,
      }),
      asynchronous: false,
    }));
    return true;
  });

  const t0 = performance.now();
  let earthShown = false;   // wait for the Earth imagery, so clouds never float over a blank globe
  scene.preRender.addEventListener(() => {
    if (!primitive) return;
    if (!earthShown) { if (!scene.globe.tilesLoaded) { primitive.show = false; return; } earthShown = true; }
    const h = camera.positionCartographic.height;
    const fade = Math.min(Math.max((h - 300_000) / 700_000, 0), 1);   // clear the view as you descend
    primitive.show = fade > 0.01;
    material.uniforms.fade = fade;
    material.uniforms.offset = -((performance.now() - t0) / 1000 * DRIFT / 360) % 1;
  });

  return { ready };
}
