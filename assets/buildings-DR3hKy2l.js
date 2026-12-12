import{E as e,Rt as t,S as n,Vt as r,X as i,Y as a,c as o,d as s,ht as c,wt as l}from"./three-DX2GE8Oc.js";import{a as u}from"./terrain-DZAhFgLv.js";import{t as d}from"./preload-helper-DdBB-4Xk.js";var f=4096;function p(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function m(e,t,n,r,i,a=f){let o=a>0?a:f,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function h(e,t,n){return`${e}/${t}/${n}`}function g(e,t,n,r=f){return m(r/2,r/2,e,t,n,r)}function _(e){if(!e)return 12;let t=y(e.render_height);if(t!=null)return b(t);let n=y(e.height);if(n!=null)return b(n);let r=y(e[`building:levels`]);return r==null?12:b(r*3.2)}function ee(e){if(!e)return!1;let t=e.hide_3d;return t===!0||t===1||t===`true`||t===`1`}function v(e){if(!e)return 0;let t=y(e.render_min_height);if(t!=null)return Math.max(0,t);let n=y(e.min_height);return n==null?0:Math.max(0,n)}function y(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function b(e){return Math.min(420,Math.max(2,e))}function x(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function te(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function S(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function C(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function w(e){return C(e)>=0?e:[...e].reverse()}var T=Math.PI/180,E=6371e3,D=40,O=new a,k=new c,ne=new r,A=new r,j=new r;function M(e,t,n,r){let i=(e-n)*T*E;return{east:(t-r)*T*E*Math.cos(n*T),north:i}}function re(e){if(e.length<=D)return e;let t=Math.ceil(e.length/D),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function ie(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),re(t)}function ae(e,r,i){let a=[],s=[],c=[],l=[],u=[],d=[],f=[];for(let t of e){if(!(t.extrudeM>.5)){f.push(0);continue}let e=ie(t.ring);if(e.length<3){f.push(0);continue}let n=w(e.map(e=>M(e.lat,e.lon,r,i)));if(n.length<3){f.push(0);continue}let o=d.length===0?0:a.length/3,p=n.length,m=t.extrudeM,h=(e,n,r)=>{a.push(e,n,r),s.push(t.baseRawM),c.push(t.color.r,t.color.g,t.color.b),l.push(t.roof?.r??0,t.roof?.g??0,t.roof?.b??0),u.push(m,t.seedUnit,t.kind)};for(let e of n)h(e.east,e.north,0);for(let e of n)h(e.east,e.north,m);for(let e=0;e<p;e++){let t=(e+1)%p,n=o+e,r=o+t,i=o+p+e,a=o+p+t;d.push(n,r,i,r,a,i)}for(let e=1;e<p-1;e++)d.push(o+p,o+p+e,o+p+e+1);for(let e=1;e<p-1;e++)d.push(o,o+e+1,o+e);f.push(p*2)}if(a.length===0)return null;let p=new o;return p.setAttribute(`position`,new n(a,3)),p.setAttribute(`aBase`,new n(s,1)),p.setAttribute(`aColor`,new n(c,3)),p.setAttribute(`aRoof`,new n(l,3)),p.setAttribute(`aFacade`,new n(u,3)),p.setIndex(new t(d,1)),p.userData.roofCounts=f,p.computeBoundingSphere(),p.boundingSphere&&(p.boundingSphere.radius+=500),p}function oe(e,t){let n=e.getAttribute(`aRoof`),r=e.userData.roofCounts;if(!n||!r||!(`setXYZ`in n))return;let i=0;for(let e=0;e<r.length;e++){let a=r[e],o=t[e]?.roof;if(o&&a>0)for(let e=0;e<a;e++)n.setXYZ(i+e,o.r,o.g,o.b);i+=a}n.needsUpdate=!0}function N(e,t,n){let r=t*T,i=n*T;u.getCartographicToPosition(r,i,0,j),e.position.copy(j),u.getEastNorthUpFrame(r,i,0,O),O.decompose(ne,k,A),e.quaternion.copy(k)}var se=3.5,P=[2.55,3.15,3.85],F=[.11,.18,.28],I=[{r:.67,g:.48,b:.42},{r:.68,g:.67,b:.64},{r:.48,g:.55,b:.63}];function L(e){return Math.min(.86,Math.max(.32,e))}function R(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function z(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function B(e,t){let n=z((Number.isFinite(t)?t:0)*1.7+4.2),r=R(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function V(e){return z(Number.isFinite(e)?e:0)}function H(e,t,n){let r=I[B(e,t)],i=z((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.05,o=r.g+i*.025,s=r.b-i*.02;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:L(a),g:L(o),b:L(s)}}function U(){return`
const float FLOOR_H = ${se.toFixed(2)};
const float BAY_BRICK = ${P[0].toFixed(2)};
const float BAY_CONCRETE = ${P[1].toFixed(2)};
const float BAY_GLASS = ${P[2].toFixed(2)};
const float LIT_BRICK = ${F[0].toFixed(2)};
const float LIT_CONCRETE = ${F[1].toFixed(2)};
const float LIT_GLASS = ${F[2].toFixed(2)};
`}var W=new r(.42,.78,.28).normalize();function G(e,t,n){Number.isFinite(e+t+n)&&(W.set(e,t,n),W.lengthSq()<1e-8||W.normalize())}function K(){return W}function ce(){return new l({uniforms:{uSunDir:{value:new r().copy(K())},uHeightScale:{value:1},uFade:{value:1}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aRoof;
attribute vec3 aFacade;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying float vExtrude;
uniform float uHeightScale;
void main() {
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  vRoof = aRoof;
  vFacade = aFacade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
uniform vec3 uSunDir;
uniform float uFade;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying float vExtrude;
${U()}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  // Face normal in metres, then into view space. Derivatives of a world
  // position flicker: the globe matrix leaves too little precision.
  vec3 nLocal = cross(dFdx(vLocal), dFdy(vLocal));
  float nLen = length(nLocal);
  vec3 nrm = nLocal / max(nLen, 1e-5);
  vec3 n = normalize(mat3(modelViewMatrix) * nrm);
  vec3 up = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 sun = normalize(mat3(viewMatrix) * uSunDir);
  float elev = dot(sun, up);
  // Real elevation, before the night lift. 1 once the sun is below the horizon.
  float night = 1.0 - smoothstep(-0.06, 0.01, elev);
  if (elev < 0.12) {
    sun = normalize(sun - up * elev + up * 0.34);
  }
  float ndl = dot(n, sun);
  // Soft wrap. A wall facing away from the sun still has a tone, and the
  // lit face stays a little lighter, without a hard two-tone slab.
  float day = clamp(ndl * 0.62 + 0.34, 0.0, 1.0);
  float shade = mix(0.58, 1.08, day);
  vec3 grade = mix(vec3(0.90, 0.94, 1.04), vec3(1.08, 1.02, 0.92), day);
  float roof = smoothstep(0.70, 0.96, nrm.z);
  // Gentle darkening at the foot, so the wall meets the street.
  float ao = mix(0.70, 1.0, smoothstep(0.0, 22.0, vExtrude));
  ao *= mix(0.86, 1.0, smoothstep(0.0, 2.4, vExtrude));
  vec3 color = vColor * shade * grade * ao;
  // Sky light on the walls, plus a little side-to-side difference so two
  // faces of the same block are not the same tone.
  float sky = clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0);
  float hemi = mix(0.84, 1.0, sky);
  float sideLen = max(length(nrm.xy), 1e-4);
  float face = dot(nrm.xy / sideLen, vec2(0.42, 0.91)) * 0.5 + 0.5;
  float ambient = mix(0.90, 1.05, clamp(face, 0.0, 1.0));
  color *= mix(hemi * ambient, 1.0, roof * 0.65);
  // The picture under the footprint is a byte colour, darker than the
  // wall paint. Lift it, then keep the sun: a shaded face stays shaded.
  // At night that daytime picture would glow, so it stays off.
  float hasSample = step(0.04, dot(vRoof, vec3(1.0)));
  vec3 photo = clamp(vRoof * vec3(1.45, 1.40, 1.28) + vec3(0.06), 0.0, 1.0);
  float srcLuma = max(dot(vColor, vec3(0.30, 0.50, 0.20)), 0.2);
  float sunLit = clamp(dot(color, vec3(0.30, 0.50, 0.20)) / srcLuma, 0.55, 1.25);
  float take = hasSample * (1.0 - night);
  color = mix(color, photo * sunLit, 0.78 * take);
  // Night walls drop so the lit windows can carry the city. Faces still separate.
  color *= mix(1.0, 0.40, night);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), night);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float kindT = kind * 0.5;
  float insetX = mix(0.30, 0.07, kindT);
  float insetLo = mix(0.24, 0.10, kindT);
  float insetHi = mix(0.22, 0.08, kindT);

  // Along-wall metres. The tangent is horizontal, so a roof (normal up) drops out.
  vec3 tangent = cross(vec3(0.0, 0.0, 1.0), nrm);
  float tLen = max(length(tangent), 1e-4);
  float along = dot(vLocal.xy, tangent.xy) / tLen + vFacade.y * bay;
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = fwidth(uv);
  vec2 fw = max(min(fwReal, vec2(0.12)), vec2(0.001));
  vec2 f = fract(uv);
  vec2 id = floor(uv);
  float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
  winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
  float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
  winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
  // Hide the grid once a cell is only a couple of pixels, so a far zoom does not shimmer.
  float crisp = 1.0 - smoothstep(0.18, 0.55, max(fwReal.x, fwReal.y));
  float belowTop = smoothstep(0.35, 1.15, vFacade.x - vExtrude);
  float opening = winX * winY * belowTop * (1.0 - roof) * crisp;

  vec3 pane = mix(vec3(0.14, 0.15, 0.16), vec3(0.11, 0.17, 0.26), kindT);
  float refl = smoothstep(0.40, 0.92, f.y);
  pane += vec3(0.08, 0.11, 0.14) * refl * (1.0 - night);
  pane *= mix(0.50, 1.12, day);
  pane *= mix(1.0, 0.45, night);
  color = mix(color, pane, opening);

  // Daytime fragments skip the light hash. The branch is the same across a tile.
  if (night > 0.001) {
    float litChance = mix(LIT_BRICK, LIT_CONCRETE, step(0.5, kind));
    litChance = mix(litChance, LIT_GLASS, step(1.5, kind));
    // A few floors stay dark, and a few buildings are mostly asleep.
    float floorGate = hash12(vec2(vFacade.y * 9.0, id.y));
    litChance *= mix(0.22, 1.0, smoothstep(0.12, 0.40, floorGate));
    litChance *= mix(1.0, 0.28, step(0.86, vFacade.y));
    float lit = step(1.0 - litChance, hash12(id + vFacade.y * 13.1));
    float cool = step(0.78, hash12(id + 4.2));
    vec3 bulb = mix(vec3(1.70, 0.78, 0.24), vec3(1.20, 1.08, 0.82), cool);
    float glowPane = winX * winY * belowTop * (1.0 - roof);
    color += bulb * lit * night * glowPane * mix(0.25, 1.0, crisp);
  }

  // The roof is the picture itself, a little darker than the wall. With
  // no sample it is just a darker wall.
  vec3 plainRoof = color * vec3(0.82, 0.80, 0.76);
  vec3 photoRoof = photo * sunLit * 0.88;
  vec3 roofCol = mix(plainRoof, photoRoof, take);
  color = mix(color, roofCol, roof);
  float eaves = smoothstep(1.4, 0.15, vFacade.x - vExtrude) * (1.0 - roof);
  color *= mix(1.0, 0.80, eaves);

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, 0.62, clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, 0.82, graze);
  gl_FragColor = vec4(max(color, vec3(0.0)), uFade);
}
`})}var le={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function ue(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function de(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?le[t]||ue(t):null}var fe=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile`;function pe(e,t,n){return`${fe}/${e}/${n}/${t}`}function q(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o;return{x:(s-n)*a,y:(l-r)*a}}function me(e){if(e.length===0)return null;let t=e.length,n=e[0],r=e[e.length-1];t>1&&n.lat===r.lat&&n.lon===r.lon&&--t;let i=0,a=0,o=0;for(let n=0;n<t;n++){let t=e[n];Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&(i+=t.lat,a+=t.lon,o++)}return o===0?null:{lat:i/o,lon:a/o}}function he(e,t,n){return n>.28&&n>e+.08&&n>t+.04}function ge(e,t,n){return e<.05&&t<.05&&n<.05}function _e(e,t,n,r,i){if(e.width<2||e.height<2)return null;let a=me(t);if(!a)return null;let o=q(a.lat,a.lon,n,r,i,e.width),s=q(a.lat,a.lon,n,r,i,e.height),c=Math.round(o.x),l=Math.round(s.y);if(c<0||l<0||c>=e.width||l>=e.height)return null;let u=0,d=0,f=0,p=0,m=0,h=0,g=0;for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let r=c+n,i=l+t;if(r<0||i<0||r>=e.width||i>=e.height)continue;let a=(i*e.width+r)*4,o=e.data[a]/255,s=e.data[a+1]/255,_=e.data[a+2]/255;g++,he(o,s,_)?m++:ge(o,s,_)?h++:(u+=o,d+=s,f+=_,p++)}return g===0||p<5||m>g*.5||h>g*.6?null:{r:u/p,g:d/p,b:f/p}}function J(e,t,n,r,i){for(let a of e)a.roof=_e(t,a.ring,n,r,i)}function ve(e){let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});if(!n)return{width:0,height:0,data:new Uint8ClampedArray};n.drawImage(e,0,0);let r=n.getImageData(0,0,e.width,e.height);return{width:r.width,height:r.height,data:r.data}}var ye=`vec3(0.03, 0.04, 0.12)`;function be(){let e=new l({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
varying vec2 vUv;
uniform float uBase;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, uBase * uHeightScale + 2.0);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
varying vec2 vUv;
uniform float uNight;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float edge = 1.0 - smoothstep(0.72, 1.0, length(p));
  float amt = clamp(uNight, 0.0, 1.0) * edge;
  vec3 factor = mix(vec3(1.0), ${ye}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new i(new s(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}var xe={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function Se(e,t){return t===`tunnel`||typeof e!=`string`?null:xe[e]??null}function Ce(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function Y(e,t,n){let r=Ce(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var X=Math.PI/180,Z=6371e3;function we(e,t,n,r){let i=(e-n)*X*Z;return{east:(t-r)*X*Z*Math.cos(n*X),north:i}}function Te(e,r,i){let a=[],s=[],c=[],l=[],u=[],d=[];for(let t of e){if(t.points.length<2)continue;let e=t.points[0].glow,n=Y(t.points.map(e=>{let t=we(e.lat,e.lon,r,i);return{east:t.east,north:t.north,base:e.base}}),e.halfWidth,e.gain);if(!n)continue;let o=a.length/3;for(let e of n.verts)a.push(e.east,e.north,0),s.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of n.indices)d.push(e+o)}if(a.length===0)return null;let f=new o;return f.setAttribute(`position`,new n(a,3)),f.setAttribute(`aBase`,new n(s,1)),f.setAttribute(`aSide`,new n(c,1)),f.setAttribute(`aGain`,new n(l,1)),f.setAttribute(`aAlong`,new n(u,1)),f.setIndex(new t(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function Ee(){return new l({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
attribute float aBase;
attribute float aSide;
attribute float aGain;
attribute float aAlong;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, aBase * uHeightScale + 0.7);
  vSide = aSide;
  vGain = aGain;
  vAlong = aAlong;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uNight;
void main() {
  float d = abs(vSide);
  float core = exp(-d * d * 6.0);
  float spill = exp(-d * d * 0.85);
  // About 28 m between lamps. The street never goes fully dark between them.
  float pool = pow(max(0.5 + 0.5 * cos(vAlong * 0.224), 0.0), 2.2);
  float lamp = mix(0.55, 1.0, pool);
  vec3 sodium = vec3(1.15, 0.55, 0.16);
  vec3 led = vec3(0.7, 0.82, 1.05);
  vec3 col = mix(sodium, led, 0.18);
  col *= (core * 1.35 + spill * 0.7) * lamp * vGain * uNight;
  if (max(col.r, max(col.g, col.b)) < 0.004) discard;
  gl_FragColor = vec4(col, 1.0);
}
`})}var Q=14,De=9,Oe=1800,ke=4e3,Ae=640;function $(){return new Promise(e=>{setTimeout(e,0)})}var je=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;shadeChain=Promise.resolve();material=ce();streetsMaterial=Ee();nightGround;nightGroundMaterial;visible=!1;constructor(t,n,r){this.parent=t,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new e,this.root.name=`osm-buildings`,t.add(this.root),this.root.visible=!1;let i=be();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(K());let[r,i]=p(e.lat,e.lon,Q),a=new Set;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++)a.add(h(Q,r+e,i+t));for(let e of this.tiles.keys())a.has(e)||this.dropTile(e);for(let e of this.pending.keys())a.has(e)||this.pending.delete(e);for(let e of a)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=De)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.tickFades(),this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(){this.streetsMaterial.uniforms.uNight.value=0;for(let e of this.tiles.values())e.streets&&(e.streets.visible=!1);this.nightGround.visible=!1}dropTile(e){let t=this.tiles.get(e);if(t){if(t.mesh){t.mesh.geometry.dispose();let e=t.mesh.material;e!==this.material&&!Array.isArray(e)&&e.dispose(),this.root.remove(t.mesh)}t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e)}}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=`https://tiles.openfreemap.org/planet/latest/${t}/${n}/${r}.pbf`,a=this.loadShade(t,n,r),o=await fetch(i,{cache:`force-cache`});if(!o.ok)return;let s=await o.arrayBuffer();if(s.byteLength===0||!this.visible||(await $(),!this.visible))return;let c=await this.parseTile(s,n,r,t);if(!this.visible)return;let l=await Promise.race([a,$().then(()=>null)]);l&&J(c.parts,l,n,r,t),this.pending.set(e,c),this.materialize(e),l||this.applyShadeLater(e,n,r,t,a)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,a]=e.split(`/`).map(Number),o=g(r,a,n),s=this.terrainHeightScale(),c=x(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=x(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=S(e.top,e.minH);r>.5&&l.push({ring:e.ring,extrudeM:r,baseRawM:te(t,e.minH),color:H(e.top,e.seed,de(e.colour)),kind:B(e.top,e.seed),seedUnit:V(e.seed),roof:e.roof??null})}let u=ae(l,o.lat,o.lon),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null,p=null;if(u){let e=this.materialForMesh();p=e.uniforms.uFade,f=new i(u,e),f.frustumCulled=!0,f.layers.enable(1),N(f,o.lat,o.lon),this.root.add(f)}this.tiles.set(e,{mesh:f,streets:d,key:e,fade:p,born:null,parts:l}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}materialForMesh(){let e=this.material.clone();return e.uniforms.uSunDir=this.material.uniforms.uSunDir,e.uniforms.uHeightScale=this.material.uniforms.uHeightScale,e.uniforms.uFade={value:0},e.transparent=!0,e.depthWrite=!1,e}applyShadeLater(e,t,n,r,i){i.then(i=>{if(!i)return;let a=this.pending.get(e);if(a){J(a.parts,i,t,n,r);return}let o=this.tiles.get(e);o?.mesh&&o.parts.length!==0&&(J(o.parts,i,t,n,r),oe(o.mesh.geometry,o.parts))})}loadShade(e,t,n){let r=this.shadeChain.then(async()=>{await $();try{let r=await fetch(pe(e,t,n),{cache:`force-cache`});if(!r.ok)return null;let i=await r.blob(),a=await createImageBitmap(i);try{return ve(a)}finally{a.close()}}catch{return null}});return this.shadeChain=r.then(()=>void 0,()=>void 0),r}tickFades(){if(!this.visible)return;let e=performance.now();for(let t of this.tiles.values()){if(!t.fade||t.fade.value>=1||!t.mesh)continue;t.born??=e;let n=Math.min(1,(e-t.born)/Ae),r=n*n*(3-2*n);if(t.fade.value=r,r<1)continue;let i=t.mesh.material;!Array.isArray(i)&&i.transparent&&(i.transparent=!1,i.depthWrite=!0,i.needsUpdate=!0)}}buildStreets(e,t,n,r){if(e.length===0)return null;let a=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=x(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&a.push({points:e})}let o=Te(a,t.lat,t.lon);if(!o)return null;let s=new i(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,N(s,t.lat,t.lon),this.root.add(s),s}async parseTile(e,t,n,r){let[{VectorTile:i},{default:a}]=await Promise.all([d(()=>import(`./vector-tile-Dz4c_bud.js`),[]),d(()=>import(`./pbf-CuBy8heg.js`),[])]),o=new i(new a(new Uint8Array(e))),s=[],c=this.parseRoads(o,t,n,r),l=o.layers.building,u=[];if(l){let e=l.extent||4096;for(let e=0;e<l.length;e++){let t=l.feature(e);if(t.type!==3)continue;let n=t.properties;if(ee(n))continue;let r=_(n);u.push({feature:t,props:n,sortHeight:r})}u.sort((e,t)=>t.sortHeight-e.sortHeight);let i=0;for(let a of u){if(i>=Oe)break;let o=a.feature.loadGeometry()[0];if(!o||o.length<3)continue;let c=o.map(i=>m(i.x,i.y,t,n,r,e)),l=0;for(let e of c)l+=e.lat*1e3+e.lon;s.push({ring:c,top:a.sortHeight,minH:v(a.props),seed:l,colour:a.props.colour}),i++}}return{parts:s,roads:c}}parseRoads(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=Se(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>m(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>ke||(s.push(e),c+=e.points.length);return s}};export{h as a,p as i,G as n,m as r,je as t};