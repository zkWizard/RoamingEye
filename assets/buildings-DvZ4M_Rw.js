import{E as e,Rt as t,S as n,Vt as r,X as i,Y as a,c as o,d as s,ht as c,wt as l}from"./three-DX2GE8Oc.js";import{a as u}from"./terrain-DZAhFgLv.js";import{t as d}from"./preload-helper-DdBB-4Xk.js";var f=4096;function p(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function m(e,t,n,r,i,a=f){let o=a>0?a:f,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function h(e,t,n){return`${e}/${t}/${n}`}function g(e,t,n,r=f){return m(r/2,r/2,e,t,n,r)}function _(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function v(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function y(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function b(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function ee(e){return b(e)>=0?e:[...e].reverse()}function te(e,t){return b(e)*b(t)>0}var x={rise:0,cap:1},ne=new Set([`gabled`,`hipped`,`half_hipped`,`half-hipped`,`pyramidal`,`gambrel`,`mansard`,`skillion`,`saltbox`,`round`,`dome`,`onion`]);function re(e){return b(e)<=0?e:[...e].reverse()}function ie(e){let t=e.length;if(t<3)return!1;for(let n=0;n<t;n++){let r=e[(n+t-1)%t],i=e[n],a=e[(n+1)%t];if((i.east-r.east)*(a.north-i.north)-(i.north-r.north)*(a.east-i.east)<-1e-4)return!1}return!0}function ae(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e)a.east<t&&(t=a.east),a.east>n&&(n=a.east),a.north<r&&(r=a.north),a.north>i&&(i=a.north);let a=Math.max(0,n-t),o=Math.max(0,i-r);return{short:Math.min(a,o),long:Math.max(a,o)}}function oe(e){let t=0,n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=a.east*o.north-o.east*a.north;t+=s,n+=(a.east+o.east)*s,r+=(a.north+o.north)*s}if(Math.abs(t)<1e-8){let t=0,n=0;for(let r of e)t+=r.east,n+=r.north;return{east:t/e.length,north:n/e.length}}return{east:n/(3*t),north:r/(3*t)}}function se(e){if(e.holes>0)return x;let t=e.plan;if(t.length<3||t.length>12||!ie(t))return x;let{short:n,long:r}=ae(t);if(n<3.5||n>42||r>72)return x;let i=(e.roofShape??``).trim().toLowerCase();if(i===`flat`||i===`none`)return x;let a=ne.has(i),o=e.heightM<=24&&n<=28&&r<=52;if(!a&&!o)return x;let s,c=e.roofHeight;return s=typeof c==`number`&&c>=.8&&c<=12?c:Math.min(4.8,Math.max(2,n*.18)),s=Math.min(s,Math.max(0,e.heightM)*.42),s>=1.2?{rise:s,cap:i===`pyramidal`||i===`dome`||i===`onion`?.12:.36}:x}function S(e,t,n){return(t.east-e.east)*(n.north-e.north)-(t.north-e.north)*(n.east-e.east)}function ce(e,t,n,r){let i=S(t,n,e),a=S(n,r,e),o=S(r,t,e);return i>1e-8&&a>1e-8&&o>1e-8}function C(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.north>e.north==o.north>e.north)continue;let s=(o.east-a.east)*(e.north-a.north)/(o.north-a.north)+a.east;e.east<s&&(n=!n)}return n}function le(e,t,n,r){let i=S(n,r,e),a=S(n,r,t),o=S(e,t,n),s=S(e,t,r);return(i>1e-8&&a<-1e-8||i<-1e-8&&a>1e-8)&&(o>1e-8&&s<-1e-8||o<-1e-8&&s>1e-8)}function w(e,t){return Math.abs(e.east-t.east)<1e-6&&Math.abs(e.north-t.north)<1e-6}function T(e,t,n){for(let r=0;r<n.length;r++){let i=n[r],a=n[(r+1)%n.length];if(!(w(i,e)||w(a,e)||w(i,t)||w(a,t))&&le(e,t,i,a))return!1}return!0}function ue(e,t){let n=0;for(let e=1;e<t.length;e++)t[e].east>t[n].east&&(n=e);let r=t[n],i=-1,a=1/0;for(let n=0;n<e.length;n++){let o=e[n],s=o.east-r.east,c=o.north-r.north,l=s*s+c*c;if(l>=a||!T(o,r,e)||!T(o,r,t))continue;let u={east:(o.east+r.east)/2,north:(o.north+r.north)/2};C(u,e)&&(C(u,t)||(a=l,i=n))}if(i<0)return null;let o=[];for(let t=0;t<=i;t++)o.push(e[t]);for(let e=0;e<=t.length;e++)o.push(t[(n+e)%t.length]);for(let t=i;t<e.length;t++)o.push(e[t]);return o}function de(e){let t=e.map((e,t)=>t),n=[],r=e.length*e.length;for(;t.length>3&&r>0;){--r;let i=!1;for(let r=0;r<t.length;r++){let a=t[(r+t.length-1)%t.length],o=t[r],s=t[(r+1)%t.length],c=e[a],l=e[o],u=e[s],d=S(c,l,u);if(d<=1e-6){if(d>-1e-6){t.splice(r,1),i=!0;break}continue}let f=!1;for(let n of t)if(n!==a&&n!==o&&n!==s&&ce(e[n],c,l,u)){f=!0;break}if(!f){c.at!==l.at&&l.at!==u.at&&c.at!==u.at&&n.push(c.at,l.at,u.at),t.splice(r,1),i=!0;break}}if(!i)return[]}if(t.length===3){let r=e[t[0]],i=e[t[1]],a=e[t[2]];S(r,i,a)>1e-6&&r.at!==i.at&&i.at!==a.at&&r.at!==a.at&&n.push(r.at,i.at,a.at)}return n}function fe(e,t){if(e.length<3)return[];let n=e.map((e,t)=>({...e,at:t})),r=e.length;for(let i of t){if(i.length<3)continue;let t=(te(e,i)?[...i].reverse():i).map(e=>({...e,at:r++})),a=ue(n,t);if(!a)return[];n=a}return de(n)}var E=Math.PI/180,D=6371e3,O=40,pe=new a,me=new c,he=new r,ge=new r,_e=new r;function k(e,t,n,r){let i=(e-n)*E*D;return{east:(t-r)*E*D*Math.cos(n*E),north:i}}function ve(e){if(e.length<=O)return e;let t=Math.ceil(e.length/O),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function A(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),ve(t)}function ye(e,t,n,r,i,a,o,s,c,l){if(!(e.extrudeM>.5)){l.push(0);return}let u=A(e.ring);if(u.length<3){l.push(0);return}let d=ee(u.map(e=>k(e.lat,e.lon,t,n))),f=(e.holes??[]).map(e=>A(e)).filter(e=>e.length>=3).map(e=>re(e.map(e=>k(e.lat,e.lon,t,n)))).filter(e=>e.length>=3);if(d.length<3){l.push(0);return}let p=se({plan:d,holes:f.length,heightM:e.extrudeM,roofShape:e.roofShape,roofHeight:e.roofHeight}),m=e.extrudeM-p.rise,h=p.rise>0?[d]:[d,...f],g=h.reduce((e,t)=>e+t.length,0),_=r.length/3,v=(t,n,c)=>{r.push(t,n,c),i.push(e.baseRawM),a.push(e.color.r,e.color.g,e.color.b),o.push(e.roof?.r??0,e.roof?.g??0,e.roof?.b??0),s.push(m,e.seedUnit,e.kind)};for(let e of h)for(let t of e)v(t.east,t.north,0);for(let e of h)for(let t of e)v(t.east,t.north,m);let y=-1;if(p.rise>0){y=r.length/3;let t=oe(d);for(let n of d)v(t.east+(n.east-t.east)*p.cap,t.north+(n.north-t.north)*p.cap,e.extrudeM)}let b=0;for(let e of h){let t=e.length;for(let e=0;e<t;e++){let n=(e+1)%t,r=_+b+e,i=_+b+n,a=_+g+b+e,o=_+g+b+n;c.push(r,i,a,i,o,a)}b+=t}if(y>=0){let e=d.length;for(let t=0;t<e;t++){let n=(t+1)%e,r=_+g+t,i=_+g+n,a=y+t,o=y+n;c.push(r,i,a,i,o,a)}for(let t=1;t<e-1;t++)c.push(y,y+t,y+t+1);for(let t=1;t<e-1;t++)c.push(_,_+t+1,_+t)}else{let e=fe(d,f);for(let t=0;t<e.length;t+=3){let n=e[t],r=e[t+1],i=e[t+2];c.push(_+g+n,_+g+r,_+g+i),c.push(_+i,_+r,_+n)}}l.push(r.length/3-_)}function be(e,r,i){let a=[],s=[],c=[],l=[],u=[],d=[],f=[];for(let t of e)ye(t,r,i,a,s,c,l,u,d,f);if(a.length===0)return null;let p=new o;return p.setAttribute(`position`,new n(a,3)),p.setAttribute(`aBase`,new n(s,1)),p.setAttribute(`aColor`,new n(c,3)),p.setAttribute(`aRoof`,new n(l,3)),p.setAttribute(`aFacade`,new n(u,3)),p.setIndex(new t(d,1)),p.userData.roofCounts=f,p.computeBoundingSphere(),p.boundingSphere&&(p.boundingSphere.radius+=500),p}function xe(e,t){let n=e.getAttribute(`aRoof`),r=e.userData.roofCounts;if(!n||!r||!(`setXYZ`in n))return;let i=0;for(let e=0;e<r.length;e++){let a=r[e],o=t[e]?.roof;if(o&&a>0)for(let e=0;e<a;e++)n.setXYZ(i+e,o.r,o.g,o.b);i+=a}n.needsUpdate=!0}function j(e,t,n){let r=t*E,i=n*E;u.getCartographicToPosition(r,i,0,_e),e.position.copy(_e),u.getEastNorthUpFrame(r,i,0,pe),pe.decompose(he,me,ge),e.quaternion.copy(me)}var Se=3.5,M=[2.55,3.15,3.85],N=[.11,.18,.28],Ce=[{r:.67,g:.48,b:.42},{r:.68,g:.67,b:.64},{r:.48,g:.55,b:.63}];function P(e){return Math.min(.86,Math.max(.32,e))}function we(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function F(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function I(e,t){let n=F((Number.isFinite(t)?t:0)*1.7+4.2),r=we(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function Te(e){return F(Number.isFinite(e)?e:0)}function Ee(e,t,n){let r=Ce[I(e,t)],i=F((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.05,o=r.g+i*.025,s=r.b-i*.02;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:P(a),g:P(o),b:P(s)}}function De(){return`
const float FLOOR_H = ${Se.toFixed(2)};
const float BAY_BRICK = ${M[0].toFixed(2)};
const float BAY_CONCRETE = ${M[1].toFixed(2)};
const float BAY_GLASS = ${M[2].toFixed(2)};
const float LIT_BRICK = ${N[0].toFixed(2)};
const float LIT_CONCRETE = ${N[1].toFixed(2)};
const float LIT_GLASS = ${N[2].toFixed(2)};
`}var L=new r(.42,.78,.28).normalize();function Oe(e,t,n){Number.isFinite(e+t+n)&&(L.set(e,t,n),L.lengthSq()<1e-8||L.normalize())}function R(){return L}function ke(){return new l({uniforms:{uSunDir:{value:new r().copy(R())},uHeightScale:{value:1},uFade:{value:1}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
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
${De()}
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
  float roof = smoothstep(0.55, 0.92, nrm.z);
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

  // The roof is the same picture, darker and a little warmer, so the top
  // reads as a roof. A pitched cap has a sloping normal and takes this too.
  vec3 plainRoof = color * vec3(0.74, 0.68, 0.60);
  vec3 photoRoof = photo * sunLit * vec3(0.78, 0.72, 0.64);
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
`})}var Ae={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function je(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function Me(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?Ae[t]||je(t):null}var Ne=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile`;function Pe(e,t,n){return`${Ne}/${e}/${n}/${t}`}function z(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o;return{x:(s-n)*a,y:(l-r)*a}}function Fe(e){if(e.length===0)return null;let t=e.length,n=e[0],r=e[e.length-1];t>1&&n.lat===r.lat&&n.lon===r.lon&&--t;let i=0,a=0,o=0;for(let n=0;n<t;n++){let t=e[n];Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&(i+=t.lat,a+=t.lon,o++)}return o===0?null:{lat:i/o,lon:a/o}}function Ie(e,t,n){return n>.28&&n>e+.08&&n>t+.04}function Le(e,t,n){return e<.05&&t<.05&&n<.05}function Re(e,t,n,r,i){if(e.width<2||e.height<2)return null;let a=Fe(t);if(!a)return null;let o=z(a.lat,a.lon,n,r,i,e.width),s=z(a.lat,a.lon,n,r,i,e.height),c=Math.round(o.x),l=Math.round(s.y);if(c<0||l<0||c>=e.width||l>=e.height)return null;let u=0,d=0,f=0,p=0,m=0,h=0,g=0;for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let r=c+n,i=l+t;if(r<0||i<0||r>=e.width||i>=e.height)continue;let a=(i*e.width+r)*4,o=e.data[a]/255,s=e.data[a+1]/255,_=e.data[a+2]/255;g++,Ie(o,s,_)?m++:Le(o,s,_)?h++:(u+=o,d+=s,f+=_,p++)}return g===0||p<5||m>g*.5||h>g*.6?null:{r:u/p,g:d/p,b:f/p}}function B(e,t,n,r,i){for(let a of e)a.roof=Re(t,a.ring,n,r,i)}function ze(e){let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});if(!n)return{width:0,height:0,data:new Uint8ClampedArray};n.drawImage(e,0,0);let r=n.getImageData(0,0,e.width,e.height);return{width:r.width,height:r.height,data:r.data}}var Be=`vec3(0.03, 0.04, 0.12)`;function Ve(){let e=new l({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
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
  vec3 factor = mix(vec3(1.0), ${Be}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new i(new s(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}var He={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function Ue(e,t){return t===`tunnel`||typeof e!=`string`?null:He[e]??null}function We(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function Ge(e,t,n){let r=We(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var V=Math.PI/180,H=6371e3;function Ke(e,t,n,r){let i=(e-n)*V*H;return{east:(t-r)*V*H*Math.cos(n*V),north:i}}function qe(e,r,i){let a=[],s=[],c=[],l=[],u=[],d=[];for(let t of e){if(t.points.length<2)continue;let e=t.points[0].glow,n=Ge(t.points.map(e=>{let t=Ke(e.lat,e.lon,r,i);return{east:t.east,north:t.north,base:e.base}}),e.halfWidth,e.gain);if(!n)continue;let o=a.length/3;for(let e of n.verts)a.push(e.east,e.north,0),s.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of n.indices)d.push(e+o)}if(a.length===0)return null;let f=new o;return f.setAttribute(`position`,new n(a,3)),f.setAttribute(`aBase`,new n(s,1)),f.setAttribute(`aSide`,new n(c,1)),f.setAttribute(`aGain`,new n(l,1)),f.setAttribute(`aAlong`,new n(u,1)),f.setIndex(new t(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function Je(){return new l({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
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
`})}var Ye=127,Xe=16384,Ze=8e6;function Qe(e,t,n){let r=0;for(let t=0;t<e;t++)r+=(1<<t)*(1<<t);let i=0,a=1<<e,o=a>>1;for(;o>0;){let e=+((t&o)>0),r=+((n&o)>0);i+=o*o*(3*e^r),[t,n]=$e(a,t,n,e,r),o>>=1}return r+i}function $e(e,t,n,r,i){return i===0?(r===1&&(t=e-1-t,n=e-1-n),[n,t]):[t,n]}function U(e,t){let n=0,r=0,i=t;for(;i<e.length&&r<=56;){let t=e[i];if(i+=1,n+=(t&127)*2**r,!(t&128))return{value:n,index:i};r+=7}throw Error(`Bad PMTiles number`)}function W(e){let t=0,n=U(e,t);t=n.index;let r=n.value,i=[],a=0;for(let n=0;n<r;n++){let n=U(e,t);t=n.index,a+=n.value,i.push(a)}let o=[];for(let n=0;n<r;n++){let n=U(e,t);t=n.index,o.push(n.value)}let s=[];for(let n=0;n<r;n++){let n=U(e,t);t=n.index,s.push(n.value)}let c=[];for(let n=0;n<r;n++){let r=U(e,t);t=r.index;let a=r.value===0&&n>0?c[n-1].offset+c[n-1].length:r.value-1;c.push({tileId:i[n],runLength:o[n],length:s[n],offset:a})}return c}function G(e,t){let n=0,r=e.length-1,i=null;for(;n<=r;){let a=n+r>>1,o=e[a];o.tileId<=t?(i=o,n=a+1):r=a-1}return i&&(i.runLength===0||t<i.tileId+i.runLength)?i:null}function et(e){if(e.length<Ye)throw Error(`Short PMTiles header`);if(String.fromCharCode(e[0],e[1],e[2],e[3],e[4],e[5],e[6])!==`PMTiles`||e[7]!==3)throw Error(`Not a PMTiles v3 archive`);let t=new DataView(e.buffer,e.byteOffset,e.byteLength);return{rootOffset:Number(t.getBigUint64(8,!0)),rootLength:Number(t.getBigUint64(16,!0)),leafOffset:Number(t.getBigUint64(40,!0)),tileOffset:Number(t.getBigUint64(56,!0)),internalCompression:e[97],tileCompression:e[98],minZoom:e[100],maxZoom:e[101]}}async function K(e,t){if(t===0||t===1)return e;if(t!==2)throw Error(`Unsupported PMTiles compression`);let n=new Uint8Array(e),r=new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`));return new Uint8Array(await new Response(r).arrayBuffer())}async function q(e,t,n){if(!(n>0)||n>Ze)throw Error(`PMTiles range`);let r=t+n-1,i=await fetch(e,{headers:{Range:`bytes=${t}-${r}`},cache:`force-cache`});if(i.status!==206)throw await i.body?.cancel(),Error(`PMTiles range was not partial`);let a=new Uint8Array(await i.arrayBuffer());if(a.byteLength!==n)throw Error(`PMTiles range length`);return a}var tt=class{url;header=null;root=null;opening=null;leaves=new Map;constructor(e){this.url=e}async ready(){this.root&&this.header||(this.opening||=this.loadHeader().finally(()=>{this.opening=null}),await this.opening)}async loadHeader(){let e=await q(this.url,0,Xe),t=et(e),n=t.rootOffset+t.rootLength;if(n>e.length)throw Error(`PMTiles root does not fit`);let r=await K(e.subarray(t.rootOffset,n),t.internalCompression);this.header=t,this.root=W(r)}async getTile(e,t,n){await this.ready();let r=this.header,i=this.root;if(!r||!i||e<r.minZoom||e>r.maxZoom)return null;let a=Qe(e,t,n),o=G(i,a);return!o||o.runLength===0&&(o=G(await this.leaf(o.offset,o.length),a),!o||o.runLength===0)?null:K(await q(this.url,r.tileOffset+o.offset,o.length),r.tileCompression)}leaf(e,t){let n=this.leaves.get(e);if(n)return n;let r=(async()=>{let n=this.header;if(!n)throw Error(`PMTiles header`);return W(await K(await q(this.url,n.leafOffset+e,t),n.internalCompression))})();return this.leaves.set(e,r),r}},nt=`https://stac.overturemaps.org/catalog.json`,rt=`https://tiles.overturemaps.org`,J=`2026-11-18.0`,it=/^\d{4}-\d{2}-\d{2}\.\d+$/;function at(e){return it.test(e)?`${rt}/${e}/buildings.pmtiles`:null}async function ot(){let e=await fetch(nt,{cache:`force-cache`});if(!e.ok)return null;let t=await e.json();return typeof t.latest==`string`?t.latest:null}async function st(){let e=[];try{let t=await ot();t&&e.push(t)}catch{}e.includes(J)||e.push(J);for(let t of e){let e=at(t);if(e)try{let t=new tt(e);return await t.ready(),t}catch{}}return null}function ct(e){if(!e)return 12;let t=Y(e.render_height);if(t!=null)return X(t);let n=Y(e.height);if(n!=null)return X(n);let r=Y(e.num_floors)??Y(e[`building:levels`]);return r==null?12:X(r*3.2)}function lt(e){return e?Y(e.render_height)!=null||Y(e.height)!=null||Y(e.num_floors)!=null||Y(e[`building:levels`])!=null:!1}function ut(e){if(!e)return!1;let t=e.hide_3d;return t===!0||t===1||t===`true`||t===`1`}function dt(e){if(!e)return 0;let t=Y(e.render_min_height);if(t!=null)return Math.max(0,t);let n=Y(e.min_height);return n==null?0:Math.max(0,n)}function Y(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function X(e){return Math.min(420,Math.max(2,e))}var Z=111320;function Q(e){if(e.length<3)return 0;let t=e[0].lat*Math.PI/180,n=Z*Math.cos(t),r=0;for(let t=0;t<e.length;t++){let i=e[t],a=e[(t+1)%e.length];r+=i.lon*n*(a.lat*Z)-a.lon*n*(i.lat*Z)}return r/2}function ft(e){return e===!0||e===1||e===`true`||e===`1`}function pt(e){let t=e??{},n=typeof t.id==`string`?t.id:null,r=typeof t.building_id==`string`?t.building_id:null,i=typeof t.roof_shape==`string`?t.roof_shape:null,a=typeof t.roof_height==`number`&&Number.isFinite(t.roof_height)?t.roof_height:null;return{skip:ft(t.is_underground),hasParts:ft(t.has_parts),id:n,parentId:r,height:ct(t),known:lt(t),minH:dt(t),roofShape:i,roofHeight:a,colour:t.facade_color??t.colour??t.color}}function mt(e,t,n){return e&&t!=null&&n.has(t)}function ht(e){let t=e.filter(e=>e.length>=3&&Math.abs(Q(e))>=1),n=[],r=[];for(let e of t){let i=Math.abs(Q(e)),a=e[0],o=!1;for(let n of t)if(n!==e&&!(Math.abs(Q(n))<=i)&&gt(a,n)){o=!0;break}o?r.push(e.slice()):n.push(e.slice())}if(n.length===0)return[];let i=n.map(e=>({outer:e,holes:[]}));for(let e of r){let t=e[0],n=-1,r=1/0;for(let e=0;e<i.length;e++){let a=Math.abs(Q(i[e].outer));a>=r||gt(t,i[e].outer)&&(n=e,r=a)}n>=0&&i[n].holes.push(e)}return i}function gt(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.lat>e.lat==o.lat>e.lat)continue;let s=(o.lon-a.lon)*(e.lat-a.lat)/(o.lat-a.lat)+a.lon;e.lon<s&&(n=!n)}return n}function _t(e){let t=Math.abs(Q(e.outer));for(let n of e.holes)t-=Math.abs(Q(n));return t}function vt(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o-n,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o-r,u=Math.min(a-1,Math.max(0,Math.floor(s*a)));return Math.min(a-1,Math.max(0,Math.floor(l*a)))*a+u}function yt(e,t,n,r,i){if(e.length<=t)return e.slice();let a=Array.from({length:i},()=>[]);for(let t of e){let e=n(t);(!Number.isFinite(e)||e<0||e>=i)&&(e=0),a[e].push(t)}for(let e of a)e.sort((e,t)=>r(t)-r(e));let o=[],s=0;for(;o.length<t;){let e=!1;for(let n of a){let r=n[s];if(r&&(o.push(r),e=!0,o.length>=t))break}if(!e)break;s+=1}return o}var bt=2400,xt=8,St=16,Ct=4e3;async function wt(e,t,n,r,i,a=()=>Promise.resolve()){let[{VectorTile:o},{default:s}]=await Promise.all([d(()=>import(`./vector-tile-Dz4c_bud.js`),[]),d(()=>import(`./pbf-CuBy8heg.js`),[])]),c=new o(new s(new Uint8Array(e))),l=i===`openfreemap`?Et(c,t,n,r):[];return{parts:await Tt(c,t,n,r,i,a),roads:l}}async function Tt(e,t,n,r,i,a){let o=i===`overture`?[`building`,`building_part`]:[`building`],s=[],c=0;for(let t of o){let n=e.layers[t];if(n)for(let e=0;e<n.length;e++){c+=1,c%500==0&&await a();let r=n.feature(e);if(r.type!==3)continue;let o=r.properties;i===`openfreemap`&&ut(o)||s.push({feature:r,props:o,part:t===`building_part`})}}let l=new Set;if(i===`overture`)for(let e of s){if(!e.part)continue;let t=pt(e.props).parentId;t&&l.add(t)}let u=[];c=0;for(let o of s){c+=1,c%500==0&&await a();let s=pt(o.props);if(s.skip||i===`overture`&&!s.known||i===`overture`&&!o.part&&mt(s.hasParts,s.id,l))continue;let d=o.part?`building_part`:`building`,f=e.layers[d]?.extent||4096,p=o.feature.loadGeometry().map(e=>e.map(e=>m(e.x,e.y,t,n,r,f)));for(let e of ht(p)){if(_t(e)<St)continue;let t=0;for(let n of e.outer)t+=n.lat*1e3+n.lon;u.push({ring:e.outer,holes:e.holes,top:s.height,minH:s.minH,seed:t,colour:s.colour,roofShape:s.roofShape,roofHeight:s.roofHeight})}}return yt(u,bt,e=>{let i=e.ring[0];return i?vt(i.lat,i.lon,t,n,r,xt):0},e=>e.top,64)}function Et(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=Ue(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>m(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>Ct||(s.push(e),c+=e.points.length);return s}var Dt=14,Ot=9,kt=640;function $(){return new Promise(e=>{setTimeout(e,0)})}var At=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;shadeChain=Promise.resolve();archivePromise=null;material=ke();streetsMaterial=Je();nightGround;nightGroundMaterial;visible=!1;constructor(t,n,r){this.parent=t,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new e,this.root.name=`osm-buildings`,t.add(this.root),this.root.visible=!1;let i=Ve();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(R());let[r,i]=p(e.lat,e.lon,Dt),a=new Set;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++)a.add(h(Dt,r+e,i+t));for(let e of this.tiles.keys())a.has(e)||this.dropTile(e);for(let e of this.pending.keys())a.has(e)||this.pending.delete(e);for(let e of a)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=Ot)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.tickFades(),this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(){this.streetsMaterial.uniforms.uNight.value=0;for(let e of this.tiles.values())e.streets&&(e.streets.visible=!1);this.nightGround.visible=!1}dropTile(e){let t=this.tiles.get(e);if(t){if(t.mesh){t.mesh.geometry.dispose();let e=t.mesh.material;e!==this.material&&!Array.isArray(e)&&e.dispose(),this.root.remove(t.mesh)}t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e)}}buildingsArchive(){return this.archivePromise||=st().catch(()=>null),this.archivePromise}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=this.loadShade(t,n,r),a=await this.fetchFootprints(t,n,r);if(!a||!this.visible||(await $(),!this.visible))return;let o=await this.readOrFallback(a,n,r,t);if(!o||!this.visible)return;let s=await Promise.race([i,$().then(()=>null)]);s&&B(o.parts,s,n,r,t),this.pending.set(e,o),this.materialize(e),s||this.applyShadeLater(e,n,r,t,i)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,a]=e.split(`/`).map(Number),o=g(r,a,n),s=this.terrainHeightScale(),c=_(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=_(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=y(e.top,e.minH);r>.5&&l.push({ring:e.ring,holes:e.holes,extrudeM:r,baseRawM:v(t,e.minH),color:Ee(e.top,e.seed,Me(e.colour)),kind:I(e.top,e.seed),seedUnit:Te(e.seed),roofShape:e.roofShape,roofHeight:e.roofHeight,roof:e.roof??null})}let u=be(l,o.lat,o.lon),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null,p=null;if(u){let e=this.materialForMesh();p=e.uniforms.uFade,f=new i(u,e),f.frustumCulled=!0,f.layers.enable(1),j(f,o.lat,o.lon),this.root.add(f)}this.tiles.set(e,{mesh:f,streets:d,key:e,fade:p,born:null,parts:l}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}materialForMesh(){let e=this.material.clone();return e.uniforms.uSunDir=this.material.uniforms.uSunDir,e.uniforms.uHeightScale=this.material.uniforms.uHeightScale,e.uniforms.uFade={value:0},e.transparent=!0,e.depthWrite=!1,e}applyShadeLater(e,t,n,r,i){i.then(i=>{if(!i)return;let a=this.pending.get(e);if(a){B(a.parts,i,t,n,r);return}let o=this.tiles.get(e);o?.mesh&&o.parts.length!==0&&(B(o.parts,i,t,n,r),xe(o.mesh.geometry,o.parts))})}loadShade(e,t,n){let r=this.shadeChain.then(async()=>{await $();try{let r=await fetch(Pe(e,t,n),{cache:`force-cache`});if(!r.ok)return null;let i=await r.blob(),a=await createImageBitmap(i);try{return ze(a)}finally{a.close()}}catch{return null}});return this.shadeChain=r.then(()=>void 0,()=>void 0),r}tickFades(){if(!this.visible)return;let e=performance.now();for(let t of this.tiles.values()){if(!t.fade||t.fade.value>=1||!t.mesh)continue;t.born??=e;let n=Math.min(1,(e-t.born)/kt),r=n*n*(3-2*n);if(t.fade.value=r,r<1)continue;let i=t.mesh.material;!Array.isArray(i)&&i.transparent&&(i.transparent=!1,i.depthWrite=!0,i.needsUpdate=!0)}}buildStreets(e,t,n,r){if(e.length===0)return null;let a=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=_(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&a.push({points:e})}let o=qe(a,t.lat,t.lon);if(!o)return null;let s=new i(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,j(s,t.lat,t.lon),this.root.add(s),s}async fetchFootprints(e,t,n){let r=await this.buildingsArchive();if(r)try{let i=await r.getTile(e,t,n);if(i){let e=new Uint8Array(i.byteLength);return e.set(i),{bytes:e.buffer,source:`overture`}}}catch{}let i=await this.fetchOpenFreeMap(e,t,n);return i?{bytes:i,source:`openfreemap`}:null}async readOrFallback(e,t,n,r){try{return await wt(e.bytes,t,n,r,e.source,$)}catch{if(e.source!==`overture`)return null}let i=await this.fetchOpenFreeMap(r,t,n);return i?wt(i,t,n,r,`openfreemap`,$):null}async fetchOpenFreeMap(e,t,n){try{let r=await fetch(`https://tiles.openfreemap.org/planet/latest/${e}/${t}/${n}.pbf`);return r.ok?await r.arrayBuffer():null}catch{return null}}};export{h as a,p as i,Oe as n,m as r,At as t};