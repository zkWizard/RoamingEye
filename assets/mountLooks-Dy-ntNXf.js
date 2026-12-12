import{Bt as e,Ct as t,Wt as n,X as r,f as i,st as a,ut as o,wt as s,z as c}from"./three-DX2GE8Oc.js";import{i as l,r as u,t as d}from"./looks-Bx-6H58s.js";var f=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,p=`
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
`,m=`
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
`,h=`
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
`,g=class{renderer;camera=new a(-1,1,1,-1,.1,10);scene=new t;material;extractMat;blurMat;passScene=new t;size=new e;target=null;gradeTarget=null;bloomA=null;bloomB=null;look=`natural`;cinematic=!1;constructor(t){this.renderer=t,this.camera.position.z=1;let n=window.matchMedia(`(prefers-reduced-motion: reduce)`).matches;this.material=new s({uniforms:{uFrame:{value:null},uBloom:{value:null},uLook:{value:0},uPass:{value:0},uFinish:{value:0},uResolution:{value:new e(1,1)},uTime:{value:0},uStill:{value:+!!n},uBloomStrength:{value:0}},vertexShader:f,fragmentShader:p,depthTest:!1,depthWrite:!1,toneMapped:!1});let i=new r(new o(2,2),this.material);i.frustumCulled=!1,this.scene.add(i),this.extractMat=this.passMaterial(m,{uFrame:{value:null}}),this.blurMat=this.passMaterial(h,{uFrame:{value:null},uDirection:{value:new e(1,0)}});let a=new r(new o(2,2),this.extractMat);a.frustumCulled=!1,this.passScene.add(a)}setGrade(e,t){this.look=e,this.cinematic=t,this.material.uniforms.uLook.value=l(e),e===`natural`&&!t&&this.releaseTargets()}present(e){if(e(this.renderer),this.look===`natural`&&!this.cinematic)return;let t=this.frameTexture();if(!t)return;this.renderer.initRenderTarget(t),this.renderer.copyFramebufferToTexture(t.texture),this.material.uniforms.uTime.value=performance.now()*.001,this.material.uniforms.uFrame.value=t.texture,this.material.uniforms.uBloom.value=t.texture,this.material.uniforms.uBloomStrength.value=0,this.material.uniforms.uFinish.value=0,this.material.uniforms.uPass.value=0;let n=t;if(this.look!==`natural`&&this.cinematic){let e=this.gradeTexture(t.width,t.height);this.renderer.setRenderTarget(e),this.renderer.render(this.scene,this.camera),n=e}this.cinematic&&(this.bloom(n),this.material.uniforms.uFrame.value=n.texture,this.material.uniforms.uPass.value=1,this.material.uniforms.uFinish.value=1),this.renderer.setRenderTarget(null),this.renderer.render(this.scene,this.camera)}dispose(){this.releaseTargets(),this.material.dispose(),this.extractMat.dispose(),this.blurMat.dispose();for(let e of[this.scene,this.passScene]){let t=e.children[0];t instanceof r&&t.geometry.dispose()}}bloom(e){let t=Math.max(1,Math.floor(e.width/4)),n=Math.max(1,Math.floor(e.height/4));this.bloomA&&this.bloomA.width===t&&this.bloomA.height===n||(this.bloomA?.dispose(),this.bloomB?.dispose(),this.bloomA=this.makeTarget(t,n),this.bloomB=this.makeTarget(t,n));let r=this.bloomA,i=this.bloomB;i&&(this.extractMat.uniforms.uFrame.value=e.texture,this.pass(this.extractMat,r),this.blurMat.uniforms.uFrame.value=r.texture,this.blurMat.uniforms.uDirection.value.set(1.4/t,0),this.pass(this.blurMat,i),this.blurMat.uniforms.uFrame.value=i.texture,this.blurMat.uniforms.uDirection.value.set(0,1.4/n),this.pass(this.blurMat,r),this.material.uniforms.uBloom.value=r.texture,this.material.uniforms.uBloomStrength.value=.7)}pass(e,t){let n=this.passScene.children[0];n instanceof r&&(n.material=e),this.renderer.setRenderTarget(t),this.renderer.render(this.passScene,this.camera)}passMaterial(e,t){return new s({uniforms:t,vertexShader:f,fragmentShader:e,depthTest:!1,depthWrite:!1,toneMapped:!1})}frameTexture(){this.renderer.getDrawingBufferSize(this.size);let e=Math.max(1,this.size.x),t=Math.max(1,this.size.y);return this.target&&this.target.width===e&&this.target.height===t||(this.target?.dispose(),this.target=this.makeTarget(e,t),this.material.uniforms.uResolution.value.set(e,t)),this.target}gradeTexture(e,t){return this.gradeTarget&&this.gradeTarget.width===e&&this.gradeTarget.height===t||(this.gradeTarget?.dispose(),this.gradeTarget=this.makeTarget(e,t)),this.gradeTarget}releaseTargets(){this.target?.dispose(),this.target=null,this.gradeTarget?.dispose(),this.gradeTarget=null,this.bloomA?.dispose(),this.bloomB?.dispose(),this.bloomA=null,this.bloomB=null}makeTarget(e,t){let r=new n(e,t,{depthBuffer:!1,stencilBuffer:!1});return r.texture.colorSpace=``,r.texture.minFilter=c,r.texture.magFilter=c,r.texture.wrapS=i,r.texture.wrapT=i,r.texture.generateMipmaps=!1,r}};function _(e){let t=new g(e.renderer),n=e.initial,r=e.cinematic,i=[];t.setGrade(n,r);let a=()=>{for(let e of i){for(let t of e.buttons)t.setAttribute(`aria-pressed`,String(t.dataset.look===n));e.finish.setAttribute(`aria-checked`,String(r))}document.documentElement.dataset.look=n,r?document.documentElement.dataset.finish=`cinematic`:delete document.documentElement.dataset.finish,t.setGrade(n,r)},o=()=>{a(),e.onChange(n,r)},s=t=>{t!==n&&(n=t,o(),e.announce?.(u(t)))},c=t=>{t!==r&&(r=t,o(),e.announce?.(t?`Cinematic finish on`:`Cinematic finish off`))},l=e=>{let t=document.createElement(`div`);if(t.className=e?`look-row look-panel`:`look-panel`,e){let e=document.createElement(`span`);e.className=`look-row__label`,e.textContent=`Picture style`,t.append(e)}let a=document.createElement(`div`);a.className=`look-grid`,a.setAttribute(`role`,`group`),a.setAttribute(`aria-label`,`Picture style`);let o=[];for(let t of d){let r=document.createElement(`button`);r.type=`button`,r.className=e?`look-row__button look-choice`:`look-choice`,r.dataset.look=t.id,r.setAttribute(`aria-pressed`,String(t.id===n));let i=document.createElement(`span`);i.className=`look-swatch look-swatch--${t.id}`,i.setAttribute(`aria-hidden`,`true`);let c=document.createElement(`span`);c.className=`look-choice__name`,c.textContent=t.label,r.append(i,c),r.addEventListener(`click`,()=>s(t.id)),o.push(r),a.append(r)}let l=document.createElement(`button`);l.type=`button`,l.className=`look-finish`,l.setAttribute(`role`,`switch`),l.setAttribute(`aria-checked`,String(r));let u=document.createElement(`span`);u.className=`look-finish__text`;let f=document.createElement(`span`);f.className=`look-finish__name`,f.textContent=`Cinematic finish`;let p=document.createElement(`span`);return p.className=`look-finish__hint`,p.textContent=`Soft glow, darker corners, a little grain`,u.append(f,p),l.append(u),l.addEventListener(`click`,()=>c(!r)),t.append(a,l),i.push({buttons:o,finish:l}),t};e.host&&e.host.prepend(l(!0));let f=document.createElement(`div`);f.className=`look-picker`,f.setAttribute(`role`,`dialog`),f.setAttribute(`aria-labelledby`,`look-picker-title`),f.hidden=!0;let p=document.createElement(`div`);p.className=`look-picker__head`;let m=document.createElement(`h2`);m.id=`look-picker-title`,m.className=`look-picker__title`,m.textContent=`Picture style`;let h=document.createElement(`button`);h.type=`button`,h.className=`look-picker__close`,h.textContent=`Close`,p.append(m,h);let _=document.createElement(`p`);_.className=`look-picker__note`,_.textContent=`Shows in the shared link, the saved picture, and the video.`,f.append(p,_,l(!1)),(document.getElementById(`app`)??document.body).append(f);let v=()=>{f.hidden||(f.hidden=!0,document.querySelector(`#look-link`)?.focus())};return h.addEventListener(`click`,v),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||f.hidden||(e.preventDefault(),v())}),document.addEventListener(`pointerdown`,e=>{if(f.hidden)return;let t=e.target;t instanceof Node&&(f.contains(t)||t instanceof Element&&t.closest(`#look-link`)||v())}),a(),{present(e){t.present(e)},applyLook:s,setCinematic:c,openPicker(){f.hidden=!1,h.focus()},dispose(){t.dispose(),f.remove(),delete document.documentElement.dataset.look,delete document.documentElement.dataset.finish}}}export{_ as mountLooks};