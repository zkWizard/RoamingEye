const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/mount-ldGiBvYU.js","assets/dataDelay-k2f4I4EC.js","assets/cuteIcon-BsEVPcTU.js","assets/preload-helper-DdBB-4Xk.js","assets/three-CMNgX_0s.js","assets/geo-CmrLYg1D.js","assets/manifest-y2UecKew.js","assets/records-DdY9-pPL.js"])))=>i.map(i=>d[i]);
import{l as e}from"./geo-CmrLYg1D.js";import{i as t,n,t as r}from"./dataDelay-k2f4I4EC.js";import{n as i}from"./cuteIcon-BsEVPcTU.js";import{t as a}from"./DataDelayNotice-CpyXRds_.js";import{At as o,Ft as s,Nt as c,Pt as l}from"./records-DdY9-pPL.js";import{n as u,t as d}from"./liveFresh-RmNru8EM.js";import{B as f,C as p,D as m,Ht as h,Kt as g,St as _,Tt as v,Vt as y,Z as b,c as x,ct as S,dt as C,g as w,kt as T,m as ee,p as te,pt as ne,rt as E,vt as D,w as re,wt as O}from"./three-CMNgX_0s.js";import{t as ie}from"./preload-helper-DdBB-4Xk.js";var k=[{at:0,rgb:[126,196,255]},{at:3,rgb:[72,214,255]},{at:8,rgb:[64,228,186]},{at:14,rgb:[176,230,72]},{at:22,rgb:[255,214,64]},{at:35,rgb:[255,112,42]},{at:55,rgb:[214,36,120]}],A=[{at:-40,rgb:[40,70,180]},{at:-10,rgb:[70,150,230]},{at:0,rgb:[150,220,230]},{at:12,rgb:[90,190,80]},{at:24,rgb:[240,210,60]},{at:36,rgb:[230,100,40]},{at:46,rgb:[160,30,70]}];function ae(e){if(e.length===0)return`transparent`;let t=e[0].at,n=e[e.length-1].at-t||1;return`linear-gradient(90deg, ${e.map(e=>{let r=(e.at-t)/n*100;return`rgb(${e.rgb[0]}, ${e.rgb[1]}, ${e.rgb[2]}) ${r}%`}).join(`, `)})`}function j(e){return Number.isInteger(e)?e.toFixed(1):String(e)}function M(e){return`vec3(${e.map(e=>(e/255).toFixed(4)).join(`, `)})`}function N(e,t){let n=[`vec3 ${e}(float x) {`];for(let e=1;e<t.length;e++){let r=t[e-1],i=t[e],a=i.at-r.at,o=e===1?`if`:`else if`;n.push(`  ${o} (x <= ${j(i.at)}) return mix(${M(r.rgb)}, ${M(i.rgb)}, clamp((x - ${j(r.at)}) / ${j(a)}, 0.0, 1.0));`)}let r=t[t.length-1];return n.push(`  return ${r?M(r.rgb):`vec3(0.0)`};`),n.push(`}`),n.join(`
`)}var oe=[`north`,`north-northeast`,`northeast`,`east-northeast`,`east`,`east-southeast`,`southeast`,`south-southeast`,`south`,`south-southwest`,`southwest`,`west-southwest`,`west`,`west-northwest`,`northwest`,`north-northwest`];function se(e){let t=(e%360+360)%360;return oe[Math.round(t/22.5)%16]??`north`}var P=2.236936;function ce(e){let t=e*P;return!Number.isFinite(t)||t<1?`Almost no wind`:t<8?`Light wind`:t<18?`Steady wind`:t<31?`Strong wind`:t<47?`Very strong wind`:`Storm wind`}function le(e,t){let n=e.speed*P,r=ce(e.speed),i=se(e.directionDeg),a=!Number.isFinite(n)||n<1?`under 1 mile an hour`:`${Math.round(n)} miles an hour`,o=r===`Almost no wind`?`Almost no wind`:`${r} from the ${i}, ${a}`;return!t||!Number.isFinite(e.t)?o:`${o}, about ${Math.round(e.t*9/5+32)}\u00b0F`}var ue=`roamingeye-wind`,F=`field`,I=`latest`;function de(e){if(e instanceof ArrayBuffer)return e;if(e instanceof Uint8Array){let t=new ArrayBuffer(e.byteLength);return new Uint8Array(t).set(e),t}return null}function fe(){return typeof indexedDB>`u`?Promise.resolve(null):new Promise(e=>{let t=indexedDB.open(ue,1);t.onupgradeneeded=()=>{t.result.objectStoreNames.contains(F)||t.result.createObjectStore(F)},t.onsuccess=()=>e(t.result),t.onerror=()=>e(null)})}async function pe(e=Date.now(),t){let n=await fe();if(!n)return null;try{let r=await new Promise(r=>{let i=n.transaction(F,`readonly`).objectStore(F).get(I);i.onsuccess=()=>{let n=i.result;if(!n||typeof n.savedAt!=`number`||!t?.allowStale&&e-n.savedAt>108e5){r(null);return}let a=de(n.buffer);r(a?{savedAt:n.savedAt,header:n.header,buffer:a}:null)},i.onerror=()=>r(null)});return n.close(),r}catch{return n.close(),null}}async function me(e){let t=await fe();t&&(await new Promise(n=>{let r=t.transaction(F,`readwrite`);r.objectStore(F).put(e,I),r.oncomplete=()=>n(),r.onerror=()=>n(),r.onabort=()=>n()}),t.close())}var he=-32768,L=111320,ge=.2,_e=`https://api.open-meteo.com/v1/forecast`;function ve(e){return`${_e}?latitude=${e.map(e=>R(e.lat)).join(`,`)}&longitude=${e.map(e=>R(e.lon)).join(`,`)}&current=temperature_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=UTC`}function R(e){return String(Math.round(e*1e3)/1e3)}var z={lat0:-90,lon0:-180,dLat:12,dLon:12,nLat:16,nLon:30},ye=32e4;function be(e){let t=[];for(let n=0;n<e.nLat;n++)for(let r=0;r<e.nLon;r++)t.push({lat:e.lat0+n*e.dLat,lon:e.lon0+r*e.dLon});return t}function xe(e,t){let n=t*Math.PI/180;return{u:-e*Math.sin(n),v:-e*Math.cos(n)}}function Se(e,t){let n=Math.hypot(e,t);return n===0?{speed:0,directionDeg:0}:{speed:n,directionDeg:(Math.atan2(-e,-t)*180/Math.PI+360)%360}}function Ce(e,t,n){let r=n!==null&&Number.isFinite(n)?n:NaN;if(e===null||t===null||!Number.isFinite(e)||!Number.isFinite(t))return{u:NaN,v:NaN,t:r};let{u:i,v:a}=xe(e,t);return{u:i,v:a,t:r}}function we(e){return/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e)?`${e}:00Z`:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(e)?`${e}Z`:e}function B(e){return e==null||typeof e!=`number`||!Number.isFinite(e)?null:e}function Te(e){return(Array.isArray(e)?e:[e]).map((e,t)=>{if(!e||typeof e!=`object`)throw Error(`Open-Meteo row ${t} is not an object`);let n=e.current;if(!n||typeof n!=`object`)throw Error(`Open-Meteo row ${t} has no current block`);let r=n;if(typeof r.time!=`string`)throw Error(`Open-Meteo row ${t} has no time`);return{time:r.time,temperature_2m:B(r.temperature_2m),wind_speed_10m:B(r.wind_speed_10m),wind_direction_10m:B(r.wind_direction_10m)}})}function Ee(e,t){let n=e.nLat*e.nLon;if(t.length!==n)throw Error(`Open-Meteo returned ${t.length} rows for a ${n}-cell grid`);let r=new Float32Array(n),i=new Float32Array(n),a=new Float32Array(n),o=0,s=new Map;for(let e=0;e<n;e++){let n=Ce(t[e].wind_speed_10m,t[e].wind_direction_10m,t[e].temperature_2m);r[e]=n.u,i[e]=n.v,a[e]=n.t,Number.isFinite(n.u)&&Number.isFinite(n.v)||(o+=1);let c=t[e].time;s.set(c,(s.get(c)??0)+1)}let c=t[0]?.time??``,l=-1;for(let[e,t]of s)t>l&&(l=t,c=e);return{u:r,v:i,t:a,time:we(c),missing:o}}function De(e){if(!e||typeof e!=`object`)return!1;let t=e;return Number.isFinite(t.lat0)&&Number.isFinite(t.lon0)&&Number.isFinite(t.dLat)&&t.dLat>0&&Number.isFinite(t.dLon)&&t.dLon>0&&Number.isInteger(t.nLat)&&t.nLat>1&&Number.isInteger(t.nLon)&&t.nLon>1&&t.nLat*t.nLon<=ye}function V(e){if(!De(e)||typeof e!=`object`||!e)throw Error(`Wind header is not a grid`);let t=e;if(t.version!==1)throw Error(`Wind header version is not 1`);if(t.encoding!==`int16le`)throw Error(`Wind header encoding is not int16le`);if(!Array.isArray(t.order)||t.order.join(`,`)!==`u,v,t`)throw Error(`Wind header component order is not u, v, t`);if(typeof t.scale!=`number`||!(t.scale>0))throw Error(`Wind header scale is not a positive number`);if(t.missing!==-32768)throw Error(`Wind header missing sentinel changed`);if(typeof t.time!=`string`||t.time.length===0)throw Error(`Wind header has no time`);if(typeof t.source!=`string`||t.source.length===0)throw Error(`Wind header has no source`);return{version:1,time:t.time,lat0:t.lat0,lon0:t.lon0,dLat:t.dLat,dLon:t.dLon,nLat:t.nLat,nLon:t.nLon,encoding:`int16le`,scale:t.scale,order:[`u`,`v`,`t`],missing:he,source:t.source}}function H(e,t){let n=V(t),r=n.nLat*n.nLon;if(e.byteLength!==r*6)throw Error(`Wind field is ${e.byteLength} bytes, expected ${r*6}`);let i=new DataView(e),a=new Float32Array(r),o=new Float32Array(r),s=new Float32Array(r);for(let e=0;e<r;e++)a[e]=U(i,e*6,n),o[e]=U(i,e*6+2,n),s[e]=U(i,e*6+4,n);return{header:n,u:a,v:o,t:s}}function U(e,t,n){let r=e.getInt16(t,!0);return r===n.missing?NaN:r*n.scale}function Oe(e){let t=e.header.nLat*e.header.nLon,n=new Float32Array(t*4);for(let r=0;r<t;r++){let t=e.u[r],i=e.v[r],a=e.t[r],o=Number.isFinite(t)&&Number.isFinite(i);n[r*4]=o?t:0,n[r*4+1]=o?i:0,n[r*4+2]=Number.isFinite(a)?a:0,n[r*4+3]=+!!o}return n}function W(e,t,n){let{nLon:r}=e.header,i=t*r+n,a=e.u[i],o=e.v[i];return!Number.isFinite(a)||!Number.isFinite(o)?null:{u:a,v:o,t:e.t[i]}}function ke(e){let t=0,n=0,r=0,i=0,a=0;for(let o of e)o.weight<=0||(t+=o.weight,n+=o.sample.u*o.weight,r+=o.sample.v*o.weight,Number.isFinite(o.sample.t)&&(i+=o.sample.t*o.weight,a+=o.weight));return t<=0?null:{u:n/t,v:r/t,t:a>0?i/a:NaN}}function Ae(e,t,n){let{lat0:r,lon0:i,dLat:a,dLon:o,nLat:s,nLon:c}=e.header,l=r+(s-1)*a,u=(Math.min(l,Math.max(r,t))-r)/a,d=Math.floor(u),f=Math.min(s-1,d+1),p=f===d?0:u-d,m=c*o,h=((n-i)%m+m)%m/o,g=Math.floor(h)%c,_=h-Math.floor(h),v=(g+1)%c,y=W(e,d,g),b=W(e,d,v),x=W(e,f,g),S=W(e,f,v),C=[];y&&C.push({sample:y,weight:(1-_)*(1-p)}),b&&C.push({sample:b,weight:_*(1-p)}),x&&C.push({sample:x,weight:(1-_)*p}),S&&C.push({sample:S,weight:_*p});let w=ke(C);if(!w)return null;let T=Se(w.u,w.v);return{...w,...T}}function je(e,t){let n=[];for(let r=0;r<e.length;r+=t)n.push(e.slice(r,r+t));return n}function Me(e,t){return typeof Worker>`u`?Promise.resolve(H(e,t)):new Promise((n,r)=>{let i;try{i=new Worker(new URL(`/assets/worker-DpBszmgg.js`,``+import.meta.url),{type:`module`})}catch(e){r(e);return}let a=setTimeout(()=>{i.terminate(),r(Error(`Wind worker timed out`))},8e3);i.onmessage=e=>{clearTimeout(a),i.terminate();let t=e.data;!t||t.error||!t.u||!t.v||!t.t||!t.header?r(Error(t?.error??`Wind worker returned no field`)):n({header:t.header,u:t.u,v:t.v,t:t.t})},i.onerror=()=>{clearTimeout(a),i.terminate(),r(Error(`Wind worker failed`))},i.postMessage({buffer:e.slice(0),header:t})})}async function G(e,t){try{return await Me(e,t)}catch(n){return console.warn(`RoamingEye: wind worker unavailable, decoding on the main thread`,n),H(e,t)}}async function Ne(e,t){let n=be(t),r=[];for(let t of je(n,200)){let n=await e(ve(t));if(!n.ok)throw Error(`Open-Meteo answered ${n.status}`);r.push(...Te(await n.json()))}return r}async function Pe(e){let t=Ee(z,await Ne(e,z));if(t.missing>t.u.length*.5)throw Error(`Open-Meteo wind grid is mostly empty`);return{header:V({...z,version:1,time:t.time,encoding:`int16le`,scale:.01,order:[`u`,`v`,`t`],missing:-32768,source:`open-meteo-fallback`}),u:t.u,v:t.v,t:t.t}}function K(e,t){return u(e,r.wind,t)}async function Fe(e){let t=e?.fetch??fetch,n=e?.baseUrl??`/`??`/`,r=e?.cache===!0||e?.cache!==!1&&e?.fetch===void 0,i=e?.now??Date.now();if(r){let e=await pe(i);if(e)try{let t=await G(e.buffer,V(e.header));if(K(t.header.time,i))return c(o.openMeteo,e.savedAt,!1),t}catch{}}let a=await Ie(t,n,i);if(a&&K(a.field.header.time,i))return r&&me({savedAt:i,header:a.field.header,buffer:a.buffer}),c(o.openMeteo,i,!1),a.field;a&&console.warn(`RoamingEye: saved wind grid is older than the live window, asking Open-Meteo`);try{let e=await Pe(t);return r?await s(o.openMeteo,{header:e.header,u:Array.from(e.u),v:Array.from(e.v),t:Array.from(e.t)},{cacheKey:`open-meteo-coarse`,now:()=>i}):c(o.openMeteo,i,!1),e}catch(e){if(console.warn(`RoamingEye: live wind grid did not answer, using the saved file`,e),a)return a.field;let t=await Le(r,i);if(t)return t;throw e}}async function Ie(e,t,n){try{let r=await e(d(`${t}data/wind/latest.json`,n),{cache:`no-store`});if(!r.ok)return console.warn(`RoamingEye: saved wind grid unavailable (HTTP ${r.status}), asking Open-Meteo`),null;let i=V(await r.json()),a=await e(d(`${t}data/wind/latest.bin`,n),{cache:`no-store`});if(!a.ok)return console.warn(`RoamingEye: saved wind grid unavailable (HTTP ${a.status}), asking Open-Meteo`),null;let o=await a.arrayBuffer();return{field:await G(o,i),buffer:o}}catch(e){return console.warn(`RoamingEye: saved wind grid unavailable, asking Open-Meteo for a coarse grid`,e),null}}async function Le(e,t){if(!e)return null;let n=await pe(t,{allowStale:!0});if(n)try{let e=await G(n.buffer,V(n.header));return c(o.openMeteo,n.savedAt,!0),e}catch{}let r=await l(o.openMeteo,{cacheKey:`open-meteo-coarse`});if(!r)return null;try{let e=V(r.data.header),t=e.nLat*e.nLon;return r.data.u.length!==t||r.data.v.length!==t||r.data.t.length!==t?null:{header:e,u:Float32Array.from(r.data.u),v:Float32Array.from(r.data.v),t:Float32Array.from(r.data.t)}}catch{return null}}var Re=N(`rampSpeed`,k),ze=N(`rampTemp`,A),q=`
float unpack16(vec2 c) {
  float hi = floor(c.r * 255.0 + 0.5);
  float lo = floor(c.g * 255.0 + 0.5);
  return (hi * 256.0 + lo) / 65535.0;
}
vec2 pack16(float n) {
  float x = clamp(n, 0.0, 1.0) * 65535.0;
  float hi = floor(x / 256.0);
  float lo = floor(x - hi * 256.0 + 0.5);
  return vec2(hi / 255.0, lo / 255.0);
}
`,J=`
uniform sampler2D uField;
uniform float uLat0;
uniform float uLon0;
uniform float uDLat;
uniform float uDLon;
uniform float uNLon;
uniform float uNLat;

vec4 sampleField(float lon, float lat) {
  float x = (lon - uLon0) / uDLon;
  float y = (lat - uLat0) / uDLat;
  float x0 = floor(x);
  float y0 = floor(y);
  float fx = clamp(x - x0, 0.0, 1.0);
  float fy = clamp(y - y0, 0.0, 1.0);
  float xa = mod(x0, uNLon);
  float xb = mod(x0 + 1.0, uNLon);
  if (xa < 0.0) xa += uNLon;
  if (xb < 0.0) xb += uNLon;
  float ya = clamp(y0, 0.0, uNLat - 1.0);
  float yb = clamp(y0 + 1.0, 0.0, uNLat - 1.0);
  vec2 size = vec2(uNLon, uNLat);
  vec4 s00 = texture2D(uField, (vec2(xa, ya) + 0.5) / size);
  vec4 s10 = texture2D(uField, (vec2(xb, ya) + 0.5) / size);
  vec4 s01 = texture2D(uField, (vec2(xa, yb) + 0.5) / size);
  vec4 s11 = texture2D(uField, (vec2(xb, yb) + 0.5) / size);
  return mix(mix(s00, s10, fx), mix(s01, s11, fx), fy);
}
`,Y=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,Be=`
precision highp float;
uniform sampler2D uState;
uniform float uDtHours;
uniform float uDtSeconds;
uniform float uSeed;
varying vec2 vUv;
${q}
${J}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec4 s = texture2D(uState, vUv);
  float lon = unpack16(s.rg) * 360.0 - 180.0;
  float lat = unpack16(s.ba) * 180.0 - 90.0;
  vec4 w = sampleField(lon, lat);
  float dtSec = uDtHours * 3600.0;
  float dLat = 0.0;
  float dLon = 0.0;
  if (w.a > 0.5) {
    float latRad = radians(lat);
    float cosLat = max(${ge}, cos(latRad));
    dLat = (w.g * dtSec) / ${L}.0;
    dLon = (w.r * dtSec) / (${L}.0 * cosLat);
  }
  lon += dLon;
  lat += dLat;
  float h = hash(gl_FragCoord.xy + uSeed);
  float h2 = hash(gl_FragCoord.yx - uSeed);
  if (abs(lat) > 84.0 || h < uDtSeconds * 0.012) {
    lon = h * 360.0 - 180.0;
    lat = degrees(asin(clamp(h2 * 2.0 - 1.0, -1.0, 1.0)));
  }
  lon = mod(lon + 180.0, 360.0) - 180.0;
  lat = clamp(lat, -90.0, 90.0);
  gl_FragColor = vec4(pack16((lon + 180.0) / 360.0), pack16((lat + 90.0) / 180.0));
}
`,Ve=`
precision highp float;
uniform sampler2D uTex;
uniform float uDecay;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uTex, vUv) * uDecay;
}
`,He=`
attribute float aIndex;
uniform sampler2D uState;
uniform vec2 uStateSize;
uniform float uPointSize;
varying vec2 vLonLat;
${q}
void main() {
  vec2 ij = vec2(mod(aIndex, uStateSize.x), floor(aIndex / uStateSize.x));
  vec2 uv = (ij + 0.5) / uStateSize;
  vec4 s = texture2D(uState, uv);
  float lon = unpack16(s.rg) * 360.0 - 180.0;
  float lat = unpack16(s.ba) * 180.0 - 90.0;
  vLonLat = vec2(lon, lat);
  float x = (lon + 180.0) / 360.0;
  float y = (lat + 90.0) / 180.0;
  gl_Position = vec4(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uPointSize;
}
`,Ue=`
precision highp float;
uniform float uMode;
varying vec2 vLonLat;
${J}
${Re}
${ze}
void main() {
  vec4 w = sampleField(vLonLat.x, vLonLat.y);
  if (w.a < 0.5) discard;
  float speed = length(w.rg);
  vec3 color = uMode < 0.5 ? rampSpeed(speed) : rampTemp(w.b);
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float falloff = smoothstep(1.0, 0.2, length(pc));
  // Premultiplied. The trail stores color * alpha so a later fade stays
  // transparent instead of turning black.
  float alpha = 0.5 * falloff;
  gl_FragColor = vec4(color * alpha, alpha);
}
`,We=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,Ge=`
precision highp float;
uniform sampler2D uTrail;
varying vec2 vUv;
void main() {
  // c is premultiplied. Cap the coverage so the photo stays visible,
  // and scale rgb with alpha so the fade does not leave a black shell.
  vec4 c = texture2D(uTrail, vUv);
  if (c.a < 0.04) discard;
  float a = min(c.a, 0.52);
  gl_FragColor = vec4(c.rgb * (a / c.a), a);
}
`,Ke=4e4,qe=1e4;function Je(e){let t=e.deviceMemoryGb!==void 0&&e.deviceMemoryGb<=4,n=(e.hardwareConcurrency??8)<=2,r=e.pixelRatio<e.maxPixelRatio-.05;return t||n||r?qe:Ke}function X(e){return e<=1e4?{width:100,height:100}:{width:200,height:200}}function Z(e){return e<=1e4?{width:1024,height:512}:{width:2048,height:1024}}function Q(e){return Math.min(1.35,Math.max(1.05,.4*(Number.isFinite(e)?e:3)))}var Ye=1.55,Xe=10;function Ze(e){let t=Math.min(1,Math.max(0,e))*65535,n=Math.min(255,Math.floor(t/256));return[n,Math.min(255,Math.floor(t-n*256+.5))]}function $(e,t,n){let r=n?E:f,i=new g(e,t,{format:D,type:y,depthBuffer:!1,stencilBuffer:!1,magFilter:r,minFilter:r,generateMipmaps:!1});return i.texture.colorSpace=``,i}function Qe(e){let{lat0:t,lon0:n,dLat:r,dLon:i,nLat:a,nLon:o}=e.header;return{uLat0:{value:t},uLon0:{value:n},uDLat:{value:r},uDLon:{value:i},uNLon:{value:o},uNLat:{value:a}}}var $e=class{object=new m;renderer;ortho=new S(-1,1,1,-1,.1,10);quadScene=new O;stampScene=new O;savedClear=new ee;fieldTexture;stateRead;seedTexture=null;stateA;stateB;trailA;trailB;advectMat;fadeMat;stampMat;displayMat;points;count;lastNow=0;lastTierCheck=0;seed=Math.random()*1e3;constructor(e,t){if(!e.capabilities.isWebGL2)throw Error(`Wind needs WebGL2`);this.renderer=e,this.object.renderOrder=2,this.ortho.position.z=2,this.count=this.desiredCount(),this.fieldTexture=this.uploadField(t);let n=X(this.count),r=Z(this.count);this.stateA=$(n.width,n.height,!0),this.stateB=$(n.width,n.height,!0),this.trailA=$(r.width,r.height,!1),this.trailB=$(r.width,r.height,!1),this.stateRead=this.seedState(n.width,n.height);let i=Qe(t);this.advectMat=new v({uniforms:{...i,uState:{value:this.stateRead},uField:{value:this.fieldTexture},uDtHours:{value:0},uDtSeconds:{value:0},uSeed:{value:this.seed}},vertexShader:Y,fragmentShader:Be,depthTest:!1,depthWrite:!1}),this.fadeMat=new v({uniforms:{uTex:{value:this.trailA.texture},uDecay:{value:1}},vertexShader:Y,fragmentShader:Ve,depthTest:!1,depthWrite:!1,blending:0}),this.stampMat=new v({uniforms:{...i,uState:{value:this.stateRead},uField:{value:this.fieldTexture},uStateSize:{value:new h(n.width,n.height)},uPointSize:{value:Q(3.2)},uMode:{value:0}},vertexShader:He,fragmentShader:Ue,transparent:!0,depthTest:!1,depthWrite:!1,premultipliedAlpha:!0,blending:5,blendEquation:100,blendSrc:201,blendDst:205,blendEquationAlpha:100,blendSrcAlpha:201,blendDstAlpha:205}),this.displayMat=new v({uniforms:{uTrail:{value:this.trailA.texture}},vertexShader:We,fragmentShader:Ge,transparent:!0,depthWrite:!1,toneMapped:!1,premultipliedAlpha:!0,blending:5,blendEquation:100,blendSrc:201,blendDst:205,blendEquationAlpha:100,blendSrcAlpha:201,blendDstAlpha:205});let a=new b(new C(2,2),this.advectMat);a.frustumCulled=!1,this.quadScene.add(a),this.points=this.makePoints(n.width,n.height),this.stampScene.add(this.points);let o=new b(new T(1.0015,96,64),this.displayMat);o.frustumCulled=!1,this.object.add(o),this.clearTarget(this.trailA),this.clearTarget(this.trailB);for(let e=0;e<Xe;e++)this.step(1/45);this.lastNow=performance.now()}setColorMode(e){this.stampMat.uniforms.uMode.value=+(e===`temperature`),this.clearTarget(this.trailA),this.clearTarget(this.trailB)}update(e,t,n=3.2){if(!t||document.hidden){this.lastNow=e;return}e-this.lastTierCheck>2e3&&(this.lastTierCheck=e,this.applyCount(this.desiredCount()));let r=Math.min(.05,Math.max(0,(e-this.lastNow)/1e3));this.lastNow=e,r<=0||(this.stampMat.uniforms.uPointSize.value=Q(n),this.step(r))}dispose(){this.fieldTexture.dispose(),this.seedTexture?.dispose(),this.seedTexture=null,this.stateA.dispose(),this.stateB.dispose(),this.trailA.dispose(),this.trailB.dispose(),this.advectMat.dispose(),this.fadeMat.dispose(),this.stampMat.dispose(),this.displayMat.dispose(),this.points.geometry.dispose();let e=this.object.children[0];e instanceof b&&e.geometry.dispose()}desiredCount(){let e=navigator,t=Math.min(window.devicePixelRatio||1,2);return Je({deviceMemoryGb:e.deviceMemory,hardwareConcurrency:e.hardwareConcurrency,pixelRatio:this.renderer.getPixelRatio(),maxPixelRatio:t})}applyCount(e){if(e===this.count)return;this.count=e;let t=X(e),n=Z(e);this.stateA.dispose(),this.stateB.dispose(),this.trailA.dispose(),this.trailB.dispose(),this.seedTexture?.dispose(),this.seedTexture=null,this.stateA=$(t.width,t.height,!0),this.stateB=$(t.width,t.height,!0),this.trailA=$(n.width,n.height,!1),this.trailB=$(n.width,n.height,!1),this.stateRead=this.seedState(t.width,t.height),this.stampMat.uniforms.uStateSize.value.set(t.width,t.height),this.stampMat.uniforms.uPointSize.value=Q(3.2),this.stampScene.remove(this.points),this.points.geometry.dispose(),this.points=this.makePoints(t.width,t.height),this.stampScene.add(this.points),this.clearTarget(this.trailA),this.clearTarget(this.trailB)}uploadField(e){let{nLon:t,nLat:n}=e.header,r=Oe(e),i=new w(r,t,n,D,re);return i.wrapS=_,i.wrapT=te,i.magFilter=E,i.minFilter=E,i.colorSpace=``,i.needsUpdate=!0,i}seedState(e,t){let n=new Uint8Array(e*t*4);for(let r=0;r<e*t;r++){let e=Math.random()*360-180,t=Math.asin(Math.random()*2-1)*180/Math.PI,[i,a]=Ze((e+180)/360),[o,s]=Ze((t+90)/180);n[r*4]=i,n[r*4+1]=a,n[r*4+2]=o,n[r*4+3]=s}let r=new w(n,e,t);return this.seedTexture?.dispose(),this.seedTexture=r,r.magFilter=E,r.minFilter=E,r.colorSpace=``,r.needsUpdate=!0,r}makePoints(e,t){let n=e*t,r=new Float32Array(n);for(let e=0;e<n;e++)r[e]=e;let i=new x;i.setAttribute(`aIndex`,new p(r,1)),i.setAttribute(`position`,new p(new Float32Array(n*3),3));let a=new ne(i,this.stampMat);return a.frustumCulled=!1,a}step(e){let t=e*18;this.advectMat.uniforms.uState.value=this.stateRead,this.advectMat.uniforms.uDtHours.value=t,this.advectMat.uniforms.uDtSeconds.value=e,this.advectMat.uniforms.uSeed.value=this.seed+=e;let n=this.stateRead===this.stateA.texture?this.stateB:this.stateA;this.quadScene.children[0].material=this.advectMat,this.pass(n,this.quadScene,!0);let r=.5**(e/Ye),i=this.displayMat.uniforms.uTrail.value===this.trailA.texture,a=i?this.trailA:this.trailB,o=i?this.trailB:this.trailA;this.fadeMat.uniforms.uTex.value=a.texture,this.fadeMat.uniforms.uDecay.value=r,this.quadScene.children[0].material=this.fadeMat,this.pass(o,this.quadScene,!0),this.stampMat.uniforms.uState.value=n.texture,this.pass(o,this.stampScene,!1),this.displayMat.uniforms.uTrail.value=o.texture;let s=this.seedTexture!==null&&this.stateRead===this.seedTexture;this.stateRead=n.texture,s&&this.seedTexture&&(this.seedTexture.dispose(),this.seedTexture=null)}clearTarget(e){this.pass(e,this.quadScene,!0,!0)}pass(e,t,n,r=!1){let i=this.renderer,a=i.getRenderTarget(),o=i.autoClear;i.getClearColor(this.savedClear);let s=i.getClearAlpha();i.setRenderTarget(e),i.autoClear=!1,(n||r)&&(i.setClearColor(0,0),i.clear(!0,!1,!1)),r||i.render(t,this.ortho),i.setRenderTarget(a),i.autoClear=o,i.setClearColor(this.savedClear,s)}};async function et(r,i){let a=await Fe(),o=new $e(i,a);r.add(o.object);let s=nt(a),c=document.querySelector(`#app`)??document.body;c.append(s.readout),(document.querySelector(`#legend-stack`)??c).append(s.root);let l=!1,u=``,d=null,f=(e,r)=>{let i=n({feed:`wind`,updatedAt:a.header.time},e),o=r&&d?.visible()?n({feed:`radar`,updatedAt:d.observedAt(e)},e):null,c=t(i,o);s.notice.showLine(r?c.windText:``,r&&c.windDelayed),d?.notice.showLine(c.radarText,c.radarDelayed)};return ie(async()=>{let{mountRadar:e}=await import(`./mount-ldGiBvYU.js`);return{mountRadar:e}},__vite__mapDeps([0,1,2,3,4,5,6,7])).then(({mountRadar:e})=>{d=e(r,s.extra)},()=>{}),s.temperature.addEventListener(`click`,()=>{l=!l,s.temperature.setAttribute(`aria-pressed`,String(l)),o.setColorMode(l?`temperature`:`speed`),tt(s,l)}),{id:`weather`,label:`Weather now`,detail:`Animated wind, coloured by speed`,group:`live`,icon:``,object:r,update(t){let n=r.visible&&!document.hidden,i=r.visible;if(s.root.hidden=!i,s.readout.hidden=!i,o.update(performance.now(),n,t.position.length()),d?.update(t,n),f(Date.now(),n),!n)return;let c=e(t.position),p=Ae(a,c.lat,c.lon),m=p?le(p,l):`No wind in the middle of the view`;m!==u&&(u=m,s.readout.textContent=m)}}}function tt(e,t){let n=t?A:k;e.ramp.style.background=ae(n),e.low.textContent=t?`Cold`:`Calm`,e.high.textContent=t?`Hot`:`Strong`,e.hint.textContent=t?`Blue is cold. Yellow is warm. Red is hot.`:`Blue is a light wind. Yellow is strong. Red is a storm.`,e.ramp.setAttribute(`aria-label`,t?`Air temperature from cold to hot`:`Wind from a light breeze to a storm`)}function nt(e){let t=document.createElement(`div`);t.className=`weather-hud`,t.hidden=!0;let n=document.createElement(`p`);n.className=`weather-readout`,n.textContent=`Wind`;let r=document.createElement(`section`);r.className=`weather-card`,r.setAttribute(`aria-label`,`Wind now`);let o=document.createElement(`p`);o.className=`weather-card__title`,o.append(i(`wind-gust`,18),document.createTextNode(`Wind now`));let s=document.createElement(`div`);s.className=`weather-card__scale`;let c=document.createElement(`span`),l=document.createElement(`div`);l.className=`weather-card__ramp`,l.setAttribute(`role`,`img`);let u=document.createElement(`span`);s.append(c,l,u);let d=document.createElement(`p`);d.className=`weather-card__hint`;let f=new a({variant:`inline`,showWhenFresh:!0});f.render({feed:`wind`,updatedAt:e.header.time},!1,Date.now());let p=document.createElement(`button`);p.type=`button`,p.className=`weather-card__temp`,p.textContent=`Air temperature`,p.setAttribute(`aria-pressed`,`false`);let m=document.createElement(`div`);m.className=`weather-card__extra`,m.dataset.weatherExtra=``,r.append(o,s,d,f.root,p,m),t.append(r);let h={root:t,readout:n,ramp:l,low:c,high:u,hint:d,notice:f,temperature:p,extra:m};return tt(h,!1),h}export{et as mountWindOverlay};