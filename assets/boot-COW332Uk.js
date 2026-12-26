import{Ot as e,Vt as t,X as n,wt as r}from"./three-DX2GE8Oc.js";import{Gt as i,Zt as a}from"./records-Bp60m5tH.js";var o={lat:80.7,lon:-72.7},s={lat:-80.7,lon:107.3},c=Math.PI/180,l=180/Math.PI;function u(e){return Number.isFinite(e)?Math.min(9,Math.max(0,e)):0}function d(e){let t=u(e),n=66.8-2.05*t,r=7.4+.35*t,i=Math.min(78.5,n+r);return{poleward:i,peak:(i+n)/2,equatorward:n,brightness:.38+t/9*.62}}function f(e,t){let n=(90-e)*c,r=(t+180)*c;return{x:-Math.sin(n)*Math.cos(r),y:Math.cos(n),z:Math.sin(n)*Math.sin(r)}}function p(e,t,n){let r=f(e,t),i=f(n.lat,n.lon),a=Math.min(1,Math.max(-1,r.x*i.x+r.y*i.y+r.z*i.z));return Math.asin(a)*l}function m(e){let t=u(e);return t<3?`Calm`:t<5?`Moderate`:t<7?`Active`:`Strong`}function h(e){return`${m(e)} tonight`}function g(e){return e===`Strong chance`?`Strong chance tonight`:e===`Good chance`?`Good chance tonight`:e===`Fair chance`?`Fair chance tonight`:`Unlikely tonight`}function _(e){let t=m(e);return t===`Calm`?`The sky is quiet. Far north places like Tromso and Fairbanks can still see a faint glow if the night is dark and clear.`:t===`Moderate`?`A fair night for the far north. Iceland, northern Norway, Alaska, and northern Canada are the best bets after dark.`:t===`Active`?`A good night. The lights can reach farther south, including parts of Scotland and the northern United States.`:`A strong storm. The lights can reach much farther south than usual. Look toward the pole after dark.`}function v(e,t){let n=m(e),r=t?`Live space weather is in.`:`Live space weather is slow, so this is a typical night.`;return n===`Calm`?`${r} The Sun is calm, so the glow stays close to the poles.`:n===`Moderate`?`${r} The Sun is a bit unsettled, so the glow spreads a little.`:n===`Active`?`${r} The Sun is active, so the glow reaches farther from the poles.`:`${r} The Sun is stormy, so the glow can reach well south of the usual places.`}var y=`Best after 10 PM local time`,b=`This is a preview of a strong storm, not tonight's live sky.`,x=[{id:`tromso`,name:`Tromso`,region:`Norway`,lat:69.6492,lon:18.9553,hemisphere:`north`},{id:`reykjavik`,name:`Reykjavik`,region:`Iceland`,lat:64.1466,lon:-21.9426,hemisphere:`north`},{id:`fairbanks`,name:`Fairbanks`,region:`Alaska`,lat:64.8378,lon:-147.7164,hemisphere:`north`},{id:`yellowknife`,name:`Yellowknife`,region:`Canada`,lat:62.454,lon:-114.3718,hemisphere:`north`},{id:`rovaniemi`,name:`Rovaniemi`,region:`Finland`,lat:66.5039,lon:25.7294,hemisphere:`north`},{id:`abisko`,name:`Abisko`,region:`Sweden`,lat:68.3495,lon:18.8312,hemisphere:`north`},{id:`queenstown`,name:`Queenstown`,region:`New Zealand`,lat:-45.0312,lon:168.6626,hemisphere:`south`},{id:`hobart`,name:`Hobart`,region:`Australia`,lat:-42.8821,lon:147.3272,hemisphere:`south`}];function S(e,t){let n=d(e),r=t.hemisphere===`north`?o:s,i=Math.abs(p(t.lat,t.lon,r)),a=n.equatorward-3.5;return i>=n.peak?`Strong chance`:i>=n.equatorward?`Good chance`:i>=a?`Fair chance`:`Unlikely`}function C(e){let t=e.previewStorm?8:e.kp,n=x.map(e=>{let n=S(t,e);return{spot:e,chance:n,line:g(n)}});return{kp:e.kp,displayKp:t,source:e.source,observedAt:e.observedAt??null,ratingLine:h(t),summary:_(t),solar:v(t,e.source===`live`&&!e.previewStorm),bestTime:y,spots:n}}var w=`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = normalize(world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,T=`
uniform vec3 uNorthPole;
uniform vec3 uSouthPole;
uniform float uPoleward;
uniform float uPeak;
uniform float uEquatorward;
uniform float uBrightness;
uniform float uTime;
varying vec3 vWorld;

float band(float magLat) {
  float halfWidth = max(0.5 * (uPoleward - uEquatorward), 0.8);
  float dist = abs(magLat - uPeak) / halfWidth;
  float core = smoothstep(1.05, 0.12, dist);
  float veil = smoothstep(1.45, 0.55, dist) * 0.45;
  return max(core, veil);
}

void main() {
  vec3 p = normalize(vWorld);
  float north = degrees(asin(clamp(dot(p, uNorthPole), -1.0, 1.0)));
  float south = degrees(asin(clamp(dot(p, uSouthPole), -1.0, 1.0)));
  float glow = max(band(north), band(south));
  if (glow <= 0.01) discard;
  float pulse = 0.88 + 0.12 * sin(uTime * 1.4 + p.x * 8.0 + p.z * 6.0);
  float edge = smoothstep(uEquatorward - 1.5, uPeak, max(north, south));
  vec3 green = vec3(0.25, 1.0, 0.48);
  vec3 violet = vec3(0.62, 0.38, 1.0);
  vec3 color = mix(violet, green, edge);
  float alpha = glow * uBrightness * pulse * 0.82;
  gl_FragColor = vec4(color * (0.75 + glow), alpha);
}
`;function E(e,n){let r=f(e,n);return new t(r.x,r.y,r.z)}function D(t){let i=new r({uniforms:{uNorthPole:{value:E(o.lat,o.lon)},uSouthPole:{value:E(s.lat,s.lon)},uPoleward:{value:74},uPeak:{value:70},uEquatorward:{value:66},uBrightness:{value:.5},uTime:{value:0}},vertexShader:w,fragmentShader:T,transparent:!0,depthWrite:!1,blending:2,toneMapped:!1}),a=new n(new e(1.02,96,96),i);return a.name=`aurora-glow`,a.renderOrder=3,a.frustumCulled=!1,a.visible=!1,t.add(a),{setActivity(e){let t=d(e);i.uniforms.uPoleward.value=t.poleward,i.uniforms.uPeak.value=t.peak,i.uniforms.uEquatorward.value=t.equatorward,i.uniforms.uBrightness.value=t.brightness},setVisible(e){a.visible=e},tick(e){i.uniforms.uTime.value=e/1e3},dispose(){t.remove(a),a.geometry.dispose(),i.dispose()}}}function O(e=new Date){let t=e.getUTCMonth(),n=2;(t===2||t===3||t===8||t===9)&&(n+=.8);let r=e.getUTCHours();return(r>=20||r<=2)&&(n+=.3),u(Math.min(3.4,n))}function k(e=new Date){return e.toISOString()}function A(e){if(typeof e==`number`&&Number.isFinite(e))return e;if(typeof e==`string`&&e.trim()!==``){let t=Number(e);if(Number.isFinite(t))return t}return null}function j(e){if(!Array.isArray(e)||e.length===0)return null;for(let t=e.length-1;t>=0;--t){let n=e[t];if(!n||typeof n!=`object`)continue;let r=n,i=A(r.Kp)??A(r.kp)??A(r.estimated_kp)??A(r.kp_index),a=typeof r.time_tag==`string`?r.time_tag:typeof r.timeTag==`string`?r.timeTag:null;if(i!==null&&a)return{kp:u(i),observedAt:a}}return null}function M(e){if(!e||typeof e!=`object`)return null;let t=e,n=t.coordinates;if(!Array.isArray(n)||n.length===0)return null;let r=null,i=null,a=0;for(let e of n){if(!Array.isArray(e)||e.length<3)continue;let t=A(e[1]),n=A(e[2]);t!==null&&n!==null&&(n>a&&(a=n),n<8||(t>=0?r=r===null?t:Math.min(r,t):i=i===null?t:Math.max(i,t)))}return a<=0&&r===null&&i===null?null:{observedAt:typeof t[`Observation Time`]==`string`?t[`Observation Time`]:typeof t[`Forecast Time`]==`string`?t[`Forecast Time`]:null,northEdge:r,southEdge:i,peak:a}}function ee(e){return e===null||!Number.isFinite(e)?null:u((66.8-e)/2.05)}var te=`https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json`,N=`https://services.swpc.noaa.gov/json/ovation_aurora_latest.json`;async function P(e,t){let n=t.fetchJson??(e=>i(e,{retries:0,timeoutMs:2800}));try{return await n(e)}catch{return null}}async function F(e={}){let t=e.now?.()??new Date;if(!(e.online??a)())return C({kp:O(t),source:`fallback`,observedAt:k(t)});let[n,r]=await Promise.all([P(te,e),P(N,e)]),i=j(n),o=M(r),s=o?ee(o.northEdge):null;return C(i||s!==null?{kp:u(i&&s!==null?Math.max(i.kp,s):i?.kp??s??O(t)),source:`live`,observedAt:i?.observedAt??o?.observedAt??k(t)}:{kp:O(t),source:`fallback`,observedAt:k(t)})}function I(e){let t=document.createElement(`aside`);t.id=`aurora-panel`,t.className=`aurora-panel`,t.hidden=!0,t.setAttribute(`aria-label`,`Northern Lights tonight`),document.getElementById(`app`)?.append(t);let n=(e,n,r)=>{let i=e?.ratingLine??`Checking tonight`,a=e?.summary??`Looking up tonight's sky. The glow will appear in a moment.`,o=e?.solar??``,s=e?.bestTime??`Best after 10 PM local time`,c=e?.spots??[];t.innerHTML=`
      <div class="aurora-panel__head">
        <div>
          <p class="aurora-panel__kicker">Live aurora forecast</p>
          <h2 class="aurora-panel__title">Northern Lights</h2>
        </div>
        <button type="button" class="aurora-panel__close" aria-label="Close Northern Lights">Close</button>
      </div>
      <p class="aurora-panel__rating">${i}</p>
      <p class="aurora-panel__summary">${a}</p>
      <p class="aurora-panel__meta">${s}</p>
      ${o?`<p class="aurora-panel__meta aurora-panel__solar">${o}</p>`:``}
      ${n?`<p class="aurora-panel__preview-note">${b}</p>`:``}
      <div class="aurora-panel__toggle" role="group" aria-label="Tonight or a strong storm">
        <button type="button" class="aurora-panel__mode" data-preview="false" aria-pressed="${n?`false`:`true`}">Tonight</button>
        <button type="button" class="aurora-panel__mode" data-preview="true" aria-pressed="${n?`true`:`false`}">Strong storm preview</button>
      </div>
      <ul class="aurora-panel__spots">
        ${c.map(e=>`
          <li class="aurora-panel__spot">
            <div>
              <p class="aurora-panel__place">${e.spot.name}</p>
              <p class="aurora-panel__chance">${e.line}, ${e.spot.region}</p>
            </div>
            <button type="button" class="aurora-panel__fly" data-lat="${e.spot.lat}" data-lon="${e.spot.lon}" data-name="${e.spot.name}">Fly there</button>
          </li>`).join(``)}
      </ul>
      ${r?`<p class="aurora-panel__meta">Updating the live sky…</p>`:``}
    `},r=null,i=!1;return n(null,!1,!0),t.addEventListener(`click`,t=>{let n=t.target;if(!(n instanceof Element))return;if(n.closest(`.aurora-panel__close`)){e.onClose();return}let r=n.closest(`.aurora-panel__mode`);if(r){i=r.dataset.preview===`true`,e.onPreview(i);return}let a=n.closest(`.aurora-panel__fly`);if(!a)return;let o=Number(a.dataset.lat),s=Number(a.dataset.lon),c=a.dataset.name??`this place`;Number.isFinite(o)&&Number.isFinite(s)&&e.onFly(o,s,c)}),{root:t,show(){t.hidden=!1},hide(){t.hidden=!0},setLoading(e){n(r,i,e)},render(e,t){r=e,i=t,n(e,t,!1)}}}var L={lat:72,lon:18,distance:1.85},R=1.55,z=null,B=null,V=null,H=null,U=!1,W=!1,G=0,K=null;function q(){return new URLSearchParams(window.location.search).get(`aurora`)===`1`||window.location.hash.includes(`aurora`)}function J(){z&&(B??=D(z.scene),V??=I({onClose:()=>$(),onPreview:e=>{U=e,Y()},onFly:(e,t,n)=>{z?.flyTo(e,t,R),z?.announce(`Flying to ${n}`)}}),K||(K=document.createElement(`button`),K.type=`button`,K.id=`northern-lights-open`,K.className=`northern-lights-open`,K.textContent=`Northern Lights`,K.setAttribute(`aria-label`,`Northern Lights, live aurora forecast`),K.setAttribute(`aria-pressed`,`false`),K.addEventListener(`click`,()=>{W?$():Q()}),document.getElementById(`app`)?.append(K)))}function Y(){if(!H||!B||!V)return;let e=C({kp:H.kp,source:H.source,observedAt:H.observedAt,previewStorm:U});B.setActivity(e.displayKp),V.render(e,U)}function X(e){W&&(B?.tick(e),G=window.requestAnimationFrame(X))}async function Z(){V?.setLoading(!0),H=await F(),Y()}async function Q(){z&&(J(),W=!0,U=!1,document.body.classList.add(`aurora-open`),z.dismissWelcome(),K?.setAttribute(`aria-pressed`,`true`),B?.setVisible(!0),V?.show(),z.flyTo(L.lat,L.lon,L.distance),z.announce(`Northern Lights view`),window.cancelAnimationFrame(G),G=window.requestAnimationFrame(X),H||(B?.setActivity(2),V?.setLoading(!0)),await Z())}function $(){W=!1,U=!1,document.body.classList.remove(`aurora-open`),K?.setAttribute(`aria-pressed`,`false`),B?.setVisible(!1),V?.hide(),window.cancelAnimationFrame(G)}function ne(e){z=e,J(),window.addEventListener(`aurora-open`,()=>{Q()}),(q()||document.documentElement.dataset.aurora===`open`)&&Q()}export{ne as mountAuroraView};