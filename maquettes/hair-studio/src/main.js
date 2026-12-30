import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('scene');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const {clamp, smoothstep, lerp} = THREE.MathUtils;

// Las fotos se inclinan con el puntero
if (!calm && matchMedia('(hover: hover)').matches) for (const f of document.querySelectorAll('figure')) {
  const img = f.querySelector('img');
  f.addEventListener('pointermove', e => {
    const r = img.getBoundingClientRect();
    img.style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 12}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 9}deg)`;
  });
  f.addEventListener('pointerleave', () => { img.style.transform = ''; });
}

let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true}); }
catch { canvas.remove(); } // sin WebGL la página sigue siendo legible
if (renderer) start();

function start() {
  const TOP = 4.8, LEN = 7.9, TURNS = 2.6;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  cam.position.z = 15;
  const H = 30 * Math.tan(Math.PI / 12); // alto visible en z=0
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(4, 6, 8); scene.add(key);

  // ---- Pelo: cada mechón es una cinta orientada a cámara, calculada en la GPU
  const strands = innerWidth <= 800 ? 1800 : 3200, seg = 90;
  const n = strands * (seg + 1) * 2, uv = new Float32Array(n * 2), seed = new Float32Array(n * 4), idx = new Uint32Array(strands * seg * 6);
  let v = 0, q = 0;
  for (let s = 0; s < strands; s++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()), rnd = Math.random();
    for (let i = 0; i <= seg; i++) for (const side of [-1, 1]) {
      if (side < 0 && i < seg) { idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], q); q += 6; }
      uv.set([i / seg, side], v * 2); seed.set([Math.cos(a) * r, Math.sin(a) * r, s % 3, rnd], v * 4); v++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const shared = {uT: {value: 0}, uBraid: {value: 0}, uCurl: {value: 1}, uRoot: {value: new THREE.Color()}, uTip: {value: new THREE.Color()}};
  const hair = (range, drop) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {...shared, uRange: {value: range}, uDrop: {value: drop}},
      vertexShader: `
        uniform float uT,uBraid,uCurl,uDrop; uniform vec2 uRange;
        attribute vec2 aUv; attribute vec4 aSeed;
        varying vec3 vT,vV; varying float vU,vRnd,vFront;
        const float PI=3.14159265;
        float woven(float u){return smoothstep(0.,.22,uBraid*1.24-u);}
        vec3 P(float u){
          float y=${TOP.toFixed(2)}-u*${LEN.toFixed(2)}, r=aSeed.w;
          // suelto
          float clump=floor(aSeed.x*4.+r*1.5), w=mix(.95,1.35,smoothstep(0.,.55,u))*mix(1.,.62,smoothstep(.72,1.,u));
          float sway=sin(u*4.2-uT*.7)*.2*u;
          float ph=u*20.+clump*1.7-uT*.5, c=uCurl*.2*smoothstep(.35,1.,u);
          vec3 a=vec3(aSeed.x*w+sway+sin(u*8.+clump*1.3-uT*.6)*.09*u+cos(ph)*c, y+(r-.5)*.5*u*u, aSeed.y*.55+sin(ph)*c);
          // trenza de tres cabos
          float th=u*${TURNS.toFixed(2)}*2.*PI+aSeed.z*2.*PI/3., e=smoothstep(.8,.88,u);
          float R=mix(.43,.13,e)*(1.+1.3*smoothstep(.9,1.,u));
          float tw=u*7.; vec2 o=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*aSeed.xy*R;
          vec3 b=vec3(sin(th)*.62*(1.-e)+o.x+sin(u*3.-uT*.8)*.13*u, y+(r-.5)*.35*smoothstep(.85,1.,u), sin(2.*th)*.36*(1.-e)+o.y);
          return mix(a,b,woven(u));
        }
        void main(){
          float u=mix(uRange.x,uRange.y,aUv.x);
          vec3 p=P(u), t=normalize(P(u+.004)-P(u-.004));
          float d=uDrop*(1.+aSeed.w*.5);
          p+=vec3(aSeed.x*d*.6,-d*d*4.5,aSeed.y*d*.4);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          vT=normalize(normalMatrix*t); vV=normalize(-mv.xyz);
          mv.xyz+=normalize(cross(vT,vV))*aUv.y*.0135*(1.-.75*smoothstep(.93,1.,u));
          float tw=u*7.;
          vFront=mix(aSeed.y, sin(tw)*aSeed.x+cos(tw)*aSeed.y, woven(u));
          vU=u; vRnd=aSeed.w; gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        uniform vec3 uRoot,uTip; varying vec3 vT,vV; varying float vU,vRnd,vFront;
        void main(){
          vec3 L=normalize(vec3(.35,.75,.7)), T=normalize(vT), h=normalize(L+normalize(vV));
          float tl=dot(T,L), th=dot(T,h);
          vec3 c=mix(uRoot,uTip,clamp(smoothstep(.05,.95,vU)*.75+fract(vRnd*17.)*.45-.1,0.,1.));
          float occ=mix(.22,1.,smoothstep(-.7,.75,vFront));
          float s=sqrt(max(0.,1.-th*th));
          c*=(.35+.95*sqrt(max(0.,1.-tl*tl)))*occ*(.75+.5*fract(vRnd*7.));
          c+=(uTip*.55+.12)*pow(s,38.)*.5*occ+vec3(.16)*pow(s,170.)*occ;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled = false; return m;
  };
  const range = new THREE.Vector2(0, 1), tailRange = new THREE.Vector2(1, 1);
  const root = new THREE.Group(), main = hair(range, 0), tail = hair(tailRange, 0);
  root.add(main, tail); scene.add(root);

  // ---- Perlas, en los cruces delanteros de la trenza
  const pearlMat = new THREE.MeshPhysicalMaterial({color: 0xf6efe9, roughness: .22, clearcoat: 1, sheen: 1, sheenColor: 0xf3cdd5});
  const pearls = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) {
    const th = Math.PI / 4 + j * Math.PI, u = (th - k * 2 * Math.PI / 3) / (TURNS * 2 * Math.PI);
    if (u < .12 || u > .8) continue;
    const p = new THREE.Mesh(new THREE.SphereGeometry(.125, 32, 24), pearlMat);
    p.userData = {u, x: Math.sin(th) * .62}; root.add(p); pearls.push(p);
  }

  // ---- Tijeras
  const steel = new THREE.MeshStandardMaterial({color: 0xe9eff1, metalness: .75, roughness: .3, side: THREE.DoubleSide});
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
  const sc = scissors(); sc.rotation.z = Math.PI / 2; sc.scale.setScalar(.82); root.add(sc);

  // ---- Un estado por sección; se interpola al pasar de una a otra
  const looks = [
    {root: 0x2c190f, tip: 0x9c6a3c, braid: 0, curl: 1},
    {root: 0x2f0812, tip: 0xb3203f, braid: 0, curl: .65},
    {root: 0x2a2630, tip: 0xd58ba6, braid: 1, curl: .5},
    {root: 0x3b2415, tip: 0xb98148, braid: 0, curl: .25},
  ].map(l => ({...l, root: new THREE.Color(l.root), tip: new THREE.Color(l.tip)}));
  const stage = document.getElementById('stage'), pins = [...stage.children];
  const CUT = .74, m = {x: 0, y: 0, tx: 0, ty: 0};
  let narrow, V;

  function frame(ms) {
    const vh = innerHeight, out = Math.max(0, vh - stage.getBoundingClientRect().bottom);
    root.visible = out < vh * 1.1;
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
    sc.position.set(lerp(7, 1.75, enter) + leave * .7, TOP - CUT * LEN, .75);
    sc.rotation.x = .25; sc.userData.open(lerp(.34, .035, done) + leave * .2);

    for (const p of pearls) {
      const {u, x} = p.userData;
      p.position.set(x + Math.sin(u * 3 - t * .8) * .13 * u, TOP - u * LEN, .74);
      const s = smoothstep(shared.uBraid.value * 1.24 - u, .15, .24);
      p.visible = s > .01; p.scale.setScalar(Math.max(s, .01));
    }
    m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06;
    root.scale.setScalar(narrow ? .56 : Math.min(1, wide / 11));
    root.position.set(narrow ? 0 : wide * .25, (narrow ? 1.75 : Math.max(0, H / 2 - TOP * root.scale.x + .1)) + out / V * H, 0);
    root.rotation.set(m.y * .08, m.x * .6, 0);
    renderer.render(scene, cam);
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
