import * as THREE from 'three';

const canvas = document.getElementById('scene');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const {clamp, smoothstep, lerp} = THREE.MathUtils;

// Las fotos se inclinan con el puntero
if (!calm && matchMedia('(hover: hover)').matches) for (const f of document.querySelectorAll('figure')) {
  const img = f.querySelector('img,video');
  f.addEventListener('pointermove', e => {
    const r = img.getBoundingClientRect();
    img.style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 12}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 9}deg)`;
  });
  f.addEventListener('pointerleave', () => { img.style.transform = ''; });
}

// Vídeos incrustados: se pasan a blob (Safari no reproduce data:) y solo corren a la vista
const eye = new IntersectionObserver(es => es.forEach(({target: v, isIntersecting}) => {
  if (!isIntersecting) return v.pause();
  if (!v.src) v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(window.VIDEOS[v.dataset.v]), c => c.charCodeAt(0))], {type: 'video/mp4'}));
  if (calm) v.controls = true; else v.play().catch(() => { v.controls = true; });
}), {rootMargin: '100px'});
document.querySelectorAll('video').forEach(v => { v.muted = true; v.style.background = `url(${v.poster}) 50% 50%/cover`; eye.observe(v); });

let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true}); }
catch { canvas.remove(); } // sin WebGL la página sigue siendo legible
if (renderer) start();

function start() {
  const TOP = 4.8, LEN = 7.9, TURNS = 2.6;
  const scene = new THREE.Scene();
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  // Estudio con cajas de luz: da reflejos nítidos al acero y a las perlas
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({color: 0x6d757a, side: THREE.BackSide})));
  for (const [x, y, z, w, h, k] of [[-7, 5, 5, 5, 8, 9], [8, 2, 2, 2, 9, 6], [0, 9, 0, 9, 3, 7], [2, -1, 9.5, 7, 5, 2.2]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(k, k, k), side: THREE.DoubleSide}));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, .015).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  cam.position.z = 15;
  const H = 30 * Math.tan(Math.PI / 12); // alto visible en z=0

  // ---- Mapa de sombras propio: guarda la profundidad vista desde la luz
  const L = new THREE.Vector3(-.5, .5, .75).normalize(), FAR = 30;
  const sun = new THREE.OrthographicCamera(-6, 6, 6, -6, 0, FAR);
  const shadow = new THREE.WebGLRenderTarget(1024, 1024, {type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
  const lit = {uShadow: {value: shadow.texture}, uSun: {value: new THREE.Matrix4()}, uL: {value: L}};

  // ---- Pelo: miles de hebras en dos niveles de mechones, calculadas en la GPU
  const narrowStart = innerWidth <= 800, COUNT = narrowStart ? 6000 : 14000, seg = 72;
  const disc = () => { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); return [Math.cos(a) * r, Math.sin(a) * r]; };
  const near = (list, p) => list.reduce((b, c) => { const d = (c.p[0] - p[0]) ** 2 + (c.p[1] - p[1]) ** 2; return d < b.d ? {d, c} : b; }, {d: 9}).c;
  const locks = Array.from({length: 38}, () => ({p: disc(), ph: Math.random() * 6.28, amp: .5 + Math.random()}));
  const subs = Array.from({length: 420}, () => { const p = disc(); return {p, lock: near(locks, p), tone: Math.random()}; });
  const aSeed = new Float32Array(COUNT * 4), aLock = new Float32Array(COUNT * 4), aSub = new Float32Array(COUNT * 3);
  for (let s = 0; s < COUNT; s++) {
    const p = disc(), b = near(subs, p);
    aSeed.set([...p, s % 3, Math.random()], s * 4); aLock.set([...b.lock.p, b.lock.ph, b.lock.amp], s * 4); aSub.set([...b.p, b.tone], s * 3);
  }
  const geo = new THREE.InstancedBufferGeometry(), strip = [], idx = [];
  for (let i = 0; i <= seg; i++) { strip.push(i / seg, -1, 0, i / seg, 1, 0); if (i < seg) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); geo.setIndex(idx);
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 4));
  geo.setAttribute('aLock', new THREE.InstancedBufferAttribute(aLock, 4));
  geo.setAttribute('aSub', new THREE.InstancedBufferAttribute(aSub, 3));
  geo.instanceCount = COUNT;
  const shared = {...lit, uT: {value: 0}, uBraid: {value: 0}, uCurl: {value: 1}, uWide: {value: narrowStart ? .017 : .0105}, uRoot: {value: new THREE.Color()}, uTip: {value: new THREE.Color()}};
  const strandGLSL = `
    uniform float uT,uBraid,uCurl,uDrop,uWide; uniform vec2 uRange;
    attribute vec4 aSeed,aLock; attribute vec3 aSub;
    const float PI=3.14159265;
    float woven(float u){return smoothstep(0.,.22,uBraid*1.24-u);}
    vec3 P(float u){
      float y=${TOP.toFixed(2)}-u*${LEN.toFixed(2)}, r=aSeed.w, fly=step(.982,r);
      float r2=fract(r*91.7), r3=fract(r*413.3);
      vec2 fr=vec2(sin(u*(17.+r2*22.)+r*40.),cos(u*(15.+r3*24.)+r*70.))*(.006+.014*u)*(1.+fly*3.);
      // suelto: la hebra se junta con su mechón hacia la punta
      vec2 s=mix(aSeed.xy,aSub.xy,smoothstep(.0,.6,u)*.7);
      s=mix(s,aLock.xy,smoothstep(.2,1.,u)*.62)*(1.+fly*.16*u);
      float w=mix(1.02,1.42,smoothstep(0.,.55,u))*mix(1.,.74,smoothstep(.7,1.,u));
      float ph=u*(13.+aLock.w*3.)+aLock.z-uT*.35+r2*.55, c=uCurl*.21*aLock.w*smoothstep(.22,.95,u);
      vec3 a=vec3(s.x*w+sin(u*3.6-uT*.6)*.17*u+sin(u*6.+aLock.z-uT*.45)*.07*u+cos(ph)*c,
        y+(r2-.35)*.75*u*u+(aLock.w-1.)*.45*u*u, s.y*.72*w+sin(ph)*c);
      // trenza de tres cabos
      float th=u*${TURNS.toFixed(2)}*2.*PI+aSeed.z*2.*PI/3., e=smoothstep(.8,.88,u);
      float R=mix(.44,.12,e)*(1.+1.6*smoothstep(.89,1.,u))*(1.+fly*.3);
      float tw=u*6.; vec2 o=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*mix(aSeed.xy,aSub.xy,.35)*R;
      vec3 b=vec3(sin(th)*.6*(1.-e)+o.x+sin(u*3.-uT*.8)*.13*u, y+(r2-.5)*.5*smoothstep(.85,1.,u), sin(2.*th)*.38*(1.-e)+o.y);
      vec3 p=mix(a,b,woven(u)); p.xz+=fr; return p;
    }
    vec3 fall(vec3 p){float d=uDrop*(1.+aSub.z*.35+aSeed.w*.12);return p+vec3(aLock.x*d*.7,-d*d*4.5,aLock.y*d*.5);}`;
  const softShadow = `
    uniform sampler2D uShadow;
    float occl(vec4 q,float k,float rad,float turn){ const int N=TAPS;
      vec2 c=q.xy*.5+.5; float z=(q.z*.5+.5)*${FAR.toFixed(1)}, a=0.;
      for(int i=0;i<N;i++){float f=float(i)+.5,g=f*2.399+turn;
        float s=texture2D(uShadow,c+vec2(cos(g),sin(g))*sqrt(f/float(N))*rad).r;
        a+=exp(-k*max(0.,z-s-.05));}
      return a/float(N);
    }`;
  const casters = [];
  const hair = range => {
    const uniforms = {...shared, uRange: {value: range}, uDrop: {value: 0}};
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms,
      vertexShader: `${strandGLSL}
        uniform mat4 uSun; varying vec3 vT,vV; varying vec4 vQ; varying vec4 vI;
        void main(){
          float u=mix(uRange.x,uRange.y,position.x);
          vec3 p=fall(P(u)), t=normalize(P(u+.004)-P(u-.004));
          vec4 wp=modelMatrix*vec4(p,1.), mv=viewMatrix*wp;
          vT=normalize(mat3(modelMatrix)*t); vV=normalize(cameraPosition-wp.xyz);
          vec3 side=normalize(cross(normalize(normalMatrix*t),normalize(-mv.xyz)));
          mv.xyz+=side*position.y*uWide*.5*(1.-.7*smoothstep(.9,1.,u));
          vQ=uSun*wp; vI=vec4(u,aSeed.w,aSub.z,position.y); gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        uniform vec3 uRoot,uTip,uL; varying vec3 vT,vV; varying vec4 vQ,vI;
        ${softShadow.replace('TAPS', 9)}
        float lobe(vec3 T,vec3 h,float e){float d=dot(T,h);return pow(max(0.,1.-d*d),e);}
        void main(){
          float u=vI.x, r=vI.y, r2=fract(r*57.3);
          vec3 T=normalize(vT), V=normalize(vV), h=normalize(uL+V);
          // tono por mechón fino, como unas mechas de verdad
          float mixT=clamp(smoothstep(-.15,1.05,u)*.8+(vI.z-.5)*.34+(r2-.5)*.3,0.,1.);
          vec3 c=mix(uRoot,uTip,mixT);
          float sh=occl(vQ,3.2,.006,r*6.28), tl=dot(T,uL);
          float dif=sqrt(max(0.,1.-tl*tl));
          vec3 N=normalize(V-T*dot(T,V));
          float shift=(r2-.5)*.16;
          vec3 T1=normalize(T+N*(-.09+shift)), T2=normalize(T+N*(.14+shift));
          float back=pow(max(0.,dot(-V,normalize(vec3(.7,.35,-.6)))*.5+.5),3.);
          float end=1.-.8*smoothstep(.9,1.,u);
          vec3 col=c*(.17+.12*T.y*T.y)*mix(.45,1.,sh);
          col+=c*dif*sh*1.35;
          col+=vec3(1.,.95,.9)*lobe(T1,h,190.)*.3*sh*end;
          col+=(c*1.6+.02)*lobe(T2,h,34.)*1.*sh*(.55+.9*r2)*end;
          col+=c*lobe(T,normalize(vec3(.75,.35,-.3)+V),16.)*.35*(.4+.6*sh)*(1.+back);
          col*=1.-.22*vI.w*vI.w;
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled = false;
    m.userData.depth = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms,
      vertexShader: `${strandGLSL} varying float vZ;
        void main(){ vec4 p=projectionMatrix*modelViewMatrix*vec4(fall(P(mix(uRange.x,uRange.y,position.x)))+vec3(position.y*.011,0.,0.),1.); vZ=(p.z*.5+.5)*${FAR.toFixed(1)}; gl_Position=p; }`,
      fragmentShader: 'varying float vZ; void main(){gl_FragColor=vec4(vZ,0.,0.,1.);}'});
    casters.push(m); return m;
  };
  const solidDepth = new THREE.ShaderMaterial({side: THREE.DoubleSide,
    vertexShader: `varying float vZ; void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vZ=(p.z*.5+.5)*${FAR.toFixed(1)};gl_Position=p;}`,
    fragmentShader: 'varying float vZ; void main(){gl_FragColor=vec4(vZ,0.,0.,1.);}'});
  const range = new THREE.Vector2(0, 1), tailRange = new THREE.Vector2(1, 1);
  const root = new THREE.Group(), main = hair(range), tail = hair(tailRange);
  root.add(main, tail); scene.add(root);

  // Pared del estudio: recoge la luz y la sombra, el color lo pone la página
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {...lit, uC: {value: new THREE.Vector2()}, uOn: {value: 1}},
    vertexShader: 'uniform mat4 uSun; varying vec4 vQ; varying vec2 vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xy;vQ=uSun*w;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uOn; uniform vec2 uC; varying vec4 vQ; varying vec2 vP; ${softShadow.replace('TAPS', 28)}
      void main(){
        float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        vec2 e=abs(vQ.xy); float inside=1.-smoothstep(.8,.98,max(e.x,e.y));
        float s=(1.-occl(vQ,4.,.05,n*6.28))*inside;
        float pool=exp(-dot(vP-uC,vP-uC)*.035)*.34;
        gl_FragColor=vec4(vec3(1.-smoothstep(0.,.3,s)),mix(pool*uOn,.27,s));
      }`}));
  wall.position.z = -2.1; wall.renderOrder = -1; scene.add(wall);

  function castShadows() {
    sun.position.copy(root.position).addScaledVector(L, 14); sun.lookAt(root.position); sun.updateMatrixWorld();
    lit.uSun.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    const keep = casters.map(o => o.material);
    casters.forEach(o => { o.material = o.userData.depth || solidDepth; });
    wall.visible = false;
    const a = renderer.getClearAlpha(); renderer.setClearColor(new THREE.Color(FAR * 3, 0, 0), 1);
    renderer.setRenderTarget(shadow); renderer.clear(); renderer.render(scene, sun);
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, a);
    casters.forEach((o, i) => { o.material = keep[i]; }); wall.visible = true;
  }

  // ---- Perlas, en los cruces delanteros de la trenza
  const pearlMat = new THREE.MeshPhysicalMaterial({color: 0xcfc3bb, roughness: .28, metalness: .15, clearcoat: 1, clearcoatRoughness: .08, iridescence: .5, envMapIntensity: .55});
  const pearls = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) {
    const th = Math.PI / 4 + j * Math.PI, u = (th - k * 2 * Math.PI / 3) / (TURNS * 2 * Math.PI);
    if (u < .12 || u > .8) continue;
    const p = new THREE.Mesh(new THREE.SphereGeometry(.1, 32, 24), pearlMat);
    p.userData = {u, x: Math.sin(th) * .62}; root.add(p); pearls.push(p); casters.push(p);
  }

  // ---- Tijeras
  const steel = new THREE.MeshStandardMaterial({color: 0xd5dadd, metalness: 1, roughness: .17, side: THREE.DoubleSide});
  const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); p.add(o); return o; };
  const extrude = (s, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 32});
    g.translate(0, 0, -depth / 2); return g;
  };
  function scissors() {
    const g = new THREE.Group(), halves = [];
    for (const s of [1, -1]) {
      const h = new THREE.Group(), b = new THREE.Shape();
      b.moveTo(-.2 * s, -.35); b.quadraticCurveTo(-.3 * s, .8, -.03 * s, 3.4);
      b.lineTo(.06 * s, 3.4); b.lineTo(.13 * s, .3); b.lineTo(.2 * s, -.3); b.closePath();
      mesh(extrude(b, .05, .025), steel, h);
      const path = new THREE.CatmullRomCurve3([[0, -.15], [.14, -.8], [.22, -1.4], [.3, -1.85]].map(([a, y]) => new THREE.Vector3(a * s, y, 0)));
      mesh(new THREE.TubeGeometry(path, 40, .125, 20), steel, h);
      const ring = mesh(new THREE.TorusGeometry(.5, .115, 20, 64), steel, h);
      ring.position.set(.52 * s, -2.32, 0); ring.scale.y = 1.12;
      if (s > 0) { // apoyo del meñique
        const rest = mesh(new THREE.CapsuleGeometry(.07, .5, 8, 16), steel, h);
        rest.position.set(1.02, -2.95, 0); rest.rotation.z = .75;
      }
      h.position.z = .06 * s; g.add(h); halves.push(h);
    }
    const screw = mesh(new THREE.CylinderGeometry(.13, .13, .34, 32), new THREE.MeshStandardMaterial({color: 0x14191b, metalness: .4, roughness: .3}), g);
    screw.rotation.x = Math.PI / 2;
    g.userData.open = a => { halves[0].rotation.z = a; halves[1].rotation.z = -a; };
    return g;
  }
  const sc = scissors(); sc.rotation.z = Math.PI / 2; sc.scale.setScalar(.82); root.add(sc); sc.traverse(o => { if (o.isMesh) casters.push(o); });

  // ---- Un estado por sección; se interpola al pasar de una a otra
  const looks = [
    {root: 0x2a180e, tip: 0x72503a, braid: 0, curl: 1.25},
    {root: 0x2b0a13, tip: 0x742230, braid: 0, curl: .65},
    {root: 0x2c2529, tip: 0xc07f96, braid: 1, curl: .5},
    {root: 0x3a2416, tip: 0x93683f, braid: 0, curl: .25},
  ].map(l => ({...l, root: new THREE.Color(l.root), tip: new THREE.Color(l.tip)}));
  const stage = document.getElementById('stage'), pins = [...stage.children];
  const CUT = .74, m = {x: 0, y: 0, tx: 0, ty: 0};
  let narrow, V;

  function frame(ms) {
    const vh = innerHeight, out = Math.max(0, vh - stage.getBoundingClientRect().bottom);
    // la portada es vídeo real: la melena 3D baja desde arriba al pasar a Color
    const drop0 = 1 - smoothstep(-pins[1].getBoundingClientRect().top / vh, -1, -.3);
    root.visible = out < vh * 1.1 && drop0 < 1;
    if (!root.visible) { if (canvas.style.visibility !== 'hidden') canvas.style.visibility = 'hidden'; return; }
    canvas.style.visibility = '';
    const t = calm ? 2 : ms / 1000, wide = H * cam.aspect;
    let i = 0, f = 0;
    pins.forEach((el, k) => { const r = el.getBoundingClientRect(); if (r.top <= 0) { i = k; f = clamp(-r.top / r.height, 0, 1); } });
    const A = looks[i], B = looks[Math.min(i + 1, 3)], k = smoothstep(f, .35, .95);
    shared.uT.value = t;
    shared.uBraid.value = lerp(A.braid, B.braid, k);
    shared.uCurl.value = lerp(A.curl, B.curl, k);
    shared.uRoot.value.lerpColors(A.root, B.root, k);
    shared.uTip.value.lerpColors(A.tip, B.tip, k);

    // corte: entran las tijeras, cierran y cae la punta
    const cp = i === 3 ? clamp(f / .5, 0, 1) : 0, done = smoothstep(cp, .42, .5), drop = clamp((cp - .47) / .5, 0, 1);
    range.set(0, cp > .47 ? CUT : 1); tailRange.set(CUT, 1);
    tail.visible = cp > .47 && drop < 1; tail.material.uniforms.uDrop.value = drop * 1.3;
    sc.visible = i === 3 || (i === 2 && f > .6);
    const enter = i === 3 ? smoothstep(cp, 0, .36) : 0, leave = smoothstep(cp, .6, 1);
    sc.position.set(lerp(7, 1.75, enter) + leave * .7, TOP - CUT * LEN, 1.4);
    sc.rotation.x = .25; sc.userData.open(lerp(.34, .035, done) + leave * .2);

    for (const p of pearls) {
      const {u, x} = p.userData;
      p.position.set(x + Math.sin(u * 3 - t * .8) * .13 * u, TOP - u * LEN, .86);
      const s = smoothstep(shared.uBraid.value * 1.24 - u, .15, .24);
      p.visible = s > .01; p.scale.setScalar(Math.max(s, .01));
    }
    m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06;
    root.scale.setScalar(narrow ? .56 : Math.min(1, wide / 11));
    root.position.set(narrow ? 0 : wide * .25, (narrow ? 1.75 : Math.max(0, H / 2 - TOP * root.scale.x + .1)) + out / V * H + drop0 * 7.6, 0);
    // gira despacio para que se lea el volumen; de frente al cortar
    const turn = i === 3 ? (1 - smoothstep(f, 0, .12)) : 1;
    root.rotation.set(m.y * .08, m.x * .6 + turn * ((calm ? 0 : Math.sin(t * .35) * .32) + (i + f - 1) * .35 * (i === 3 ? 0 : 1)), 0);
    wall.material.uniforms.uOn.value = 1 - drop0;
    wall.position.z = -1.9 * root.scale.x;
    wall.material.uniforms.uC.value.set(root.position.x - 1, root.position.y + 1);
    scene.updateMatrixWorld(); castShadows(); renderer.render(scene, cam);
    if (!calm) adapt(ms);
  }
  // Si el equipo va justo, menos hebras y algo más gruesas
  let last = 0, slow = 0;
  function adapt(ms) {
    const dt = ms - last; last = ms;
    if (dt > 200) return; // pestaña en segundo plano
    slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && geo.instanceCount > 3000) {
      geo.instanceCount = Math.round(geo.instanceCount * .7); shared.uWide.value *= 1.25; slow = 0;
    }
  }
  const size = () => {
    narrow = innerWidth <= 800; V = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, V, false); cam.aspect = innerWidth / V; cam.updateProjectionMatrix();
    if (calm) frame(0);
  };
  addEventListener('resize', size); size();
  if (calm) addEventListener('scroll', () => requestAnimationFrame(() => frame(0)), {passive: true});
  else {
    addEventListener('pointermove', e => { m.tx = e.clientX / innerWidth - .5; m.ty = e.clientY / innerHeight - .5; });
    renderer.setAnimationLoop(frame);
  }
}
