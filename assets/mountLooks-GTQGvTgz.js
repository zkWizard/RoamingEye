import{n as e,r as t,t as n}from"./theme-BDRrSJcf.js";import{n as r,r as i,t as a}from"./settingsCopy-DM_kDOHu.js";import{Bt as o,Ct as s,Wt as c,X as l,f as u,st as d,ut as f,wt as p,z as m}from"./three-DX2GE8Oc.js";import{i as h,r as g,t as _}from"./looks-BXNFBP1w.js";function v(){let e=document.documentElement.getAttribute(`data-theme`);return t(e)?e:`dark`}function y(t){if(t.querySelector(`.appearance-row`)){r(t);return}let o=a.appearance,s=document.createElement(`div`);s.className=`appearance-row`;let c=document.createElement(`span`);c.className=`appearance-row__label`,c.textContent=o.label;let l=document.createElement(`div`);l.className=`appearance-row__choices`,l.setAttribute(`role`,`group`),l.setAttribute(`aria-label`,o.label);let u=new Map;for(let e of[`light`,`dark`]){let t=document.createElement(`button`);t.type=`button`,t.className=`appearance-choice`,t.dataset.themeChoice=e,t.textContent=e===`light`?o.light:o.dark,t.addEventListener(`click`,()=>p(e)),u.set(e,t),l.append(t)}let d=document.createElement(`p`);d.className=`appearance-row__detail`,d.textContent=o.detail;let f=()=>{let e=v();for(let[t,n]of u){let r=t===e;n.setAttribute(`aria-pressed`,String(r)),n.title=r?`${o.label}: ${n.textContent} is on`:`${o.label}: switch to ${n.textContent}`}},p=t=>{document.documentElement.setAttribute(`data-theme`,t);try{window.localStorage.setItem(e,t)}catch{}f(),window.dispatchEvent(new CustomEvent(n,{detail:t}))};window.addEventListener(n,()=>f()),s.append(c,l,d),t.prepend(s),f(),r(t),i(t)}var b=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,x=`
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
`,S=`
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
`,C=`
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
`,w=class{renderer;camera=new d(-1,1,1,-1,.1,10);scene=new s;material;extractMat;blurMat;passScene=new s;size=new o;target=null;gradeTarget=null;bloomA=null;bloomB=null;look=`natural`;cinematic=!1;constructor(e){this.renderer=e,this.camera.position.z=1;let t=window.matchMedia(`(prefers-reduced-motion: reduce)`).matches;this.material=new p({uniforms:{uFrame:{value:null},uBloom:{value:null},uLook:{value:0},uPass:{value:0},uFinish:{value:0},uResolution:{value:new o(1,1)},uTime:{value:0},uStill:{value:+!!t},uBloomStrength:{value:0}},vertexShader:b,fragmentShader:x,depthTest:!1,depthWrite:!1,toneMapped:!1});let n=new l(new f(2,2),this.material);n.frustumCulled=!1,this.scene.add(n),this.extractMat=this.passMaterial(S,{uFrame:{value:null}}),this.blurMat=this.passMaterial(C,{uFrame:{value:null},uDirection:{value:new o(1,0)}});let r=new l(new f(2,2),this.extractMat);r.frustumCulled=!1,this.passScene.add(r)}setGrade(e,t){this.look=e,this.cinematic=t,this.material.uniforms.uLook.value=h(e),e===`natural`&&!t&&this.releaseTargets()}present(e){if(e(this.renderer),this.look===`natural`&&!this.cinematic)return;let t=this.frameTexture();if(!t)return;this.renderer.initRenderTarget(t),this.renderer.copyFramebufferToTexture(t.texture),this.material.uniforms.uTime.value=performance.now()*.001,this.material.uniforms.uFrame.value=t.texture,this.material.uniforms.uBloom.value=t.texture,this.material.uniforms.uBloomStrength.value=0,this.material.uniforms.uFinish.value=0,this.material.uniforms.uPass.value=0;let n=t;if(this.look!==`natural`&&this.cinematic){let e=this.gradeTexture(t.width,t.height);this.renderer.setRenderTarget(e),this.renderer.render(this.scene,this.camera),n=e}this.cinematic&&(this.bloom(n),this.material.uniforms.uFrame.value=n.texture,this.material.uniforms.uPass.value=1,this.material.uniforms.uFinish.value=1),this.renderer.setRenderTarget(null),this.renderer.render(this.scene,this.camera)}dispose(){this.releaseTargets(),this.material.dispose(),this.extractMat.dispose(),this.blurMat.dispose();for(let e of[this.scene,this.passScene]){let t=e.children[0];t instanceof l&&t.geometry.dispose()}}bloom(e){let t=Math.max(1,Math.floor(e.width/4)),n=Math.max(1,Math.floor(e.height/4));this.bloomA&&this.bloomA.width===t&&this.bloomA.height===n||(this.bloomA?.dispose(),this.bloomB?.dispose(),this.bloomA=this.makeTarget(t,n),this.bloomB=this.makeTarget(t,n));let r=this.bloomA,i=this.bloomB;i&&(this.extractMat.uniforms.uFrame.value=e.texture,this.pass(this.extractMat,r),this.blurMat.uniforms.uFrame.value=r.texture,this.blurMat.uniforms.uDirection.value.set(1.4/t,0),this.pass(this.blurMat,i),this.blurMat.uniforms.uFrame.value=i.texture,this.blurMat.uniforms.uDirection.value.set(0,1.4/n),this.pass(this.blurMat,r),this.material.uniforms.uBloom.value=r.texture,this.material.uniforms.uBloomStrength.value=.7)}pass(e,t){let n=this.passScene.children[0];n instanceof l&&(n.material=e),this.renderer.setRenderTarget(t),this.renderer.render(this.passScene,this.camera)}passMaterial(e,t){return new p({uniforms:t,vertexShader:b,fragmentShader:e,depthTest:!1,depthWrite:!1,toneMapped:!1})}frameTexture(){this.renderer.getDrawingBufferSize(this.size);let e=Math.max(1,this.size.x),t=Math.max(1,this.size.y);return this.target&&this.target.width===e&&this.target.height===t||(this.target?.dispose(),this.target=this.makeTarget(e,t),this.material.uniforms.uResolution.value.set(e,t)),this.target}gradeTexture(e,t){return this.gradeTarget&&this.gradeTarget.width===e&&this.gradeTarget.height===t||(this.gradeTarget?.dispose(),this.gradeTarget=this.makeTarget(e,t)),this.gradeTarget}releaseTargets(){this.target?.dispose(),this.target=null,this.gradeTarget?.dispose(),this.gradeTarget=null,this.bloomA?.dispose(),this.bloomB?.dispose(),this.bloomA=null,this.bloomB=null}makeTarget(e,t){let n=new c(e,t,{depthBuffer:!1,stencilBuffer:!1});return n.texture.colorSpace=``,n.texture.minFilter=m,n.texture.magFilter=m,n.texture.wrapS=u,n.texture.wrapT=u,n.texture.generateMipmaps=!1,n}};function T(e){let t=new w(e.renderer),n=e.initial,o=e.cinematic,s=[];t.setGrade(n,o);let c=()=>{for(let e of s){for(let t of e.buttons)t.setAttribute(`aria-pressed`,String(t.dataset.look===n));e.finish.setAttribute(`aria-checked`,String(o))}document.documentElement.dataset.look=n,o?document.documentElement.dataset.finish=`cinematic`:delete document.documentElement.dataset.finish,t.setGrade(n,o)},l=()=>{c(),e.onChange(n,o)},u=t=>{t!==n&&(n=t,l(),e.announce?.(g(t)))},d=t=>{t!==o&&(o=t,l(),e.announce?.(t?a.film.on:a.film.off))},f=e=>{let t=document.createElement(`div`);if(t.className=e?`look-row look-panel`:`look-panel`,e){let e=document.createElement(`span`);e.className=`look-row__label`,e.textContent=a.picture.label,t.append(e)}let r=document.createElement(`div`);r.className=`look-grid`,r.setAttribute(`role`,`group`),r.setAttribute(`aria-label`,a.picture.label);let i=[];for(let t of _){let a=document.createElement(`button`);a.type=`button`,a.className=e?`look-row__button look-choice`:`look-choice`,a.dataset.look=t.id,a.setAttribute(`aria-pressed`,String(t.id===n));let o=document.createElement(`span`);o.className=`look-swatch look-swatch--${t.id}`,o.setAttribute(`aria-hidden`,`true`);let s=document.createElement(`span`);s.className=`look-choice__name`,s.textContent=t.label,a.append(o,s),a.addEventListener(`click`,()=>u(t.id)),i.push(a),r.append(a)}let c=document.createElement(`button`);c.type=`button`,c.className=`look-finish`,c.setAttribute(`role`,`switch`),c.setAttribute(`aria-checked`,String(o));let l=document.createElement(`span`);l.className=`look-finish__text`;let f=document.createElement(`span`);f.className=`look-finish__name`,f.textContent=a.film.label;let p=document.createElement(`span`);return p.className=`look-finish__hint`,p.textContent=a.film.detail,l.append(f,p),c.append(l),c.addEventListener(`click`,()=>d(!o)),t.append(r,c),s.push({buttons:i,finish:c}),t};e.host&&(y(e.host),e.host.append(f(!0)),r(e.host),i(e.host));let p=document.createElement(`div`);p.className=`look-picker`,p.setAttribute(`role`,`dialog`),p.setAttribute(`aria-labelledby`,`look-picker-title`),p.hidden=!0;let m=document.createElement(`div`);m.className=`look-picker__head`;let h=document.createElement(`h2`);h.id=`look-picker-title`,h.className=`look-picker__title`,h.textContent=a.picture.label;let v=document.createElement(`button`);v.type=`button`,v.className=`look-picker__close`,v.textContent=`Close`,m.append(h,v);let b=document.createElement(`p`);b.className=`look-picker__note`,b.textContent=a.picture.note,p.append(m,b,f(!1)),(document.getElementById(`app`)??document.body).append(p);let x=()=>{p.hidden||(p.hidden=!0,document.querySelector(`#look-link`)?.focus())};return v.addEventListener(`click`,x),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||p.hidden||(e.preventDefault(),x())}),document.addEventListener(`pointerdown`,e=>{if(p.hidden)return;let t=e.target;t instanceof Node&&(p.contains(t)||t instanceof Element&&t.closest(`#look-link`)||x())}),c(),{present(e){t.present(e)},applyLook:u,setCinematic:d,openPicker(){p.hidden=!1,v.focus()},dispose(){t.dispose(),p.remove(),delete document.documentElement.dataset.look,delete document.documentElement.dataset.finish}}}export{T as mountLooks};