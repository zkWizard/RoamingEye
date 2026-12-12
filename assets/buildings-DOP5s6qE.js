import{Bt as e,E as t,Rt as n,S as r,Vt as i,X as a,Y as o,c as s,d as c,ht as l,wt as u}from"./three-DX2GE8Oc.js";import{a as d}from"./terrain-DZAhFgLv.js";import{t as f}from"./preload-helper-DdBB-4Xk.js";var p=4096;function m(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function h(e,t,n,r,i,a=p){let o=a>0?a:p,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function g(e,t,n){return`${e}/${t}/${n}`}function _(e,t,n,r=p){return h(r/2,r/2,e,t,n,r)}function v(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function y(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function b(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function x(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function ee(e){return x(e)>=0?e:[...e].reverse()}function S(e,t){return x(e)*x(t)>0}var C={rise:0,cap:1},w=new Set([`gabled`,`hipped`,`half_hipped`,`half-hipped`,`pyramidal`,`gambrel`,`mansard`,`skillion`,`saltbox`,`round`,`dome`,`onion`]);function te(e){return x(e)<=0?e:[...e].reverse()}function ne(e){let t=e.length;if(t<3)return!1;for(let n=0;n<t;n++){let r=e[(n+t-1)%t],i=e[n],a=e[(n+1)%t];if((i.east-r.east)*(a.north-i.north)-(i.north-r.north)*(a.east-i.east)<-1e-4)return!1}return!0}function T(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e)a.east<t&&(t=a.east),a.east>n&&(n=a.east),a.north<r&&(r=a.north),a.north>i&&(i=a.north);let a=Math.max(0,n-t),o=Math.max(0,i-r);return{short:Math.min(a,o),long:Math.max(a,o)}}function re(e){let t=0,n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=a.east*o.north-o.east*a.north;t+=s,n+=(a.east+o.east)*s,r+=(a.north+o.north)*s}if(Math.abs(t)<1e-8){let t=0,n=0;for(let r of e)t+=r.east,n+=r.north;return{east:t/e.length,north:n/e.length}}return{east:n/(3*t),north:r/(3*t)}}function ie(e){if(e.holes>0)return C;let t=e.plan;if(t.length<3||t.length>12||!ne(t))return C;let{short:n,long:r}=T(t);if(n<3.5||n>42||r>72)return C;let i=(e.roofShape??``).trim().toLowerCase();if(i===`flat`||i===`none`)return C;let a=w.has(i),o=e.heightM<=24&&n<=28&&r<=52;if(!a&&!o)return C;let s,c=e.roofHeight;return s=typeof c==`number`&&c>=.8&&c<=12?c:Math.min(4.8,Math.max(2,n*.18)),s=Math.min(s,Math.max(0,e.heightM)*.42),s>=1.2?{rise:s,cap:i===`pyramidal`||i===`dome`||i===`onion`?.12:.36}:C}function E(e,t,n){return(t.east-e.east)*(n.north-e.north)-(t.north-e.north)*(n.east-e.east)}function ae(e,t,n,r){let i=E(t,n,e),a=E(n,r,e),o=E(r,t,e);return i>1e-8&&a>1e-8&&o>1e-8}function oe(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.north>e.north==o.north>e.north)continue;let s=(o.east-a.east)*(e.north-a.north)/(o.north-a.north)+a.east;e.east<s&&(n=!n)}return n}function se(e,t,n,r){let i=E(n,r,e),a=E(n,r,t),o=E(e,t,n),s=E(e,t,r);return(i>1e-8&&a<-1e-8||i<-1e-8&&a>1e-8)&&(o>1e-8&&s<-1e-8||o<-1e-8&&s>1e-8)}function D(e,t){return Math.abs(e.east-t.east)<1e-6&&Math.abs(e.north-t.north)<1e-6}function ce(e,t,n){for(let r=0;r<n.length;r++){let i=n[r],a=n[(r+1)%n.length];if(!(D(i,e)||D(a,e)||D(i,t)||D(a,t))&&se(e,t,i,a))return!1}return!0}function le(e,t){let n=0;for(let e=1;e<t.length;e++)t[e].east>t[n].east&&(n=e);let r=t[n],i=-1,a=1/0;for(let n=0;n<e.length;n++){let o=e[n],s=o.east-r.east,c=o.north-r.north,l=s*s+c*c;if(l>=a||!ce(o,r,e)||!ce(o,r,t))continue;let u={east:(o.east+r.east)/2,north:(o.north+r.north)/2};oe(u,e)&&(oe(u,t)||(a=l,i=n))}if(i<0)return null;let o=[];for(let t=0;t<=i;t++)o.push(e[t]);for(let e=0;e<=t.length;e++)o.push(t[(n+e)%t.length]);for(let t=i;t<e.length;t++)o.push(e[t]);return o}function ue(e){let t=e.map((e,t)=>t),n=[],r=e.length*e.length;for(;t.length>3&&r>0;){--r;let i=!1;for(let r=0;r<t.length;r++){let a=t[(r+t.length-1)%t.length],o=t[r],s=t[(r+1)%t.length],c=e[a],l=e[o],u=e[s],d=E(c,l,u);if(d<=1e-6){if(d>-1e-6){t.splice(r,1),i=!0;break}continue}let f=!1;for(let n of t)if(n!==a&&n!==o&&n!==s&&ae(e[n],c,l,u)){f=!0;break}if(!f){c.at!==l.at&&l.at!==u.at&&c.at!==u.at&&n.push(c.at,l.at,u.at),t.splice(r,1),i=!0;break}}if(!i)return[]}if(t.length===3){let r=e[t[0]],i=e[t[1]],a=e[t[2]];E(r,i,a)>1e-6&&r.at!==i.at&&i.at!==a.at&&r.at!==a.at&&n.push(r.at,i.at,a.at)}return n}function de(e,t){if(e.length<3)return[];let n=e.map((e,t)=>({...e,at:t})),r=e.length;for(let i of t){if(i.length<3)continue;let t=(S(e,i)?[...i].reverse():i).map(e=>({...e,at:r++})),a=le(n,t);if(!a)return[];n=a}return ue(n)}var O=Math.PI/180,fe=6371e3,pe=40,me=1.6,he=new o,ge=new l,_e=new i,ve=new i,ye=new i;function k(e,t,n,r){let i=(e-n)*O*fe;return{east:(t-r)*O*fe*Math.cos(n*O),north:i}}function be(e){if(e.length<=pe)return e;let t=Math.ceil(e.length/pe),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function xe(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),be(t)}function Se(e){let t=0,n=1,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=o.east-a.east,c=o.north-a.north,l=s*s+c*c;if(l<=t)continue;t=l;let u=Math.sqrt(l)||1;n=s/u,r=c/u}return(r<0||r===0&&n<0)&&(n=-n,r=-r),{x:n,y:r}}function A(e,t){return{west:Math.abs(e.east-t.minE)<=1,east:Math.abs(e.east-t.maxE)<=1,south:Math.abs(e.north-t.minN)<=1,north:Math.abs(e.north-t.maxN)<=1}}function Ce(e,t,n){let r=A(e,n),i=A(t,n);return r.west&&i.west||r.east&&i.east||r.south&&i.south||r.north&&i.north}function we(e,t){let n=A(e,t);return{east:e.east+(n.east?me:0),north:e.north-(n.south?me:0)}}function Te(e,t,n){let r=t.east-e.east,i=r===0?0:(n-e.east)/r;return{east:n,north:e.north+(t.north-e.north)*i}}function Ee(e,t,n){let r=t.north-e.north,i=r===0?0:(n-e.north)/r;return{east:e.east+(t.east-e.east)*i,north:n}}function j(e,t,n){let r=[];for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=t(a),c=t(o);s&&c?r.push(o):s&&!c?r.push(n(a,o)):!s&&c&&(r.push(n(a,o)),r.push(o))}return r}function De(e){let t=[];for(let n of e){let e=t[t.length-1];e&&Math.hypot(e.east-n.east,e.north-n.north)<.05||t.push(n)}let n=t[0],r=t[t.length-1];return n&&r&&t.length>1&&Math.hypot(n.east-r.east,n.north-r.north)<.05&&t.pop(),t}function Oe(e,t){let n=e.slice();return n=j(n,e=>e.east>=t.minE-1e-6,(e,n)=>Te(e,n,t.minE)),n=j(n,e=>e.east<=t.maxE+1e-6,(e,n)=>Te(e,n,t.maxE)),n=j(n,e=>e.north>=t.minN-1e-6,(e,n)=>Ee(e,n,t.minN)),n=j(n,e=>e.north<=t.maxN+1e-6,(e,n)=>Ee(e,n,t.maxN)),De(n)}function ke(e,t){return e.map((n,r)=>t?Ce(n,e[(r+1)%e.length],t):!1)}function Ae(e,t,n,r,i,a,o,s,c,l,u,d){if(!(e.extrudeM>.5)){u.push(0);return}let f=xe(e.ring);if(f.length<3){u.push(0);return}let p=ee(f.map(e=>k(e.lat,e.lon,t,n))),m=(e.holes??[]).map(e=>xe(e)).filter(e=>e.length>=3).map(e=>te(e.map(e=>k(e.lat,e.lon,t,n)))).filter(e=>e.length>=3);if(d&&(p=Oe(p,d),m=m.map(e=>Oe(e,d)).filter(e=>e.length>=3)),p.length<3){u.push(0);return}let h=ke(p,d),g=m.map(e=>ke(e,d));if(d){for(let e=0;e<p.length;e++)p[e]=we(p[e],d);for(let e of m)for(let t=0;t<e.length;t++)e[t]=we(e[t],d)}let _=Se(p),v=ie({plan:p,holes:m.length,heightM:e.extrudeM,roofShape:e.roofShape,roofHeight:e.roofHeight}),y=e.extrudeM-v.rise,b=v.rise>0?[p]:[p,...m],x=b.reduce((e,t)=>e+t.length,0),S=r.length/3,C=(t,n,l)=>{r.push(t,n,l),i.push(e.baseRawM),a.push(e.color.r,e.color.g,e.color.b),o.push(e.roof?.r??0,e.roof?.g??0,e.roof?.b??0),s.push(y,e.seedUnit,e.kind),c.push(_.x,_.y)};for(let e of b)for(let t of e)C(t.east,t.north,0);for(let e of b)for(let t of e)C(t.east,t.north,y);let w=-1;if(v.rise>0){w=r.length/3;let t=re(p);for(let n of p)C(t.east+(n.east-t.east)*v.cap,t.north+(n.north-t.north)*v.cap,e.extrudeM)}let ne=v.rise>0?[h]:[h,...g],T=0;for(let e=0;e<b.length;e++){let t=b[e].length,n=ne[e];for(let e=0;e<t;e++){if(n[e])continue;let r=(e+1)%t,i=S+T+e,a=S+T+r,o=S+x+T+e,s=S+x+T+r;l.push(i,a,o,a,s,o)}T+=t}if(w>=0){let e=p.length;for(let t=0;t<e;t++){let n=(t+1)%e,r=S+x+t,i=S+x+n,a=w+t,o=w+n;l.push(r,i,a,i,o,a)}for(let t=1;t<e-1;t++)l.push(w,w+t,w+t+1);for(let t=1;t<e-1;t++)l.push(S,S+t+1,S+t)}else{let e=de(p,m);for(let t=0;t<e.length;t+=3){let n=e[t],r=e[t+1],i=e[t+2];l.push(S+x+n,S+x+r,S+x+i),l.push(S+i,S+r,S+n)}}u.push(r.length/3-S)}function je(e,t,i,a=null){let o=[],c=[],l=[],u=[],d=[],f=[],p=[],m=[];for(let n of e)Ae(n,t,i,o,c,l,u,d,f,p,m,a);if(o.length===0)return null;let h=new s;return h.setAttribute(`position`,new r(o,3)),h.setAttribute(`aBase`,new r(c,1)),h.setAttribute(`aColor`,new r(l,3)),h.setAttribute(`aRoof`,new r(u,3)),h.setAttribute(`aFacade`,new r(d,3)),h.setAttribute(`aAxis`,new r(f,2)),h.setIndex(new n(p,1)),h.userData.roofCounts=m,h.computeBoundingSphere(),h.boundingSphere&&(h.boundingSphere.radius+=500),h}function Me(e,t){let n=e.getAttribute(`aRoof`),r=e.userData.roofCounts;if(!n||!r||!(`setXYZ`in n))return;let i=0;for(let e=0;e<r.length;e++){let a=r[e],o=t[e]?.roof;if(o&&a>0)for(let e=0;e<a;e++)n.setXYZ(i+e,o.r,o.g,o.b);i+=a}n.needsUpdate=!0}function Ne(e,t,n){let r=_(e,t,n),i=h(0,0,e,t,n),a=h(4096,4096,e,t,n),o=k(r.lat,i.lon,r.lat,r.lon),s=k(r.lat,a.lon,r.lat,r.lon),c=k(i.lat,r.lon,r.lat,r.lon),l=k(a.lat,r.lon,r.lat,r.lon);return{minE:o.east,maxE:s.east,minN:l.north,maxN:c.north}}function Pe(e,t,n){let r=t*O,i=n*O;d.getCartographicToPosition(r,i,0,ye),e.position.copy(ye),d.getEastNorthUpFrame(r,i,0,he),he.decompose(_e,ge,ve),e.quaternion.copy(ge)}var Fe=3.5,M=[2.55,3.15,3.85],N=[.11,.18,.28],Ie=[{r:.6,g:.58,b:.55},{r:.66,g:.66,b:.64},{r:.5,g:.56,b:.62}],Le=3.5,Re=6.5,ze=10.5;function P(e){return Math.min(.86,Math.max(.32,e))}function Be(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function F(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function Ve(e,t){let n=F((Number.isFinite(t)?t:0)*1.7+4.2),r=Be(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function He(e){return F(Number.isFinite(e)?e:0)}function Ue(e,t,n){let r=Ie[Ve(e,t)],i=F((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.04,o=r.g+i*.04,s=r.b+i*.03;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:P(a),g:P(o),b:P(s)}}function We(){return`
const float FLOOR_H = ${Fe.toFixed(2)};
const float BAY_BRICK = ${M[0].toFixed(2)};
const float BAY_CONCRETE = ${M[1].toFixed(2)};
const float BAY_GLASS = ${M[2].toFixed(2)};
const float LIT_BRICK = ${N[0].toFixed(2)};
const float LIT_CONCRETE = ${N[1].toFixed(2)};
const float LIT_GLASS = ${N[2].toFixed(2)};
const float CORNICE_PX = ${Le.toFixed(2)};
const float ROW_PX = ${Re.toFixed(2)};
const float PANE_PX = ${ze.toFixed(2)};
`}var I=new i(.42,.78,.28).normalize();function Ge(e,t,n){Number.isFinite(e+t+n)&&(I.set(e,t,n),I.lengthSq()<1e-8||I.normalize())}function Ke(){return I}var L={r:1.05,g:1.03,b:1},R={r:1.08,g:1.03,b:.96},qe=.4,Je=.82,Ye=1.18,Xe=.1,Ze=.74,Qe=1.26,$e=.64,z={r:1.04,g:1.05,b:1.08,add:.03},et=.48,tt=1.14,nt=.42,rt=1.2,B={r:.3,g:.5,b:.2};function it(){return`${L.r.toFixed(2)}, ${L.g.toFixed(2)}, ${L.b.toFixed(2)}`}function at(){return`${R.r.toFixed(2)}, ${R.g.toFixed(2)}, ${R.b.toFixed(2)}`}function ot(){return[`const float PHOTO_TAKE = ${$e.toFixed(2)};`,`const vec3 PHOTO_LIFT = vec3(${z.r.toFixed(2)}, ${z.g.toFixed(2)}, ${z.b.toFixed(2)});`,`const float PHOTO_ADD = ${z.add.toFixed(2)};`,`const float FACE_LO = ${et.toFixed(2)};`,`const float FACE_HI = ${tt.toFixed(2)};`,`const float SUN_KEEP_LO = ${nt.toFixed(2)};`,`const float SUN_KEEP_HI = ${rt.toFixed(2)};`,`const float BLOCK_WOBBLE = ${Xe.toFixed(2)};`,`const float BLOCK_MIN = ${Ze.toFixed(2)};`,`const float BLOCK_MAX = ${Qe.toFixed(2)};`,`const vec3 SHADE_LUMA = vec3(${B.r.toFixed(2)}, ${B.g.toFixed(2)}, ${B.b.toFixed(2)});`,`const float OVERVIEW_LO = ${8 .toFixed(2)};`,`const float OVERVIEW_HI = ${18 .toFixed(2)};`].join(`
`)}function st(){return new u({uniforms:{uSunDir:{value:new i().copy(Ke())},uHeightScale:{value:1},uFade:{value:1},uAim:{value:new e},uEdge0:{value:1e6},uEdge1:{value:1e6}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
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
${We()}
${ot()}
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
  // Far from the city a face is a pixel or two, so the normal is noise.
  // The block then takes one sun from its long wall.
  float metresPerPx = length(fwidth(vLocal.xy));
  float overview = smoothstep(OVERVIEW_LO, OVERVIEW_HI, metresPerPx);
  vec2 axis = vAxis;
  float axisLen = length(axis);
  axis = axisLen > 0.2 ? axis / axisLen : vec2(1.0, 0.0);
  vec2 sunH = vSunLocal.xy;
  float sunLen = length(sunH);
  sunH = sunLen > 0.05 ? sunH / sunLen : vec2(0.0, 1.0);
  float streetAlong = abs(dot(axis, sunH));
  float blockSun = mix(${Je.toFixed(2)}, ${Ye.toFixed(2)}, streetAlong);
  float wobble = (vFacade.y - 0.5) * BLOCK_WOBBLE;
  float factor = clamp(blockSun + wobble, BLOCK_MIN, BLOCK_MAX);
  float faceShade = mix(FACE_LO, FACE_HI, day);
  float shade = mix(faceShade, factor, overview);
  // Cool sky on the shade side, warm sun on the lit side.
  vec3 grade = mix(vec3(0.84, 0.91, 1.07), vec3(1.08, 1.02, 0.90), day);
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
  color *= mix(1.0, ${qe.toFixed(2)}, nightOnly);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), nightOnly);
  // A little sky fill on the shaded wall, so the dark face is open air
  // rather than a flat grey side of a box.
  color += vec3(0.035, 0.05, 0.075) * clamp(1.0 - day, 0.0, 1.0) * (1.0 - roof) * (1.0 - overview);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float kindT = kind * 0.5;
  float insetX = mix(0.30, 0.07, kindT);
  float insetLo = mix(0.24, 0.10, kindT);
  float insetHi = mix(0.22, 0.08, kindT);

  // Storey lines. A floor that is only a pixel or two stays a plain wall,
  // because a half-drawn grid is the speckle.
  float wallPx = max(fwidth(vExtrude), 1e-3);
  float floorPx = FLOOR_H / wallPx;
  float story = vExtrude / FLOOR_H;
  float sfw = max(fwidth(story), 1e-4);
  float sf = fract(story);
  float wallFace = (1.0 - roof) * (1.0 - smoothstep(0.2, 0.85, overview));
  float corniceW = clamp(1.45 / max(floorPx, 1.0), 0.035, 0.18);
  float cornice = 1.0 - smoothstep(corniceW, corniceW + sfw, min(sf, 1.0 - sf));
  cornice *= smoothstep(CORNICE_PX, CORNICE_PX + 1.2, floorPx) * wallFace;
  color *= mix(1.0, 0.74, cornice);
  float rowIn = smoothstep(0.32, 0.42, sf) * (1.0 - smoothstep(0.56, 0.68, sf));
  float rowAmt = smoothstep(ROW_PX, ROW_PX + 1.6, floorPx);
  rowAmt *= 1.0 - smoothstep(PANE_PX, PANE_PX + 2.0, floorPx);
  rowAmt *= wallFace;
  color = mix(color, color * vec3(0.64, 0.72, 0.82), rowIn * rowAmt);

  // Along-wall metres. The tangent is horizontal, so a roof (normal up) drops out.
  vec3 tangent = cross(vec3(0.0, 0.0, 1.0), nrm);
  float tLen = max(length(tangent), 1e-4);
  float along = dot(vLocal.xy, tangent.xy) / tLen + vFacade.y * bay;
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = fwidth(uv);
  float bayPx = bay / max(metresPerPx, 1e-3);
  // Individual panes only once a floor and a bay are both several pixels.
  float crisp = smoothstep(PANE_PX, PANE_PX + 2.0, floorPx);
  crisp *= smoothstep(4.5, 7.0, bayPx);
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

  // The cap is the wall colour, a touch lighter and warmer. A flat roof
  // keeps one sun (Tokyo's towers). A hip varies by which way it faces,
  // so neighbouring blocks do not merge into one carpet. The midpoint
  // stays near the picture; only the spread changes.
  float slope = 1.0 - smoothstep(0.68, 0.94, nrm.z);
  float facing = clamp((ndl - 0.2) * 1.8, 0.0, 1.0);
  float roofSpan = mix(0.58, 1.42, facing);
  float roofSun = mix(1.0, roofSpan, slope * (1.0 - overview));
  vec3 roofCol = color * vec3(${it()}) * roofSun;
  color = mix(color, roofCol, roof);
  // Parapet: a shadow under the coping, then a light stone lip. Measured
  // in pixels so a short block still has a crisp roof edge.
  float topPx = (vFacade.x - vExtrude) / wallPx;
  float lip = (1.0 - smoothstep(0.15, 1.4, topPx)) * (1.0 - roof);
  float capShadow =
    smoothstep(0.9, 1.6, topPx) * (1.0 - smoothstep(2.0, 3.0, topPx));
  capShadow *= (1.0 - roof);
  color *= mix(1.0, 0.68, capShadow);
  color += vec3(0.05, 0.055, 0.075) * lip;

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, mix(0.78, 1.0, overview), clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, mix(0.82, 1.0, overview), graze);
  // Up close, a short row still shares one extra sun so neighbours separate.
  // The city frame already has a face shade, so the extra sun stays off there.
  // The cap of a low block is a little warmer, stone in the picture rather than a cool sheet.
  float low = 1.0 - smoothstep(26.0, 48.0, vFacade.x);
  float close = smoothstep(ROW_PX, ROW_PX + 2.0, floorPx);
  color *= mix(1.0, factor, low * close);
  float cap = smoothstep(0.72, 0.96, vExtrude / max(vFacade.x, 0.5));
  color *= mix(vec3(1.0), vec3(${at()}), cap * low);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`})}var ct=6371e3;function lt(e,t){let n=Number.isFinite(e)?e:0,r=Number.isFinite(t)?Math.max(0,Math.min(22,Math.round(t))):14,i=Math.cos(n*Math.PI/180);return 2*Math.PI*ct*Math.min(1,Math.max(.2,Math.abs(i)))/2**r}function ut(e,t=14,n=1){return((Number.isFinite(n)?Math.max(0,n):1)+.5)*lt(e,t)}var dt=.5,ft=.97;function pt(e,t=14,n=1){let r=ut(e,t,n);return{start:r*dt,end:r*ft,half:r}}var mt={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function ht(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function gt(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?mt[t]||ht(t):null}var _t=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile`;function vt(e,t,n){return`${_t}/${e}/${n}/${t}`}function yt(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o;return{x:(s-n)*a,y:(l-r)*a}}function bt(e){if(e.length===0)return null;let t=e.length,n=e[0],r=e[e.length-1];t>1&&n.lat===r.lat&&n.lon===r.lon&&--t;let i=0,a=0,o=0;for(let n=0;n<t;n++){let t=e[n];Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&(i+=t.lat,a+=t.lon,o++)}return o===0?null:{lat:i/o,lon:a/o}}function xt(e,t,n){return n>.28&&n>e+.08&&n>t+.04}function St(e,t,n){return e<.05&&t<.05&&n<.05||e*.3+t*.5+n*.2<.16}function Ct(e,t,n,r,i){if(e.width<2||e.height<2)return null;let a=bt(t);if(!a)return null;let o=yt(a.lat,a.lon,n,r,i,e.width),s=yt(a.lat,a.lon,n,r,i,e.height),c=Math.round(o.x),l=Math.round(s.y);if(c<0||l<0||c>=e.width||l>=e.height)return null;let u=0,d=0,f=0,p=0,m=0,h=0,g=0;for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let r=c+n,i=l+t;if(r<0||i<0||r>=e.width||i>=e.height)continue;let a=(i*e.width+r)*4,o=e.data[a]/255,s=e.data[a+1]/255,_=e.data[a+2]/255;g++,xt(o,s,_)?m++:St(o,s,_)?h++:(u+=o,d+=s,f+=_,p++)}return g===0||p<5||m>g*.5||h>g*.6?null:{r:u/p,g:d/p,b:f/p}}function V(e,t,n,r,i){for(let a of e)a.roof=Ct(t,a.ring,n,r,i)}function wt(e){let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});if(!n)return{width:0,height:0,data:new Uint8ClampedArray};n.drawImage(e,0,0);let r=n.getImageData(0,0,e.width,e.height);return{width:r.width,height:r.height,data:r.data}}var Tt=`vec3(0.03, 0.04, 0.12)`;function Et(){let e=new u({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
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
  vec3 factor = mix(vec3(1.0), ${Tt}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new a(new c(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}var Dt={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function Ot(e,t){return t===`tunnel`||typeof e!=`string`?null:Dt[e]??null}function kt(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function At(e,t,n){let r=kt(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var H=Math.PI/180,jt=6371e3;function Mt(e,t,n,r){let i=(e-n)*H*jt;return{east:(t-r)*H*jt*Math.cos(n*H),north:i}}function Nt(e,t,i){let a=[],o=[],c=[],l=[],u=[],d=[];for(let n of e){if(n.points.length<2)continue;let e=n.points[0].glow,r=At(n.points.map(e=>{let n=Mt(e.lat,e.lon,t,i);return{east:n.east,north:n.north,base:e.base}}),e.halfWidth,e.gain);if(!r)continue;let s=a.length/3;for(let e of r.verts)a.push(e.east,e.north,0),o.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of r.indices)d.push(e+s)}if(a.length===0)return null;let f=new s;return f.setAttribute(`position`,new r(a,3)),f.setAttribute(`aBase`,new r(o,1)),f.setAttribute(`aSide`,new r(c,1)),f.setAttribute(`aGain`,new r(l,1)),f.setAttribute(`aAlong`,new r(u,1)),f.setIndex(new n(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function Pt(){return new u({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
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
`})}var Ft=127,It=16384,Lt=8e6;function Rt(e,t,n){let r=0;for(let t=0;t<e;t++)r+=(1<<t)*(1<<t);let i=0,a=1<<e,o=a>>1;for(;o>0;){let e=+((t&o)>0),r=+((n&o)>0);i+=o*o*(3*e^r),[t,n]=zt(a,t,n,e,r),o>>=1}return r+i}function zt(e,t,n,r,i){return i===0?(r===1&&(t=e-1-t,n=e-1-n),[n,t]):[t,n]}function U(e,t){let n=0,r=0,i=t;for(;i<e.length&&r<=56;){let t=e[i];if(i+=1,n+=(t&127)*2**r,!(t&128))return{value:n,index:i};r+=7}throw Error(`Bad PMTiles number`)}function Bt(e){let t=0,n=U(e,t);t=n.index;let r=n.value,i=[],a=0;for(let n=0;n<r;n++){let n=U(e,t);t=n.index,a+=n.value,i.push(a)}let o=[];for(let n=0;n<r;n++){let n=U(e,t);t=n.index,o.push(n.value)}let s=[];for(let n=0;n<r;n++){let n=U(e,t);t=n.index,s.push(n.value)}let c=[];for(let n=0;n<r;n++){let r=U(e,t);t=r.index;let a=r.value===0&&n>0?c[n-1].offset+c[n-1].length:r.value-1;c.push({tileId:i[n],runLength:o[n],length:s[n],offset:a})}return c}function Vt(e,t){let n=0,r=e.length-1,i=null;for(;n<=r;){let a=n+r>>1,o=e[a];o.tileId<=t?(i=o,n=a+1):r=a-1}return i&&(i.runLength===0||t<i.tileId+i.runLength)?i:null}function Ht(e){if(e.length<Ft)throw Error(`Short PMTiles header`);if(String.fromCharCode(e[0],e[1],e[2],e[3],e[4],e[5],e[6])!==`PMTiles`||e[7]!==3)throw Error(`Not a PMTiles v3 archive`);let t=new DataView(e.buffer,e.byteOffset,e.byteLength);return{rootOffset:Number(t.getBigUint64(8,!0)),rootLength:Number(t.getBigUint64(16,!0)),leafOffset:Number(t.getBigUint64(40,!0)),tileOffset:Number(t.getBigUint64(56,!0)),internalCompression:e[97],tileCompression:e[98],minZoom:e[100],maxZoom:e[101]}}async function W(e,t){if(t===0||t===1)return e;if(t!==2)throw Error(`Unsupported PMTiles compression`);let n=new Uint8Array(e),r=new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`));return new Uint8Array(await new Response(r).arrayBuffer())}async function G(e,t,n){if(!(n>0)||n>Lt)throw Error(`PMTiles range`);let r=t+n-1,i=await fetch(e,{headers:{Range:`bytes=${t}-${r}`},cache:`force-cache`});if(i.status!==206)throw await i.body?.cancel(),Error(`PMTiles range was not partial`);let a=new Uint8Array(await i.arrayBuffer());if(a.byteLength!==n)throw Error(`PMTiles range length`);return a}var Ut=class{url;header=null;root=null;opening=null;leaves=new Map;constructor(e){this.url=e}async ready(){this.root&&this.header||(this.opening||=this.loadHeader().finally(()=>{this.opening=null}),await this.opening)}async loadHeader(){let e=await G(this.url,0,It),t=Ht(e),n=t.rootOffset+t.rootLength;if(n>e.length)throw Error(`PMTiles root does not fit`);let r=await W(e.subarray(t.rootOffset,n),t.internalCompression);this.header=t,this.root=Bt(r)}async getTile(e,t,n){await this.ready();let r=this.header,i=this.root;if(!r||!i||e<r.minZoom||e>r.maxZoom)return null;let a=Rt(e,t,n),o=Vt(i,a);return!o||o.runLength===0&&(o=Vt(await this.leaf(o.offset,o.length),a),!o||o.runLength===0)?null:W(await G(this.url,r.tileOffset+o.offset,o.length),r.tileCompression)}leaf(e,t){let n=this.leaves.get(e);if(n)return n;let r=(async()=>{let n=this.header;if(!n)throw Error(`PMTiles header`);return Bt(await W(await G(this.url,n.leafOffset+e,t),n.internalCompression))})();return this.leaves.set(e,r),r}},Wt=`https://stac.overturemaps.org/catalog.json`,Gt=`https://tiles.overturemaps.org`,Kt=`2026-11-18.0`,qt=/^\d{4}-\d{2}-\d{2}\.\d+$/;function Jt(e){return qt.test(e)?`${Gt}/${e}/buildings.pmtiles`:null}async function Yt(){let e=await fetch(Wt,{cache:`force-cache`});if(!e.ok)return null;let t=await e.json();return typeof t.latest==`string`?t.latest:null}async function Xt(){let e=[];try{let t=await Yt();t&&e.push(t)}catch{}e.includes(Kt)||e.push(Kt);for(let t of e){let e=Jt(t);if(e)try{let t=new Ut(e);return await t.ready(),t}catch{}}return null}function Zt(e){if(!e)return 12;let t=K(e.render_height);if(t!=null)return q(t);let n=K(e.height);if(n!=null)return q(n);let r=K(e.num_floors)??K(e[`building:levels`]);return r==null?12:q(r*3.2)}function Qt(e){return e?K(e.render_height)!=null||K(e.height)!=null||K(e.num_floors)!=null||K(e[`building:levels`])!=null:!1}function $t(e){if(!e)return!1;let t=e.hide_3d;return t===!0||t===1||t===`true`||t===`1`}function en(e){if(!e)return 0;let t=K(e.render_min_height);if(t!=null)return Math.max(0,t);let n=K(e.min_height);return n==null?0:Math.max(0,n)}function K(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function q(e){return Math.min(420,Math.max(2,e))}var tn=new Set([`roof`,`hut`,`garage`,`shed`,`carport`,`canopy`]);function nn(e){if(typeof e!=`string`)return!0;let t=e.trim().toLowerCase();return!t||!tn.has(t)}function rn(e){let t=Math.sin((Number.isFinite(e)?e:0)*127.1+311.7)*43758.5453;return t-Math.floor(t)}function an(e,t){if(!Number.isFinite(e)||e<80||e>8e3)return null;let n=rn(t),r;r=e<180?n<.55?3:4:e<700?n<.45?5:6:e<2e3?5+Math.floor(n*3):4+Math.floor(n*2);let i=(n-.5)*1.4,a=r*3.2+i;return Math.round(q(a)*10)/10}function on(e){if(!(e>0)||!Number.isFinite(e))return 0;let t=Math.min(420,e);if(t>=100)return Math.round(t*10)/10;let n=2.1-t/100*1.1;return Math.round(Math.min(420,t*n)*10)/10}function sn(e,t){if(!(e>0)||!Number.isFinite(e))return 0;if(!Number.isFinite(t)||t>=14)return e;let n=Math.max(16,t*2.8);return Math.min(e,Math.round(n*10)/10)}var cn=28;function ln(e,t,n,r,i=0){let a=t&&Number.isFinite(i)&&i>0?i:0,o=t&&Number.isFinite(e)&&e>0?e:an(n,r)??0;if(!(o>0))return 0;let s=Math.round(Math.min(420,o)*10)/10;return a>0||s>=cn?s:on(o)}var J=111320;function Y(e){if(e.length<3)return 0;let t=e[0].lat*Math.PI/180,n=J*Math.cos(t),r=0;for(let t=0;t<e.length;t++){let i=e[t],a=e[(t+1)%e.length];r+=i.lon*n*(a.lat*J)-a.lon*n*(i.lat*J)}return r/2}function un(e){return e===!0||e===1||e===`true`||e===`1`}function dn(e){let t=e??{},n=typeof t.id==`string`?t.id:null,r=typeof t.building_id==`string`?t.building_id:null,i=typeof t.roof_shape==`string`?t.roof_shape:null,a=typeof t.roof_height==`number`&&Number.isFinite(t.roof_height)?t.roof_height:null;return{skip:un(t.is_underground),hasParts:un(t.has_parts),id:n,parentId:r,height:Zt(t),known:Qt(t),minH:en(t),roofShape:i,roofHeight:a,colour:t.facade_color??t.colour??t.color}}function fn(e,t,n){return e&&t!=null&&n.has(t)}function pn(e){let t=e.filter(e=>e.length>=3&&Math.abs(Y(e))>=1),n=[],r=[];for(let e of t){let i=Math.abs(Y(e)),a=e[0],o=!1;for(let n of t)if(n!==e&&!(Math.abs(Y(n))<=i)&&X(a,n)){o=!0;break}o?r.push(e.slice()):n.push(e.slice())}if(n.length===0)return[];let i=n.map(e=>({outer:e,holes:[]}));for(let e of r){let t=e[0],n=-1,r=1/0;for(let e=0;e<i.length;e++){let a=Math.abs(Y(i[e].outer));a>=r||X(t,i[e].outer)&&(n=e,r=a)}n>=0&&i[n].holes.push(e)}return i}function X(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.lat>e.lat==o.lat>e.lat)continue;let s=(o.lon-a.lon)*(e.lat-a.lat)/(o.lat-a.lat)+a.lon;e.lon<s&&(n=!n)}return n}function mn(e){let t=Math.abs(Y(e.outer));for(let n of e.holes)t-=Math.abs(Y(n));return t}function hn(e){let t=e.outer;if(t.length===0)return 0;let n=1/0,r=-1/0,i=1/0,a=-1/0;for(let e of t)e.lat<n&&(n=e.lat),e.lat>r&&(r=e.lat),e.lon<i&&(i=e.lon),e.lon>a&&(a=e.lon);let o=(n+r)/2*Math.PI/180,s=Math.abs(r-n)*J,c=Math.abs(a-i)*J*Math.cos(o);if(!Number.isFinite(s)||!Number.isFinite(c))return 0;let l=Math.min(s,c),u=Math.max(s,c),d=Math.abs(Y(t)),f=u>1?d/u:l;return Number.isFinite(f)?Math.min(l,f):l}function gn(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o-n,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o-r,u=Math.min(a-1,Math.max(0,Math.floor(s*a)));return Math.min(a-1,Math.max(0,Math.floor(l*a)))*a+u}function _n(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e.outer)a.lat<t&&(t=a.lat),a.lat>n&&(n=a.lat),a.lon<r&&(r=a.lon),a.lon>i&&(i=a.lon);return{minLat:t,maxLat:n,minLon:r,maxLon:i}}function vn(e,t){return e.minLat<=t.maxLat&&e.maxLat>=t.minLat&&e.minLon<=t.maxLon&&e.maxLon>=t.minLon}function yn(e){let t=0,n=0;if(e.length===0)return{lat:0,lon:0};for(let r of e)t+=r.lat,n+=r.lon;return{lat:t/e.length,lon:n/e.length}}function bn(e,t){if(!X(t,e.outer))return!1;for(let n of e.holes)if(X(t,n))return!1;return!0}var Z=.003;function xn(e){let t=Math.floor(e.minLon/Z),n=Math.floor(e.maxLon/Z),r=Math.floor(e.minLat/Z),i=Math.floor(e.maxLat/Z),a=[];if((n-t+1)*(i-r+1)>64)return a;for(let e=t;e<=n;e++)for(let t=r;t<=i;t++)a.push(`${e}:${t}`);return a}function Sn(e){let t=[],n=new Map;for(let r of e){if(!r.known)continue;let e=_n(r.shell),i=t.length;t.push({item:r,box:e,probe:yn(r.shell.outer)});for(let t of xn(e)){let e=n.get(t);e?e.push(i):n.set(t,[i])}}let r=[];for(let i of e){if(i.known){r.push(i);continue}let e=_n(i.shell),a=yn(i.shell.outer),o=new Set,s=!1;for(let r of xn(e)){let c=n.get(r);if(c){for(let n of c){if(o.has(n))continue;o.add(n);let r=t[n];if(vn(e,r.box)&&(bn(r.item.shell,a)||bn(i.shell,r.probe))){s=!0;break}}if(s)break}}s||r.push(i)}return r}function Cn(e,t,n,r,i,a,o){let s=Number.isFinite(n)?Math.max(0,Math.floor(n)):0,c=Number.isFinite(r)?Math.max(0,Math.floor(r)):0,l=wn(e,s,i,a,o),u=s-l.length;if(u<=0)return l;let d=wn(t,Math.min(u,c),i,a,o);return l.concat(d)}function wn(e,t,n,r,i){if(e.length<=t)return e.slice();let a=Array.from({length:i},()=>[]);for(let t of e){let e=n(t);(!Number.isFinite(e)||e<0||e>=i)&&(e=0),a[e].push(t)}for(let e of a)e.sort((e,t)=>r(t)-r(e));let o=[],s=0;for(;o.length<t;){let e=!1;for(let n of a){let r=n[s];if(r&&(o.push(r),e=!0,o.length>=t))break}if(!e)break;s+=1}return o}var Tn=2400,En=8,Dn=16,On=4e3;async function kn(e,t,n,r,i,a=()=>Promise.resolve()){let[{VectorTile:o},{default:s}]=await Promise.all([f(()=>import(`./vector-tile-Dz4c_bud.js`),[]),f(()=>import(`./pbf-CuBy8heg.js`),[])]),c=new o(new s(new Uint8Array(e))),l=i===`openfreemap`?jn(c,t,n,r):[];return{parts:await An(c,t,n,r,i,a),roads:l}}async function An(e,t,n,r,i,a){let o=i===`overture`?[`building`,`building_part`]:[`building`],s=[],c=0;for(let t of o){let n=e.layers[t];if(n)for(let e=0;e<n.length;e++){c+=1,c%500==0&&await a();let r=n.feature(e);if(r.type!==3)continue;let o=r.properties;i===`openfreemap`&&$t(o)||s.push({feature:r,props:o,part:t===`building_part`})}}let l=new Set;if(i===`overture`)for(let e of s){if(!e.part)continue;let t=dn(e.props).parentId;t&&l.add(t)}let u=[],d=[];c=0;for(let o of s){c+=1,c%500==0&&await a();let s=dn(o.props);if(s.skip||i===`overture`&&!o.part&&fn(s.hasParts,s.id,l)||!s.known&&!nn(o.props.class))continue;let f=o.part?`building_part`:`building`,p=e.layers[f]?.extent||4096,m=o.feature.loadGeometry().map(e=>e.map(e=>h(e.x,e.y,t,n,r,p)));for(let e of pn(m)){let t=mn(e);if(t<Dn)continue;let n=0;for(let t of e.outer)n+=t.lat*1e3+t.lon;let r=s.known?Math.max(0,s.minH):0,i=hn(e),a=ln(s.height,s.known,t,n,r),o=sn(a-r,i);if(a=Math.round((r+o)*10)/10,!(a-r>.5))continue;let c={shell:e,known:s.known,ring:e.outer,holes:e.holes,top:a,minH:r,seed:n,colour:s.colour,roofShape:s.roofShape,roofHeight:s.roofHeight};s.known?u.push(c):d.push(c)}}let f=Sn([...u,...d]);return Cn(f.filter(e=>e.known),f.filter(e=>!e.known),Tn,800,e=>{let i=e.ring[0];return i?gn(i.lat,i.lon,t,n,r,En):0},e=>e.top,64)}function jn(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=Ot(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>h(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>On||(s.push(e),c+=e.points.length);return s}var Q=14,Mn=2,Nn=25,Pn=640;function $(){return new Promise(e=>{setTimeout(e,0)})}function Fn(e,t,n){let r=e.split(`/`),i=Number(r[1]),a=Number(r[2]),o=(Number.isFinite(i)?i:0)-t,s=(Number.isFinite(a)?a:0)-n;return o*o+s*s}var In=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;shadeChain=Promise.resolve();archivePromise=null;material=st();streetsMaterial=Pt();nightGround;nightGroundMaterial;visible=!1;constructor(e,n,r){this.parent=e,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new t,this.root.name=`osm-buildings`,e.add(this.root),this.root.visible=!1;let i=Et();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(Ke());let r=pt(e.lat,Q,Mn);this.material.uniforms.uEdge0.value=r.start,this.material.uniforms.uEdge1.value=r.end;let[i,a]=m(e.lat,e.lon,Q),o=new Set;for(let e=-2;e<=Mn;e++)for(let t=-2;t<=Mn;t++)o.add(g(Q,i+e,a+t));for(let e of this.tiles.keys())o.has(e)||this.dropTile(e);for(let e of this.pending.keys())o.has(e)||this.pending.delete(e);let s=[...o].sort((e,t)=>Fn(e,i,a)-Fn(t,i,a));for(let e of s)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=Nn)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.tickFades(),this.syncTileFade(e.lat,e.lon),this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(){this.streetsMaterial.uniforms.uNight.value=0;for(let e of this.tiles.values())e.streets&&(e.streets.visible=!1);this.nightGround.visible=!1}dropTile(e){let t=this.tiles.get(e);if(t){if(t.mesh){t.mesh.geometry.dispose();let e=t.mesh.material;e!==this.material&&!Array.isArray(e)&&e.dispose(),this.root.remove(t.mesh)}t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e)}}buildingsArchive(){return this.archivePromise||=Xt().catch(()=>null),this.archivePromise}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=this.loadShade(t,n,r),a=await this.fetchFootprints(t,n,r);if(!a||!this.visible||(await $(),!this.visible))return;let o=await this.readOrFallback(a,n,r,t);if(!o||!this.visible)return;let s=await Promise.race([i,$().then(()=>null)]);s&&V(o.parts,s,n,r,t),this.pending.set(e,o),this.materialize(e),s||this.applyShadeLater(e,n,r,t,i)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,i]=e.split(`/`).map(Number),o=_(r,i,n),s=this.terrainHeightScale(),c=v(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=v(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=b(e.top,e.minH);r>.5&&l.push({ring:e.ring,holes:e.holes,extrudeM:r,baseRawM:y(t,e.minH),color:Ue(e.top,e.seed,gt(e.colour)),kind:Ve(e.top,e.seed),seedUnit:He(e.seed),roofShape:e.roofShape,roofHeight:e.roofHeight,roof:e.roof??null})}let u=je(l,o.lat,o.lon,Ne(r,i,n)),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null,p=null;if(u){let e=this.materialForMesh(),t=r+i&1;e.polygonOffsetFactor=-2-t,e.polygonOffsetUnits=-2-t*4,p=e.uniforms.uFade,f=new a(u,e),f.frustumCulled=!0,f.layers.enable(1),Pe(f,o.lat,o.lon),this.root.add(f)}this.tiles.set(e,{mesh:f,streets:d,key:e,fade:p,born:null,parts:l,origin:o,tx:r,ty:i}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}materialForMesh(){let t=this.material.clone();return t.uniforms.uSunDir=this.material.uniforms.uSunDir,t.uniforms.uHeightScale=this.material.uniforms.uHeightScale,t.uniforms.uEdge0=this.material.uniforms.uEdge0,t.uniforms.uEdge1=this.material.uniforms.uEdge1,t.uniforms.uFade={value:0},t.uniforms.uAim={value:new e},t.transparent=!1,t.depthWrite=!0,t}applyShadeLater(e,t,n,r,i){i.then(i=>{if(!i)return;let a=this.pending.get(e);if(a){V(a.parts,i,t,n,r);return}let o=this.tiles.get(e);o?.mesh&&o.parts.length!==0&&(V(o.parts,i,t,n,r),Me(o.mesh.geometry,o.parts))})}loadShade(e,t,n){let r=this.shadeChain.then(async()=>{await $();try{let r=await fetch(vt(e,t,n),{cache:`force-cache`});if(!r.ok)return null;let i=await r.blob(),a=await createImageBitmap(i);try{return wt(a)}finally{a.close()}}catch{return null}});return this.shadeChain=r.then(()=>void 0,()=>void 0),r}tickFades(){if(!this.visible)return;let e=performance.now();for(let t of this.tiles.values()){if(!t.fade||t.fade.value>=1||!t.mesh)continue;t.born??=e;let n=Math.min(1,(e-t.born)/Pn),r=n*n*(3-2*n);t.fade.value=r}}syncTileFade(t,n){let r=Math.PI/180;for(let i of this.tiles.values()){if(!i.mesh)continue;let a=i.mesh.material;if(!(a instanceof u))continue;let o=a.uniforms.uAim?.value;if(o instanceof e){let e=(t-i.origin.lat)*r*6371e3,a=(n-i.origin.lon)*r*6371e3*Math.cos(i.origin.lat*r);o.set(a,e)}(a.transparent||!a.depthWrite)&&(a.transparent=!1,a.depthWrite=!0,a.needsUpdate=!0)}}buildStreets(e,t,n,r){if(e.length===0)return null;let i=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=v(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&i.push({points:e})}let o=Nt(i,t.lat,t.lon);if(!o)return null;let s=new a(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,Pe(s,t.lat,t.lon),this.root.add(s),s}async fetchFootprints(e,t,n){let r=await this.buildingsArchive();if(r)try{let i=await r.getTile(e,t,n);if(i){let e=new Uint8Array(i.byteLength);return e.set(i),{bytes:e.buffer,source:`overture`}}}catch{}let i=await this.fetchOpenFreeMap(e,t,n);return i?{bytes:i,source:`openfreemap`}:null}async readOrFallback(e,t,n,r){try{return await kn(e.bytes,t,n,r,e.source,$)}catch{if(e.source!==`overture`)return null}let i=await this.fetchOpenFreeMap(r,t,n);return i?kn(i,t,n,r,`openfreemap`,$):null}async fetchOpenFreeMap(e,t,n){try{let r=await fetch(`https://tiles.openfreemap.org/planet/latest/${e}/${t}/${n}.pbf`);return r.ok?await r.arrayBuffer():null}catch{return null}}};export{g as a,m as i,Ge as n,h as r,In as t};