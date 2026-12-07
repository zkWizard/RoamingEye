import {
  ClampToEdgeWrapping,
  LinearFilter,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { lookMode, type LookId } from "./looks";

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFrame;
uniform sampler2D uBloom;
uniform float uLook;
uniform float uPass;
uniform float uFinish;
uniform vec2 uResolution;
uniform float uTime;
uniform float uStill;
uniform float uBloomStrength;
varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float grain(vec2 uv) {
  float t = uStill > 0.5 ? 0.0 : uTime;
  vec2 p = floor(uv * uResolution + vec2(t * 48.0, t * 29.0));
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 iron(float t) {
  vec3 c0 = vec3(0.02, 0.00, 0.05);
  vec3 c1 = vec3(0.18, 0.00, 0.42);
  vec3 c2 = vec3(0.62, 0.00, 0.28);
  vec3 c3 = vec3(0.95, 0.12, 0.02);
  vec3 c4 = vec3(1.00, 0.55, 0.00);
  vec3 c5 = vec3(1.00, 0.92, 0.25);
  vec3 c6 = vec3(1.00, 1.00, 0.96);
  t = clamp(t, 0.0, 1.0);
  if (t < 0.16) return mix(c0, c1, t / 0.16);
  if (t < 0.32) return mix(c1, c2, (t - 0.16) / 0.16);
  if (t < 0.48) return mix(c2, c3, (t - 0.32) / 0.16);
  if (t < 0.64) return mix(c3, c4, (t - 0.48) / 0.16);
  if (t < 0.82) return mix(c4, c5, (t - 0.64) / 0.18);
  return mix(c5, c6, (t - 0.82) / 0.18);
}

vec3 night(vec2 uv) {
  float l = luma(texture2D(uFrame, uv).rgb);
  // A data layer's land is dim. Lift it so the continents are a clear
  // phosphor green and only empty ocean stays near black.
  float g = smoothstep(0.0, 0.28, l);
  g = pow(max(g, 0.0), 0.55);
  float spark = smoothstep(0.18, 0.55, l);
  float vig = smoothstep(0.5, 1.05, length(uv - 0.5));
  vec3 dim = vec3(0.0, 0.05, 0.01);
  vec3 mid = vec3(0.20, 0.85, 0.28);
  vec3 hot = vec3(0.75, 1.0, 0.75);
  vec3 color = mix(dim, mid, g) + hot * spark * 0.35;
  color += (grain(uv) - 0.5) * 0.045 * (0.25 + g);
  return color * (1.0 - vig * 0.5);
}

vec3 thermal(vec2 uv) {
  vec2 px = 1.0 / uResolution;
  float l = luma(texture2D(uFrame, uv).rgb);
  float blur = (
    luma(texture2D(uFrame, uv + vec2(px.x, 0.0)).rgb) +
    luma(texture2D(uFrame, uv - vec2(px.x, 0.0)).rgb) +
    luma(texture2D(uFrame, uv + vec2(0.0, px.y)).rgb) +
    luma(texture2D(uFrame, uv - vec2(0.0, px.y)).rgb)
  ) * 0.25;
  float detail = clamp((l - blur) * 1.8, -0.08, 0.08);
  float t = clamp(pow(max(l, 0.0), 0.72) + detail, 0.0, 1.0);
  return iron(t);
}

vec3 noir(vec2 uv) {
  float l = luma(texture2D(uFrame, uv).rgb);
  float lifted = pow(clamp(l, 0.0, 1.0), 0.62);
  float tone = smoothstep(0.02, 0.72, lifted);
  float vig = smoothstep(0.42, 1.05, length(uv - 0.5));
  tone = clamp(tone * (1.0 - vig * 0.5) + (grain(uv) - 0.5) * 0.04, 0.0, 1.0);
  vec3 shadow = vec3(0.07, 0.08, 0.11);
  vec3 paper = vec3(0.95, 0.92, 0.84);
  return mix(shadow, paper, tone);
}

vec3 crt(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  float r2 = dot(c, c);
  vec2 curved = c * (1.0 + 0.11 * r2) * 0.5 + 0.5;
  if (curved.x < 0.0 || curved.y < 0.0 || curved.x > 1.0 || curved.y > 1.0) {
    return vec3(0.0);
  }
  float shift = 1.8 / max(uResolution.x, 1.0);
  vec3 col = vec3(
    texture2D(uFrame, curved + vec2(shift, 0.0)).r,
    texture2D(uFrame, curved).g,
    texture2D(uFrame, curved - vec2(shift, 0.0)).b
  );
  float scan = 0.74 + 0.26 * sin(curved.y * uResolution.y * 3.14159);
  float vig = smoothstep(0.4, 1.0, length(uv - 0.5));
  vec3 graded = pow(max(col, vec3(0.0)), vec3(0.95)) * vec3(0.82, 1.0, 0.78);
  graded *= scan * (1.0 - vig * 0.5);
  graded += (grain(uv) - 0.5) * 0.025;
  return graded;
}

vec3 blueprint(vec2 uv) {
  vec2 px = 1.0 / uResolution;
  float l = luma(texture2D(uFrame, uv).rgb);
  float gx = luma(texture2D(uFrame, uv + vec2(px.x, 0.0)).rgb) - luma(texture2D(uFrame, uv - vec2(px.x, 0.0)).rgb);
  float gy = luma(texture2D(uFrame, uv + vec2(0.0, px.y)).rgb) - luma(texture2D(uFrame, uv - vec2(0.0, px.y)).rgb);
  float edge = smoothstep(0.02, 0.16, length(vec2(gx, gy)));
  float shape = smoothstep(0.16, 0.7, l);
  vec2 gridUv = uv * vec2(40.0, 26.0);
  float grid = 0.0;
  if (fract(gridUv.x) > 0.94 || fract(gridUv.y) > 0.94) grid = 0.18;
  if (fract(gridUv.x * 0.25) > 0.9 || fract(gridUv.y * 0.25) > 0.9) grid = max(grid, 0.32);
  vec3 paper = vec3(0.03, 0.16, 0.42);
  vec3 wash = vec3(0.16, 0.42, 0.72);
  vec3 ink = vec3(0.88, 0.96, 1.0);
  vec3 base = mix(paper, wash, shape * 0.62);
  return mix(base, ink, clamp(edge * 1.05 + grid, 0.0, 1.0));
}

vec3 grade(vec2 uv) {
  if (uLook < 0.5) return texture2D(uFrame, uv).rgb;
  if (uLook < 1.5) return night(uv);
  if (uLook < 2.5) return thermal(uv);
  if (uLook < 3.5) return noir(uv);
  if (uLook < 4.5) return crt(uv);
  return blueprint(uv);
}

void main() {
  vec3 color = uPass < 0.5 ? grade(vUv) : texture2D(uFrame, vUv).rgb;
  if (uFinish > 0.5) {
    color += texture2D(uBloom, vUv).rgb * uBloomStrength;
    vec2 p = (vUv - 0.5) * vec2(1.05, 1.15);
    float vig = smoothstep(0.2, 0.82, length(p));
    color *= 1.0 - vig * 0.62;
    color += (grain(vUv) - 0.5) * 0.055;
  }
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`;

const EXTRACT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFrame;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uFrame, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float hot = max(l, max(c.r, max(c.g, c.b)));
  float k = smoothstep(0.4, 0.75, hot);
  gl_FragColor = vec4(c * k, 1.0);
}
`;

const BLUR_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFrame;
uniform vec2 uDirection;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(uFrame, vUv).rgb * 0.227027;
  sum += texture2D(uFrame, vUv + uDirection).rgb * 0.1945946;
  sum += texture2D(uFrame, vUv - uDirection).rgb * 0.1945946;
  sum += texture2D(uFrame, vUv + uDirection * 2.0).rgb * 0.1216216;
  sum += texture2D(uFrame, vUv - uDirection * 2.0).rgb * 0.1216216;
  sum += texture2D(uFrame, vUv + uDirection * 3.0).rgb * 0.054054;
  sum += texture2D(uFrame, vUv - uDirection * 3.0).rgb * 0.054054;
  gl_FragColor = vec4(sum, 1.0);
}
`;

/**
 * One full-screen pass over the frame that was just drawn. Natural with the
 * cinematic finish off never calls this: the render loop skips the pass.
 */
export class LookCompositor {
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  private readonly scene = new Scene();
  private readonly material: ShaderMaterial;
  private readonly extractMat: ShaderMaterial;
  private readonly blurMat: ShaderMaterial;
  private readonly passScene = new Scene();
  private readonly size = new Vector2();
  private target: WebGLRenderTarget | null = null;
  private gradeTarget: WebGLRenderTarget | null = null;
  private bloomA: WebGLRenderTarget | null = null;
  private bloomB: WebGLRenderTarget | null = null;
  private look: LookId = "natural";
  private cinematic = false;

  constructor(private readonly renderer: WebGLRenderer) {
    this.camera.position.z = 1;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.material = new ShaderMaterial({
      uniforms: {
        uFrame: { value: null },
        uBloom: { value: null },
        uLook: { value: 0 },
        uPass: { value: 0 },
        uFinish: { value: 0 },
        uResolution: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uStill: { value: still ? 1 : 0 },
        uBloomStrength: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
    this.extractMat = this.passMaterial(EXTRACT_FRAG, {
      uFrame: { value: null },
    });
    this.blurMat = this.passMaterial(BLUR_FRAG, {
      uFrame: { value: null },
      uDirection: { value: new Vector2(1, 0) },
    });
    const passQuad = new Mesh(new PlaneGeometry(2, 2), this.extractMat);
    passQuad.frustumCulled = false;
    this.passScene.add(passQuad);
  }

  setGrade(id: LookId, cinematic: boolean): void {
    this.look = id;
    this.cinematic = cinematic;
    this.material.uniforms.uLook.value = lookMode(id);
    if (id === "natural" && !cinematic) this.releaseTargets();
  }

  present(draw: (renderer: WebGLRenderer) => void): void {
    draw(this.renderer);
    if (this.look === "natural" && !this.cinematic) return;
    const frame = this.frameTexture();
    if (!frame) return;
    this.renderer.initRenderTarget(frame);
    this.renderer.copyFramebufferToTexture(frame.texture);
    this.material.uniforms.uTime.value = performance.now() * 0.001;
    this.material.uniforms.uFrame.value = frame.texture;
    this.material.uniforms.uBloom.value = frame.texture;
    this.material.uniforms.uBloomStrength.value = 0;
    this.material.uniforms.uFinish.value = 0;
    this.material.uniforms.uPass.value = 0;

    let source = frame;
    if (this.look !== "natural" && this.cinematic) {
      const graded = this.gradeTexture(frame.width, frame.height);
      this.renderer.setRenderTarget(graded);
      this.renderer.render(this.scene, this.camera);
      source = graded;
    }

    if (this.cinematic) {
      this.bloom(source);
      // uPass 1 samples the picture as it already is. A graded look was
      // written into `source`; grading that again would stack the look twice.
      this.material.uniforms.uFrame.value = source.texture;
      this.material.uniforms.uPass.value = 1;
      this.material.uniforms.uFinish.value = 1;
    }

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.releaseTargets();
    this.material.dispose();
    this.extractMat.dispose();
    this.blurMat.dispose();
    for (const scene of [this.scene, this.passScene]) {
      const quad = scene.children[0];
      if (quad instanceof Mesh) quad.geometry.dispose();
    }
  }

  private bloom(frame: WebGLRenderTarget): void {
    const width = Math.max(1, Math.floor(frame.width / 4));
    const height = Math.max(1, Math.floor(frame.height / 4));
    if (
      !this.bloomA ||
      this.bloomA.width !== width ||
      this.bloomA.height !== height
    ) {
      this.bloomA?.dispose();
      this.bloomB?.dispose();
      this.bloomA = this.makeTarget(width, height);
      this.bloomB = this.makeTarget(width, height);
    }
    const bloomA = this.bloomA;
    const bloomB = this.bloomB;
    if (!bloomB) return;
    this.extractMat.uniforms.uFrame.value = frame.texture;
    this.pass(this.extractMat, bloomA);
    this.blurMat.uniforms.uFrame.value = bloomA.texture;
    this.blurMat.uniforms.uDirection.value.set(1.4 / width, 0);
    this.pass(this.blurMat, bloomB);
    this.blurMat.uniforms.uFrame.value = bloomB.texture;
    this.blurMat.uniforms.uDirection.value.set(0, 1.4 / height);
    this.pass(this.blurMat, bloomA);
    this.material.uniforms.uBloom.value = bloomA.texture;
    this.material.uniforms.uBloomStrength.value = 0.7;
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget): void {
    const mesh = this.passScene.children[0];
    if (mesh instanceof Mesh) mesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.passScene, this.camera);
  }

  private passMaterial(
    fragmentShader: string,
    uniforms: ShaderMaterial["uniforms"]
  ): ShaderMaterial {
    return new ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  private frameTexture(): WebGLRenderTarget | null {
    this.renderer.getDrawingBufferSize(this.size);
    const width = Math.max(1, this.size.x);
    const height = Math.max(1, this.size.y);
    if (
      this.target &&
      this.target.width === width &&
      this.target.height === height
    ) {
      return this.target;
    }
    this.target?.dispose();
    this.target = this.makeTarget(width, height);
    this.material.uniforms.uResolution.value.set(width, height);
    return this.target;
  }

  private gradeTexture(width: number, height: number): WebGLRenderTarget {
    if (
      this.gradeTarget &&
      this.gradeTarget.width === width &&
      this.gradeTarget.height === height
    ) {
      return this.gradeTarget;
    }
    this.gradeTarget?.dispose();
    this.gradeTarget = this.makeTarget(width, height);
    return this.gradeTarget;
  }

  private releaseTargets(): void {
    this.target?.dispose();
    this.target = null;
    this.gradeTarget?.dispose();
    this.gradeTarget = null;
    this.bloomA?.dispose();
    this.bloomB?.dispose();
    this.bloomA = null;
    this.bloomB = null;
  }

  private makeTarget(width: number, height: number): WebGLRenderTarget {
    const target = new WebGLRenderTarget(width, height, {
      depthBuffer: false,
      stencilBuffer: false,
    });
    target.texture.colorSpace = NoColorSpace;
    target.texture.minFilter = LinearFilter;
    target.texture.magFilter = LinearFilter;
    target.texture.wrapS = ClampToEdgeWrapping;
    target.texture.wrapT = ClampToEdgeWrapping;
    target.texture.generateMipmaps = false;
    return target;
  }
}
