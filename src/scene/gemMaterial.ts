import * as THREE from 'three';

const MAX_PLANES = 80;

/** Plans des facettes (normale + distance), sans doublons. */
function facetPlanes(geometry: THREE.BufferGeometry) {
  const pos = geometry.attributes.position;
  const planes: THREE.Vector4[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const plane = new THREE.Plane();
  for (let i = 0; i < pos.count; i += 3) {
    plane.setFromCoplanarPoints(a.fromBufferAttribute(pos, i), b.fromBufferAttribute(pos, i + 1), c.fromBufferAttribute(pos, i + 2));
    const { normal: n, constant } = plane;
    const known = planes.some((p) => p.x * n.x + p.y * n.y + p.z * n.z > 0.9999 && Math.abs(p.w + constant) < 1e-3);
    if (!known && planes.length < MAX_PLANES) planes.push(new THREE.Vector4(n.x, n.y, n.z, -constant));
  }
  return planes;
}

/**
 * Réfraction d'une pierre convexe : chaque rayon entre, rebondit de facette
 * en facette, puis ressort vers les reflets du studio.
 */
export function createGemMaterial(geometry: THREE.BufferGeometry, studio: THREE.CubeTexture, color: string) {
  const planes = facetPlanes(geometry);
  return new THREE.ShaderMaterial({
    defines: {
      PLANES: planes.length,
      BOUNCES: 4, // rebonds internes : plus = plus d'éclat, plus de calcul
    },
    uniforms: {
      planes: { value: planes },
      studio: { value: studio },
      tint: { value: new THREE.Color(color) },
      ior: { value: 2.2 }, // indice de réfraction (diamant réel : 2,42)
      fire: { value: 0.035 }, // dispersion arc-en-ciel
      brightness: { value: 1.15 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNormal0;
      varying vec3 vView;
      varying mat3 vToWorld;
      void main() {
        vPos = position;
        vNormal0 = normal;
        vView = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        vToWorld = mat3(modelMatrix);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 planes[PLANES];
      uniform samplerCube studio;
      uniform vec3 tint;
      uniform float ior, fire, brightness;
      varying vec3 vPos;
      varying vec3 vNormal0;
      varying vec3 vView;
      varying mat3 vToWorld;

      vec3 light(vec3 dir) {
        vec3 d = normalize(vToWorld * dir);
        return textureCube(studio, vec3(-d.x, d.yz)).rgb;
      }

      void main() {
        vec3 view = normalize(vView);
        vec3 n = normalize(vNormal0);
        vec3 dir = refract(view, n, 1.0 / ior);
        vec3 p = vPos;
        float path = 0.0;
        vec3 exitNormal = -n;

        for (int i = 0; i < BOUNCES; i++) {
          float best = 1e3;
          for (int k = 0; k < PLANES; k++) {
            float s = dot(planes[k].xyz, dir);
            if (s < 1e-4) continue;
            float t = (planes[k].w - dot(planes[k].xyz, p)) / s;
            if (t > 1e-3 && t < best) { best = t; exitNormal = planes[k].xyz; }
          }
          if (best > 1e2) break;
          p += dir * best;
          path += best;
          if (i == BOUNCES - 1 || dot(refract(dir, -exitNormal, ior), dir) > 0.0) break;
          dir = reflect(dir, exitNormal);
        }

        vec3 outside = refract(dir, -exitNormal, ior);
        if (dot(outside, outside) < 0.01) outside = dir;
        vec3 spread = exitNormal * fire;
        vec3 inside = vec3(light(outside - spread).r, light(outside).g, light(outside + spread).b);
        inside *= pow(tint, vec3(0.35 + path * 0.45)) * brightness; // plus le trajet est long, plus la teinte est dense

        float fresnel = 0.12 + 0.88 * pow(1.0 - max(dot(-view, n), 0.0), 5.0);
        gl_FragColor = vec4(mix(inside, light(reflect(view, n)), fresnel), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
