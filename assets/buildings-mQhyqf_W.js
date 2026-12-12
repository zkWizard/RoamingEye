import{Bt as e,E as t,Rt as n,S as r,Vt as i,X as a,Y as o,c as s,d as c,ht as l,wt as u}from"./three-DX2GE8Oc.js";import{a as d}from"./terrain-DZAhFgLv.js";import{t as f}from"./preload-helper-DdBB-4Xk.js";var p=4096;function m(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function h(e,t,n,r,i,a=p){let o=a>0?a:p,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function g(e,t,n){return`${e}/${t}/${n}`}function _(e,t,n,r=p){return h(r/2,r/2,e,t,n,r)}function v(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function y(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function b(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function x(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function ee(e){return x(e)>=0?e:[...e].reverse()}function S(e,t){return x(e)*x(t)>0}var C={rise:0,cap:1},te=new Set([`gabled`,`hipped`,`half_hipped`,`half-hipped`,`pyramidal`,`gambrel`,`mansard`,`skillion`,`saltbox`,`round`,`dome`,`onion`]);function ne(e){return x(e)<=0?e:[...e].reverse()}function re(e){let t=e.length;if(t<3)return!1;for(let n=0;n<t;n++){let r=e[(n+t-1)%t],i=e[n],a=e[(n+1)%t];if((i.east-r.east)*(a.north-i.north)-(i.north-r.north)*(a.east-i.east)<-1e-4)return!1}return!0}function ie(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e)a.east<t&&(t=a.east),a.east>n&&(n=a.east),a.north<r&&(r=a.north),a.north>i&&(i=a.north);let a=Math.max(0,n-t),o=Math.max(0,i-r);return{short:Math.min(a,o),long:Math.max(a,o)}}function ae(e){let t=0,n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=a.east*o.north-o.east*a.north;t+=s,n+=(a.east+o.east)*s,r+=(a.north+o.north)*s}if(Math.abs(t)<1e-8){let t=0,n=0;for(let r of e)t+=r.east,n+=r.north;return{east:t/e.length,north:n/e.length}}return{east:n/(3*t),north:r/(3*t)}}function oe(e){if(e.holes>0)return C;let t=e.plan;if(t.length<3||t.length>12||!re(t))return C;let{short:n,long:r}=ie(t);if(n<3.5||n>42||r>72)return C;let i=(e.roofShape??``).trim().toLowerCase();if(i===`flat`||i===`none`)return C;let a=te.has(i),o=e.heightM<=24&&n<=28&&r<=52;if(!a&&!o)return C;let s,c=e.roofHeight;return s=typeof c==`number`&&c>=.8&&c<=12?c:Math.min(4.8,Math.max(2,n*.18)),s=Math.min(s,Math.max(0,e.heightM)*.42),s>=1.2?{rise:s,cap:i===`pyramidal`||i===`dome`||i===`onion`?.12:.36}:C}function w(e,t,n){return(t.east-e.east)*(n.north-e.north)-(t.north-e.north)*(n.east-e.east)}function se(e,t,n,r){let i=w(t,n,e),a=w(n,r,e),o=w(r,t,e);return i>1e-8&&a>1e-8&&o>1e-8}function ce(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.north>e.north==o.north>e.north)continue;let s=(o.east-a.east)*(e.north-a.north)/(o.north-a.north)+a.east;e.east<s&&(n=!n)}return n}function le(e,t,n,r){let i=w(n,r,e),a=w(n,r,t),o=w(e,t,n),s=w(e,t,r);return(i>1e-8&&a<-1e-8||i<-1e-8&&a>1e-8)&&(o>1e-8&&s<-1e-8||o<-1e-8&&s>1e-8)}function T(e,t){return Math.abs(e.east-t.east)<1e-6&&Math.abs(e.north-t.north)<1e-6}function ue(e,t,n){for(let r=0;r<n.length;r++){let i=n[r],a=n[(r+1)%n.length];if(!(T(i,e)||T(a,e)||T(i,t)||T(a,t))&&le(e,t,i,a))return!1}return!0}function de(e,t){let n=0;for(let e=1;e<t.length;e++)t[e].east>t[n].east&&(n=e);let r=t[n],i=-1,a=1/0;for(let n=0;n<e.length;n++){let o=e[n],s=o.east-r.east,c=o.north-r.north,l=s*s+c*c;if(l>=a||!ue(o,r,e)||!ue(o,r,t))continue;let u={east:(o.east+r.east)/2,north:(o.north+r.north)/2};ce(u,e)&&(ce(u,t)||(a=l,i=n))}if(i<0)return null;let o=[];for(let t=0;t<=i;t++)o.push(e[t]);for(let e=0;e<=t.length;e++)o.push(t[(n+e)%t.length]);for(let t=i;t<e.length;t++)o.push(e[t]);return o}function fe(e){let t=e.map((e,t)=>t),n=[],r=e.length*e.length;for(;t.length>3&&r>0;){--r;let i=!1;for(let r=0;r<t.length;r++){let a=t[(r+t.length-1)%t.length],o=t[r],s=t[(r+1)%t.length],c=e[a],l=e[o],u=e[s],d=w(c,l,u);if(d<=1e-6){if(d>-1e-6){t.splice(r,1),i=!0;break}continue}let f=!1;for(let n of t)if(n!==a&&n!==o&&n!==s&&se(e[n],c,l,u)){f=!0;break}if(!f){c.at!==l.at&&l.at!==u.at&&c.at!==u.at&&n.push(c.at,l.at,u.at),t.splice(r,1),i=!0;break}}if(!i)return[]}if(t.length===3){let r=e[t[0]],i=e[t[1]],a=e[t[2]];w(r,i,a)>1e-6&&r.at!==i.at&&i.at!==a.at&&r.at!==a.at&&n.push(r.at,i.at,a.at)}return n}function pe(e,t){if(e.length<3)return[];let n=e.map((e,t)=>({...e,at:t})),r=e.length;for(let i of t){if(i.length<3)continue;let t=(S(e,i)?[...i].reverse():i).map(e=>({...e,at:r++})),a=de(n,t);if(!a)return[];n=a}return fe(n)}var E=Math.PI/180,me=6371e3,he=40,ge=new o,D=new l,_e=new i,ve=new i,ye=new i;function be(e,t,n,r){let i=(e-n)*E*me;return{east:(t-r)*E*me*Math.cos(n*E),north:i}}function xe(e){if(e.length<=he)return e;let t=Math.ceil(e.length/he),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function Se(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),xe(t)}function Ce(e){let t=0,n=1,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=o.east-a.east,c=o.north-a.north,l=s*s+c*c;if(l<=t)continue;t=l;let u=Math.sqrt(l)||1;n=s/u,r=c/u}return(r<0||r===0&&n<0)&&(n=-n,r=-r),{x:n,y:r}}function we(e,t,n,r,i,a,o,s,c,l,u){if(!(e.extrudeM>.5)){u.push(0);return}let d=Se(e.ring);if(d.length<3){u.push(0);return}let f=ee(d.map(e=>be(e.lat,e.lon,t,n))),p=(e.holes??[]).map(e=>Se(e)).filter(e=>e.length>=3).map(e=>ne(e.map(e=>be(e.lat,e.lon,t,n)))).filter(e=>e.length>=3);if(f.length<3){u.push(0);return}let m=Ce(f),h=oe({plan:f,holes:p.length,heightM:e.extrudeM,roofShape:e.roofShape,roofHeight:e.roofHeight}),g=e.extrudeM-h.rise,_=h.rise>0?[f]:[f,...p],v=_.reduce((e,t)=>e+t.length,0),y=r.length/3,b=(t,n,l)=>{r.push(t,n,l),i.push(e.baseRawM),a.push(e.color.r,e.color.g,e.color.b),o.push(e.roof?.r??0,e.roof?.g??0,e.roof?.b??0),s.push(g,e.seedUnit,e.kind),c.push(m.x,m.y)};for(let e of _)for(let t of e)b(t.east,t.north,0);for(let e of _)for(let t of e)b(t.east,t.north,g);let x=-1;if(h.rise>0){x=r.length/3;let t=ae(f);for(let n of f)b(t.east+(n.east-t.east)*h.cap,t.north+(n.north-t.north)*h.cap,e.extrudeM)}let S=0;for(let e of _){let t=e.length;for(let e=0;e<t;e++){let n=(e+1)%t,r=y+S+e,i=y+S+n,a=y+v+S+e,o=y+v+S+n;l.push(r,i,a,i,o,a)}S+=t}if(x>=0){let e=f.length;for(let t=0;t<e;t++){let n=(t+1)%e,r=y+v+t,i=y+v+n,a=x+t,o=x+n;l.push(r,i,a,i,o,a)}for(let t=1;t<e-1;t++)l.push(x,x+t,x+t+1);for(let t=1;t<e-1;t++)l.push(y,y+t+1,y+t)}else{let e=pe(f,p);for(let t=0;t<e.length;t+=3){let n=e[t],r=e[t+1],i=e[t+2];l.push(y+v+n,y+v+r,y+v+i),l.push(y+i,y+r,y+n)}}u.push(r.length/3-y)}function Te(e,t,i){let a=[],o=[],c=[],l=[],u=[],d=[],f=[],p=[];for(let n of e)we(n,t,i,a,o,c,l,u,d,f,p);if(a.length===0)return null;let m=new s;return m.setAttribute(`position`,new r(a,3)),m.setAttribute(`aBase`,new r(o,1)),m.setAttribute(`aColor`,new r(c,3)),m.setAttribute(`aRoof`,new r(l,3)),m.setAttribute(`aFacade`,new r(u,3)),m.setAttribute(`aAxis`,new r(d,2)),m.setIndex(new n(f,1)),m.userData.roofCounts=p,m.computeBoundingSphere(),m.boundingSphere&&(m.boundingSphere.radius+=500),m}function Ee(e,t){let n=e.getAttribute(`aRoof`),r=e.userData.roofCounts;if(!n||!r||!(`setXYZ`in n))return;let i=0;for(let e=0;e<r.length;e++){let a=r[e],o=t[e]?.roof;if(o&&a>0)for(let e=0;e<a;e++)n.setXYZ(i+e,o.r,o.g,o.b);i+=a}n.needsUpdate=!0}function De(e,t,n){let r=t*E,i=n*E;d.getCartographicToPosition(r,i,0,ye),e.position.copy(ye),d.getEastNorthUpFrame(r,i,0,ge),ge.decompose(_e,D,ve),e.quaternion.copy(D)}var Oe=3.5,O=[2.55,3.15,3.85],k=[.11,.18,.28],ke=[{r:.67,g:.48,b:.42},{r:.68,g:.67,b:.64},{r:.48,g:.55,b:.63}];function A(e){return Math.min(.86,Math.max(.32,e))}function Ae(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function j(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function je(e,t){let n=j((Number.isFinite(t)?t:0)*1.7+4.2),r=Ae(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function Me(e){return j(Number.isFinite(e)?e:0)}function Ne(e,t,n){let r=ke[je(e,t)],i=j((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.05,o=r.g+i*.025,s=r.b-i*.02;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:A(a),g:A(o),b:A(s)}}function Pe(){return`
const float FLOOR_H = ${Oe.toFixed(2)};
const float BAY_BRICK = ${O[0].toFixed(2)};
const float BAY_CONCRETE = ${O[1].toFixed(2)};
const float BAY_GLASS = ${O[2].toFixed(2)};
const float LIT_BRICK = ${k[0].toFixed(2)};
const float LIT_CONCRETE = ${k[1].toFixed(2)};
const float LIT_GLASS = ${k[2].toFixed(2)};
`}var M=new i(.42,.78,.28).normalize();function Fe(e,t,n){Number.isFinite(e+t+n)&&(M.set(e,t,n),M.lengthSq()<1e-8||M.normalize())}function Ie(){return M}var N={r:1.02,g:1.05,b:1.14},P={r:.94,g:1.02,b:1.2},Le=.4,Re=.82,ze=1.18,Be=.1,Ve=.74,He=1.26,Ue=.42,F={r:1.12,g:1.08,b:1.02,add:.04},We=.48,Ge=1.14,Ke=.42,qe=1.2,I={r:.3,g:.5,b:.2};function Je(){return`${N.r.toFixed(2)}, ${N.g.toFixed(2)}, ${N.b.toFixed(2)}`}function Ye(){return`${P.r.toFixed(2)}, ${P.g.toFixed(2)}, ${P.b.toFixed(2)}`}function Xe(){return[`const float PHOTO_TAKE = ${Ue.toFixed(2)};`,`const vec3 PHOTO_LIFT = vec3(${F.r.toFixed(2)}, ${F.g.toFixed(2)}, ${F.b.toFixed(2)});`,`const float PHOTO_ADD = ${F.add.toFixed(2)};`,`const float FACE_LO = ${We.toFixed(2)};`,`const float FACE_HI = ${Ge.toFixed(2)};`,`const float SUN_KEEP_LO = ${Ke.toFixed(2)};`,`const float SUN_KEEP_HI = ${qe.toFixed(2)};`,`const float BLOCK_WOBBLE = ${Be.toFixed(2)};`,`const float BLOCK_MIN = ${Ve.toFixed(2)};`,`const float BLOCK_MAX = ${He.toFixed(2)};`,`const vec3 SHADE_LUMA = vec3(${I.r.toFixed(2)}, ${I.g.toFixed(2)}, ${I.b.toFixed(2)});`].join(`
`)}function Ze(){return new u({uniforms:{uSunDir:{value:new i().copy(Ie())},uHeightScale:{value:1},uFade:{value:1},uAim:{value:new e},uEdge0:{value:1e6},uEdge1:{value:1e6}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aRoof;
attribute vec3 aFacade;
attribute vec2 aAxis;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
uniform float uHeightScale;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
void main() {
  // Outer rows settle a little. A full tower on the rim reads as a wall.
  float dist = distance(position.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = clamp(uFade * edge, 0.0, 1.0);
  float settle = mix(0.82, 1.0, alpha);
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z * settle + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  vRoof = aRoof;
  vFacade = aFacade;
  vAxis = aAxis;
  // Sun in the tile's east-north-up frame. A pure rotation, so the
  // transpose is the inverse. Face derivatives fall apart when a block
  // is only a pixel or two, and this direction does not.
  vSunLocal = normalize(transpose(mat3(modelMatrix)) * uSunDir);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
${Pe()}
${Xe()}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  float dist = distance(vLocal.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = uFade * edge;
  // One decision for the whole footprint. A screen-pixel hatch drew a
  // hard circle and left pale scraps where a tower used to be.
  if (alpha < 0.995 && (alpha <= 0.02 || vFacade.y > alpha)) discard;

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
  // At a city zoom one pixel covers several metres, so a face normal is
  // noise. The block then takes one sun from its long wall.
  float metresPerPx = length(fwidth(vLocal.xy));
  float overview = smoothstep(2.2, 5.5, metresPerPx);
  vec2 axis = vAxis;
  float axisLen = length(axis);
  axis = axisLen > 0.2 ? axis / axisLen : vec2(1.0, 0.0);
  vec2 sunH = vSunLocal.xy;
  float sunLen = length(sunH);
  sunH = sunLen > 0.05 ? sunH / sunLen : vec2(0.0, 1.0);
  float streetAlong = abs(dot(axis, sunH));
  float blockSun = mix(${Re.toFixed(2)}, ${ze.toFixed(2)}, streetAlong);
  float wobble = (vFacade.y - 0.5) * BLOCK_WOBBLE;
  float factor = clamp(blockSun + wobble, BLOCK_MIN, BLOCK_MAX);
  float faceShade = mix(FACE_LO, FACE_HI, day);
  float shade = mix(faceShade, factor, overview);
  vec3 grade = mix(vec3(0.90, 0.94, 1.04), vec3(1.08, 1.02, 0.92), day);
  grade = mix(grade, vec3(1.0), overview);
  // Hip slopes count as roofs up close. From the city frame the normal
  // flickers, so the cap is the top of the wall instead.
  float roofFace = smoothstep(0.45, 0.82, nrm.z);
  float roofGeom = smoothstep(0.62, 0.90, vExtrude / max(vFacade.x, 1.0));
  float roof = mix(roofFace, roofGeom, overview);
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
  color *= mix(hemi * ambient, 1.0, max(roof * 0.65, overview));
  // The picture under the footprint is a byte colour, darker than the
  // wall paint. Lift it, then keep the sun: a shaded face stays shaded.
  // The ground photo stays daytime, so the sample stays on after dark.
  // Crushing it is what painted Paris as a near-black carpet at night.
  float hasSample = step(0.04, dot(vRoof, vec3(1.0)));
  vec3 photo = clamp(vRoof * PHOTO_LIFT + vec3(PHOTO_ADD), 0.0, 1.0);
  float srcLuma = max(dot(vColor, SHADE_LUMA), 0.2);
  float sunLit = clamp(dot(color, SHADE_LUMA) / srcLuma, SUN_KEEP_LO, SUN_KEEP_HI);
  float take = hasSample;
  color = mix(color, photo * sunLit, PHOTO_TAKE * take);
  float nightOnly = night * (1.0 - take);
  color *= mix(1.0, ${Le.toFixed(2)}, nightOnly);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), nightOnly);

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
  // Windows only once a floor is several pixels. A half-drawn grid is the
  // speckle, and the city frame stays a solid wall.
  float crisp = 1.0 - smoothstep(0.08, 0.16, max(fwReal.x, fwReal.y));
  crisp *= 1.0 - overview;
  if (crisp > 0.02) {
    vec2 fw = max(min(fwReal, vec2(0.12)), vec2(0.001));
    vec2 f = fract(uv);
    vec2 id = floor(uv);
    float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
    winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
    float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
    winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
    float belowTop = smoothstep(0.35, 1.15, vFacade.x - vExtrude);
    float opening = winX * winY * belowTop * (1.0 - roof) * crisp;

    vec3 pane = mix(vec3(0.14, 0.15, 0.16), vec3(0.11, 0.17, 0.26), kindT);
    float refl = smoothstep(0.40, 0.92, f.y);
    pane += vec3(0.08, 0.11, 0.14) * refl * (1.0 - nightOnly);
    pane *= mix(0.50, 1.12, day);
    pane *= mix(1.0, 0.45, nightOnly);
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
      color += bulb * lit * nightOnly * glowPane * mix(0.25, 1.0, crisp);
    }
  }

  // The cap is the wall colour, a touch lighter and bluer. A flat roof
  // keeps one sun (Tokyo's towers). A hip varies by which way it faces,
  // so neighbouring blocks do not merge into one carpet. The midpoint
  // stays near the picture; only the spread changes.
  float slope = 1.0 - smoothstep(0.68, 0.94, nrm.z);
  float facing = clamp((ndl - 0.2) * 1.8, 0.0, 1.0);
  float roofSpan = mix(0.58, 1.42, facing);
  float roofSun = mix(1.0, roofSpan, slope * (1.0 - overview));
  vec3 roofCol = color * vec3(${Je()}) * roofSun;
  color = mix(color, roofCol, roof);
  float eaves = smoothstep(1.4, 0.15, vFacade.x - vExtrude) * (1.0 - roof);
  color *= mix(1.0, 0.80, eaves);

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, mix(0.78, 1.0, overview), clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, mix(0.82, 1.0, overview), graze);
  // Up close, a short row still shares one extra sun so neighbours separate.
  // The city frame already used that sun as its shade, so it is not applied twice.
  // The cap of a low block is a touch cooler, a zinc roof rather than a darker brown.
  float low = 1.0 - smoothstep(26.0, 48.0, vFacade.x);
  color *= mix(1.0, factor, low * (1.0 - overview));
  float cap = smoothstep(0.72, 0.96, vExtrude / max(vFacade.x, 0.5));
  color *= mix(vec3(1.0), vec3(${Ye()}), cap * low);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`})}var Qe=6371e3;function $e(e,t){let n=Number.isFinite(e)?e:0,r=Number.isFinite(t)?Math.max(0,Math.min(22,Math.round(t))):14,i=Math.cos(n*Math.PI/180);return 2*Math.PI*Qe*Math.min(1,Math.max(.2,Math.abs(i)))/2**r}function et(e,t=14,n=1){return((Number.isFinite(n)?Math.max(0,n):1)+.5)*$e(e,t)}var tt=.5,nt=.97;function rt(e,t=14,n=1){let r=et(e,t,n);return{start:r*tt,end:r*nt,half:r}}var it={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function at(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function ot(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?it[t]||at(t):null}var st=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile`;function ct(e,t,n){return`${st}/${e}/${n}/${t}`}function lt(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o;return{x:(s-n)*a,y:(l-r)*a}}function ut(e){if(e.length===0)return null;let t=e.length,n=e[0],r=e[e.length-1];t>1&&n.lat===r.lat&&n.lon===r.lon&&--t;let i=0,a=0,o=0;for(let n=0;n<t;n++){let t=e[n];Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&(i+=t.lat,a+=t.lon,o++)}return o===0?null:{lat:i/o,lon:a/o}}function dt(e,t,n){return n>.28&&n>e+.08&&n>t+.04}function ft(e,t,n){return e<.05&&t<.05&&n<.05}function pt(e,t,n,r,i){if(e.width<2||e.height<2)return null;let a=ut(t);if(!a)return null;let o=lt(a.lat,a.lon,n,r,i,e.width),s=lt(a.lat,a.lon,n,r,i,e.height),c=Math.round(o.x),l=Math.round(s.y);if(c<0||l<0||c>=e.width||l>=e.height)return null;let u=0,d=0,f=0,p=0,m=0,h=0,g=0;for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let r=c+n,i=l+t;if(r<0||i<0||r>=e.width||i>=e.height)continue;let a=(i*e.width+r)*4,o=e.data[a]/255,s=e.data[a+1]/255,_=e.data[a+2]/255;g++,dt(o,s,_)?m++:ft(o,s,_)?h++:(u+=o,d+=s,f+=_,p++)}return g===0||p<5||m>g*.5||h>g*.6?null:{r:u/p,g:d/p,b:f/p}}function L(e,t,n,r,i){for(let a of e)a.roof=pt(t,a.ring,n,r,i)}function mt(e){let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});if(!n)return{width:0,height:0,data:new Uint8ClampedArray};n.drawImage(e,0,0);let r=n.getImageData(0,0,e.width,e.height);return{width:r.width,height:r.height,data:r.data}}var ht=`vec3(0.03, 0.04, 0.12)`;function gt(){let e=new u({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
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
  vec3 factor = mix(vec3(1.0), ${ht}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new a(new c(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}var _t={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function vt(e,t){return t===`tunnel`||typeof e!=`string`?null:_t[e]??null}function yt(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function bt(e,t,n){let r=yt(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var R=Math.PI/180,z=6371e3;function xt(e,t,n,r){let i=(e-n)*R*z;return{east:(t-r)*R*z*Math.cos(n*R),north:i}}function St(e,t,i){let a=[],o=[],c=[],l=[],u=[],d=[];for(let n of e){if(n.points.length<2)continue;let e=n.points[0].glow,r=bt(n.points.map(e=>{let n=xt(e.lat,e.lon,t,i);return{east:n.east,north:n.north,base:e.base}}),e.halfWidth,e.gain);if(!r)continue;let s=a.length/3;for(let e of r.verts)a.push(e.east,e.north,0),o.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of r.indices)d.push(e+s)}if(a.length===0)return null;let f=new s;return f.setAttribute(`position`,new r(a,3)),f.setAttribute(`aBase`,new r(o,1)),f.setAttribute(`aSide`,new r(c,1)),f.setAttribute(`aGain`,new r(l,1)),f.setAttribute(`aAlong`,new r(u,1)),f.setIndex(new n(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function Ct(){return new u({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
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
`})}var wt=127,Tt=16384,Et=8e6;function Dt(e,t,n){let r=0;for(let t=0;t<e;t++)r+=(1<<t)*(1<<t);let i=0,a=1<<e,o=a>>1;for(;o>0;){let e=+((t&o)>0),r=+((n&o)>0);i+=o*o*(3*e^r),[t,n]=Ot(a,t,n,e,r),o>>=1}return r+i}function Ot(e,t,n,r,i){return i===0?(r===1&&(t=e-1-t,n=e-1-n),[n,t]):[t,n]}function B(e,t){let n=0,r=0,i=t;for(;i<e.length&&r<=56;){let t=e[i];if(i+=1,n+=(t&127)*2**r,!(t&128))return{value:n,index:i};r+=7}throw Error(`Bad PMTiles number`)}function V(e){let t=0,n=B(e,t);t=n.index;let r=n.value,i=[],a=0;for(let n=0;n<r;n++){let n=B(e,t);t=n.index,a+=n.value,i.push(a)}let o=[];for(let n=0;n<r;n++){let n=B(e,t);t=n.index,o.push(n.value)}let s=[];for(let n=0;n<r;n++){let n=B(e,t);t=n.index,s.push(n.value)}let c=[];for(let n=0;n<r;n++){let r=B(e,t);t=r.index;let a=r.value===0&&n>0?c[n-1].offset+c[n-1].length:r.value-1;c.push({tileId:i[n],runLength:o[n],length:s[n],offset:a})}return c}function H(e,t){let n=0,r=e.length-1,i=null;for(;n<=r;){let a=n+r>>1,o=e[a];o.tileId<=t?(i=o,n=a+1):r=a-1}return i&&(i.runLength===0||t<i.tileId+i.runLength)?i:null}function kt(e){if(e.length<wt)throw Error(`Short PMTiles header`);if(String.fromCharCode(e[0],e[1],e[2],e[3],e[4],e[5],e[6])!==`PMTiles`||e[7]!==3)throw Error(`Not a PMTiles v3 archive`);let t=new DataView(e.buffer,e.byteOffset,e.byteLength);return{rootOffset:Number(t.getBigUint64(8,!0)),rootLength:Number(t.getBigUint64(16,!0)),leafOffset:Number(t.getBigUint64(40,!0)),tileOffset:Number(t.getBigUint64(56,!0)),internalCompression:e[97],tileCompression:e[98],minZoom:e[100],maxZoom:e[101]}}async function U(e,t){if(t===0||t===1)return e;if(t!==2)throw Error(`Unsupported PMTiles compression`);let n=new Uint8Array(e),r=new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`));return new Uint8Array(await new Response(r).arrayBuffer())}async function W(e,t,n){if(!(n>0)||n>Et)throw Error(`PMTiles range`);let r=t+n-1,i=await fetch(e,{headers:{Range:`bytes=${t}-${r}`},cache:`force-cache`});if(i.status!==206)throw await i.body?.cancel(),Error(`PMTiles range was not partial`);let a=new Uint8Array(await i.arrayBuffer());if(a.byteLength!==n)throw Error(`PMTiles range length`);return a}var At=class{url;header=null;root=null;opening=null;leaves=new Map;constructor(e){this.url=e}async ready(){this.root&&this.header||(this.opening||=this.loadHeader().finally(()=>{this.opening=null}),await this.opening)}async loadHeader(){let e=await W(this.url,0,Tt),t=kt(e),n=t.rootOffset+t.rootLength;if(n>e.length)throw Error(`PMTiles root does not fit`);let r=await U(e.subarray(t.rootOffset,n),t.internalCompression);this.header=t,this.root=V(r)}async getTile(e,t,n){await this.ready();let r=this.header,i=this.root;if(!r||!i||e<r.minZoom||e>r.maxZoom)return null;let a=Dt(e,t,n),o=H(i,a);return!o||o.runLength===0&&(o=H(await this.leaf(o.offset,o.length),a),!o||o.runLength===0)?null:U(await W(this.url,r.tileOffset+o.offset,o.length),r.tileCompression)}leaf(e,t){let n=this.leaves.get(e);if(n)return n;let r=(async()=>{let n=this.header;if(!n)throw Error(`PMTiles header`);return V(await U(await W(this.url,n.leafOffset+e,t),n.internalCompression))})();return this.leaves.set(e,r),r}},jt=`https://stac.overturemaps.org/catalog.json`,Mt=`https://tiles.overturemaps.org`,Nt=`2026-11-18.0`,Pt=/^\d{4}-\d{2}-\d{2}\.\d+$/;function Ft(e){return Pt.test(e)?`${Mt}/${e}/buildings.pmtiles`:null}async function It(){let e=await fetch(jt,{cache:`force-cache`});if(!e.ok)return null;let t=await e.json();return typeof t.latest==`string`?t.latest:null}async function Lt(){let e=[];try{let t=await It();t&&e.push(t)}catch{}e.includes(Nt)||e.push(Nt);for(let t of e){let e=Ft(t);if(e)try{let t=new At(e);return await t.ready(),t}catch{}}return null}function Rt(e){if(!e)return 12;let t=G(e.render_height);if(t!=null)return K(t);let n=G(e.height);if(n!=null)return K(n);let r=G(e.num_floors)??G(e[`building:levels`]);return r==null?12:K(r*3.2)}function zt(e){return e?G(e.render_height)!=null||G(e.height)!=null||G(e.num_floors)!=null||G(e[`building:levels`])!=null:!1}function Bt(e){if(!e)return!1;let t=e.hide_3d;return t===!0||t===1||t===`true`||t===`1`}function Vt(e){if(!e)return 0;let t=G(e.render_min_height);if(t!=null)return Math.max(0,t);let n=G(e.min_height);return n==null?0:Math.max(0,n)}function G(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function K(e){return Math.min(420,Math.max(2,e))}var Ht=new Set([`roof`,`hut`,`garage`,`shed`,`carport`,`canopy`]);function Ut(e){if(typeof e!=`string`)return!0;let t=e.trim().toLowerCase();return!t||!Ht.has(t)}function Wt(e){let t=Math.sin((Number.isFinite(e)?e:0)*127.1+311.7)*43758.5453;return t-Math.floor(t)}function Gt(e,t){if(!Number.isFinite(e)||e<80||e>8e3)return null;let n=Wt(t),r;r=e<180?n<.55?3:4:e<700?n<.45?5:6:e<2e3?5+Math.floor(n*3):4+Math.floor(n*2);let i=(n-.5)*1.4,a=r*3.2+i;return Math.round(K(a)*10)/10}function Kt(e){if(!(e>0)||!Number.isFinite(e))return 0;let t=Math.min(420,e);if(t>=100)return Math.round(t*10)/10;let n=2.1-t/100*1.1;return Math.round(Math.min(420,t*n)*10)/10}function qt(e,t,n,r){return Kt(t&&Number.isFinite(e)&&e>0?e:Gt(n,r)??0)}var q=111320;function J(e){if(e.length<3)return 0;let t=e[0].lat*Math.PI/180,n=q*Math.cos(t),r=0;for(let t=0;t<e.length;t++){let i=e[t],a=e[(t+1)%e.length];r+=i.lon*n*(a.lat*q)-a.lon*n*(i.lat*q)}return r/2}function Jt(e){return e===!0||e===1||e===`true`||e===`1`}function Yt(e){let t=e??{},n=typeof t.id==`string`?t.id:null,r=typeof t.building_id==`string`?t.building_id:null,i=typeof t.roof_shape==`string`?t.roof_shape:null,a=typeof t.roof_height==`number`&&Number.isFinite(t.roof_height)?t.roof_height:null;return{skip:Jt(t.is_underground),hasParts:Jt(t.has_parts),id:n,parentId:r,height:Rt(t),known:zt(t),minH:Vt(t),roofShape:i,roofHeight:a,colour:t.facade_color??t.colour??t.color}}function Xt(e,t,n){return e&&t!=null&&n.has(t)}function Zt(e){let t=e.filter(e=>e.length>=3&&Math.abs(J(e))>=1),n=[],r=[];for(let e of t){let i=Math.abs(J(e)),a=e[0],o=!1;for(let n of t)if(n!==e&&!(Math.abs(J(n))<=i)&&Y(a,n)){o=!0;break}o?r.push(e.slice()):n.push(e.slice())}if(n.length===0)return[];let i=n.map(e=>({outer:e,holes:[]}));for(let e of r){let t=e[0],n=-1,r=1/0;for(let e=0;e<i.length;e++){let a=Math.abs(J(i[e].outer));a>=r||Y(t,i[e].outer)&&(n=e,r=a)}n>=0&&i[n].holes.push(e)}return i}function Y(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.lat>e.lat==o.lat>e.lat)continue;let s=(o.lon-a.lon)*(e.lat-a.lat)/(o.lat-a.lat)+a.lon;e.lon<s&&(n=!n)}return n}function Qt(e){let t=Math.abs(J(e.outer));for(let n of e.holes)t-=Math.abs(J(n));return t}function $t(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o-n,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o-r,u=Math.min(a-1,Math.max(0,Math.floor(s*a)));return Math.min(a-1,Math.max(0,Math.floor(l*a)))*a+u}function en(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e.outer)a.lat<t&&(t=a.lat),a.lat>n&&(n=a.lat),a.lon<r&&(r=a.lon),a.lon>i&&(i=a.lon);return{minLat:t,maxLat:n,minLon:r,maxLon:i}}function tn(e,t){return e.minLat<=t.maxLat&&e.maxLat>=t.minLat&&e.minLon<=t.maxLon&&e.maxLon>=t.minLon}function nn(e){let t=0,n=0;if(e.length===0)return{lat:0,lon:0};for(let r of e)t+=r.lat,n+=r.lon;return{lat:t/e.length,lon:n/e.length}}function rn(e,t){if(!Y(t,e.outer))return!1;for(let n of e.holes)if(Y(t,n))return!1;return!0}var X=.003;function an(e){let t=Math.floor(e.minLon/X),n=Math.floor(e.maxLon/X),r=Math.floor(e.minLat/X),i=Math.floor(e.maxLat/X),a=[];if((n-t+1)*(i-r+1)>64)return a;for(let e=t;e<=n;e++)for(let t=r;t<=i;t++)a.push(`${e}:${t}`);return a}function on(e){let t=[],n=new Map;for(let r of e){if(!r.known)continue;let e=en(r.shell),i=t.length;t.push({item:r,box:e,probe:nn(r.shell.outer)});for(let t of an(e)){let e=n.get(t);e?e.push(i):n.set(t,[i])}}let r=[];for(let i of e){if(i.known){r.push(i);continue}let e=en(i.shell),a=nn(i.shell.outer),o=new Set,s=!1;for(let r of an(e)){let c=n.get(r);if(c){for(let n of c){if(o.has(n))continue;o.add(n);let r=t[n];if(tn(e,r.box)&&(rn(r.item.shell,a)||rn(i.shell,r.probe))){s=!0;break}}if(s)break}}s||r.push(i)}return r}function sn(e,t,n,r,i,a,o){let s=Number.isFinite(n)?Math.max(0,Math.floor(n)):0,c=Number.isFinite(r)?Math.max(0,Math.floor(r)):0,l=cn(e,s,i,a,o),u=s-l.length;if(u<=0)return l;let d=cn(t,Math.min(u,c),i,a,o);return l.concat(d)}function cn(e,t,n,r,i){if(e.length<=t)return e.slice();let a=Array.from({length:i},()=>[]);for(let t of e){let e=n(t);(!Number.isFinite(e)||e<0||e>=i)&&(e=0),a[e].push(t)}for(let e of a)e.sort((e,t)=>r(t)-r(e));let o=[],s=0;for(;o.length<t;){let e=!1;for(let n of a){let r=n[s];if(r&&(o.push(r),e=!0,o.length>=t))break}if(!e)break;s+=1}return o}var ln=2400,un=8,dn=16,fn=4e3;async function pn(e,t,n,r,i,a=()=>Promise.resolve()){let[{VectorTile:o},{default:s}]=await Promise.all([f(()=>import(`./vector-tile-Dz4c_bud.js`),[]),f(()=>import(`./pbf-CuBy8heg.js`),[])]),c=new o(new s(new Uint8Array(e))),l=i===`openfreemap`?hn(c,t,n,r):[];return{parts:await mn(c,t,n,r,i,a),roads:l}}async function mn(e,t,n,r,i,a){let o=i===`overture`?[`building`,`building_part`]:[`building`],s=[],c=0;for(let t of o){let n=e.layers[t];if(n)for(let e=0;e<n.length;e++){c+=1,c%500==0&&await a();let r=n.feature(e);if(r.type!==3)continue;let o=r.properties;i===`openfreemap`&&Bt(o)||s.push({feature:r,props:o,part:t===`building_part`})}}let l=new Set;if(i===`overture`)for(let e of s){if(!e.part)continue;let t=Yt(e.props).parentId;t&&l.add(t)}let u=[],d=[];c=0;for(let o of s){c+=1,c%500==0&&await a();let s=Yt(o.props);if(s.skip||i===`overture`&&!o.part&&Xt(s.hasParts,s.id,l)||!s.known&&!Ut(o.props.class))continue;let f=o.part?`building_part`:`building`,p=e.layers[f]?.extent||4096,m=o.feature.loadGeometry().map(e=>e.map(e=>h(e.x,e.y,t,n,r,p)));for(let e of Zt(m)){let t=Qt(e);if(t<dn)continue;let n=0;for(let t of e.outer)n+=t.lat*1e3+t.lon;let r=qt(s.height,s.known,t,n);if(!(r>.5))continue;let i={shell:e,known:s.known,ring:e.outer,holes:e.holes,top:r,minH:s.minH,seed:n,colour:s.colour,roofShape:s.roofShape,roofHeight:s.roofHeight};s.known?u.push(i):d.push(i)}}let f=on([...u,...d]);return sn(f.filter(e=>e.known),f.filter(e=>!e.known),ln,800,e=>{let i=e.ring[0];return i?$t(i.lat,i.lon,t,n,r,un):0},e=>e.top,64)}function hn(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=vt(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>h(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>fn||(s.push(e),c+=e.points.length);return s}var Z=14,Q=2,gn=25,_n=640;function $(){return new Promise(e=>{setTimeout(e,0)})}function vn(e,t,n){let r=e.split(`/`),i=Number(r[1]),a=Number(r[2]),o=(Number.isFinite(i)?i:0)-t,s=(Number.isFinite(a)?a:0)-n;return o*o+s*s}var yn=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;shadeChain=Promise.resolve();archivePromise=null;material=Ze();streetsMaterial=Ct();nightGround;nightGroundMaterial;visible=!1;constructor(e,n,r){this.parent=e,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new t,this.root.name=`osm-buildings`,e.add(this.root),this.root.visible=!1;let i=gt();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(Ie());let r=rt(e.lat,Z,Q);this.material.uniforms.uEdge0.value=r.start,this.material.uniforms.uEdge1.value=r.end;let[i,a]=m(e.lat,e.lon,Z),o=new Set;for(let e=-2;e<=Q;e++)for(let t=-2;t<=Q;t++)o.add(g(Z,i+e,a+t));for(let e of this.tiles.keys())o.has(e)||this.dropTile(e);for(let e of this.pending.keys())o.has(e)||this.pending.delete(e);let s=[...o].sort((e,t)=>vn(e,i,a)-vn(t,i,a));for(let e of s)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=gn)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.tickFades(),this.syncTileFade(e.lat,e.lon),this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(){this.streetsMaterial.uniforms.uNight.value=0;for(let e of this.tiles.values())e.streets&&(e.streets.visible=!1);this.nightGround.visible=!1}dropTile(e){let t=this.tiles.get(e);if(t){if(t.mesh){t.mesh.geometry.dispose();let e=t.mesh.material;e!==this.material&&!Array.isArray(e)&&e.dispose(),this.root.remove(t.mesh)}t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e)}}buildingsArchive(){return this.archivePromise||=Lt().catch(()=>null),this.archivePromise}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=this.loadShade(t,n,r),a=await this.fetchFootprints(t,n,r);if(!a||!this.visible||(await $(),!this.visible))return;let o=await this.readOrFallback(a,n,r,t);if(!o||!this.visible)return;let s=await Promise.race([i,$().then(()=>null)]);s&&L(o.parts,s,n,r,t),this.pending.set(e,o),this.materialize(e),s||this.applyShadeLater(e,n,r,t,i)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,i]=e.split(`/`).map(Number),o=_(r,i,n),s=this.terrainHeightScale(),c=v(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=v(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=b(e.top,e.minH);r>.5&&l.push({ring:e.ring,holes:e.holes,extrudeM:r,baseRawM:y(t,e.minH),color:Ne(e.top,e.seed,ot(e.colour)),kind:je(e.top,e.seed),seedUnit:Me(e.seed),roofShape:e.roofShape,roofHeight:e.roofHeight,roof:e.roof??null})}let u=Te(l,o.lat,o.lon),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null,p=null;if(u){let e=this.materialForMesh();p=e.uniforms.uFade,f=new a(u,e),f.frustumCulled=!0,f.layers.enable(1),De(f,o.lat,o.lon),this.root.add(f)}this.tiles.set(e,{mesh:f,streets:d,key:e,fade:p,born:null,parts:l,origin:o,tx:r,ty:i}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}materialForMesh(){let t=this.material.clone();return t.uniforms.uSunDir=this.material.uniforms.uSunDir,t.uniforms.uHeightScale=this.material.uniforms.uHeightScale,t.uniforms.uEdge0=this.material.uniforms.uEdge0,t.uniforms.uEdge1=this.material.uniforms.uEdge1,t.uniforms.uFade={value:0},t.uniforms.uAim={value:new e},t.transparent=!1,t.depthWrite=!0,t}applyShadeLater(e,t,n,r,i){i.then(i=>{if(!i)return;let a=this.pending.get(e);if(a){L(a.parts,i,t,n,r);return}let o=this.tiles.get(e);o?.mesh&&o.parts.length!==0&&(L(o.parts,i,t,n,r),Ee(o.mesh.geometry,o.parts))})}loadShade(e,t,n){let r=this.shadeChain.then(async()=>{await $();try{let r=await fetch(ct(e,t,n),{cache:`force-cache`});if(!r.ok)return null;let i=await r.blob(),a=await createImageBitmap(i);try{return mt(a)}finally{a.close()}}catch{return null}});return this.shadeChain=r.then(()=>void 0,()=>void 0),r}tickFades(){if(!this.visible)return;let e=performance.now();for(let t of this.tiles.values()){if(!t.fade||t.fade.value>=1||!t.mesh)continue;t.born??=e;let n=Math.min(1,(e-t.born)/_n),r=n*n*(3-2*n);t.fade.value=r}}syncTileFade(t,n){let r=Math.PI/180;for(let i of this.tiles.values()){if(!i.mesh)continue;let a=i.mesh.material;if(!(a instanceof u))continue;let o=a.uniforms.uAim?.value;if(o instanceof e){let e=(t-i.origin.lat)*r*6371e3,a=(n-i.origin.lon)*r*6371e3*Math.cos(i.origin.lat*r);o.set(a,e)}(a.transparent||!a.depthWrite)&&(a.transparent=!1,a.depthWrite=!0,a.needsUpdate=!0)}}buildStreets(e,t,n,r){if(e.length===0)return null;let i=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=v(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&i.push({points:e})}let o=St(i,t.lat,t.lon);if(!o)return null;let s=new a(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,De(s,t.lat,t.lon),this.root.add(s),s}async fetchFootprints(e,t,n){let r=await this.buildingsArchive();if(r)try{let i=await r.getTile(e,t,n);if(i){let e=new Uint8Array(i.byteLength);return e.set(i),{bytes:e.buffer,source:`overture`}}}catch{}let i=await this.fetchOpenFreeMap(e,t,n);return i?{bytes:i,source:`openfreemap`}:null}async readOrFallback(e,t,n,r){try{return await pn(e.bytes,t,n,r,e.source,$)}catch{if(e.source!==`overture`)return null}let i=await this.fetchOpenFreeMap(r,t,n);return i?pn(i,t,n,r,`openfreemap`,$):null}async fetchOpenFreeMap(e,t,n){try{let r=await fetch(`https://tiles.openfreemap.org/planet/latest/${e}/${t}/${n}.pbf`);return r.ok?await r.arrayBuffer():null}catch{return null}}};export{g as a,m as i,Fe as n,h as r,yn as t};