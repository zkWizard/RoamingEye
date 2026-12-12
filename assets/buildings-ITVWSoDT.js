import{E as e,Rt as t,S as n,Vt as r,X as i,Y as a,c as o,d as s,ht as c,wt as l}from"./three-DX2GE8Oc.js";import{a as u}from"./terrain-DZAhFgLv.js";import{t as d}from"./preload-helper-DdBB-4Xk.js";var f=4096;function p(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function m(e,t,n,r,i,a=f){let o=a>0?a:f,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function h(e,t,n){return`${e}/${t}/${n}`}function g(e,t,n,r=f){return m(r/2,r/2,e,t,n,r)}function _(e){if(!e)return 12;let t=y(e.render_height);if(t!=null)return b(t);let n=y(e.height);if(n!=null)return b(n);let r=y(e[`building:levels`]);return r==null?12:b(r*3.2)}function v(e){if(!e)return 0;let t=y(e.render_min_height);if(t!=null)return Math.max(0,t);let n=y(e.min_height);return n==null?0:Math.max(0,n)}function y(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function b(e){return Math.min(420,Math.max(2,e))}function x(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function S(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function C(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function ee(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function te(e){return ee(e)>=0?e:[...e].reverse()}var w=Math.PI/180,T=6371e3,E=40,D=new a,O=new c,k=new r,A=new r,j=new r;function ne(e,t,n,r){let i=(e-n)*w*T;return{east:(t-r)*w*T*Math.cos(n*w),north:i}}function re(e){if(e.length<=E)return e;let t=Math.ceil(e.length/E),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function ie(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),re(t)}function ae(e,r,i){let a=[],s=[],c=[],l=[],u=[];for(let t of e){if(!(t.extrudeM>.5))continue;let e=ie(t.ring);if(e.length<3)continue;let n=te(e.map(e=>ne(e.lat,e.lon,r,i)));if(n.length<3)continue;let o=u.length===0?0:a.length/3,d=n.length,f=t.extrudeM,p=(e,n,r)=>{a.push(e,n,r),s.push(t.baseRawM),c.push(t.color.r,t.color.g,t.color.b),l.push(f,t.seedUnit,t.kind)};for(let e of n)p(e.east,e.north,0);for(let e of n)p(e.east,e.north,f);for(let e=0;e<d;e++){let t=(e+1)%d,n=o+e,r=o+t,i=o+d+e,a=o+d+t;u.push(n,r,i,r,a,i)}for(let e=1;e<d-1;e++)u.push(o+d,o+d+e,o+d+e+1);for(let e=1;e<d-1;e++)u.push(o,o+e+1,o+e)}if(a.length===0)return null;let d=new o;return d.setAttribute(`position`,new n(a,3)),d.setAttribute(`aBase`,new n(s,1)),d.setAttribute(`aColor`,new n(c,3)),d.setAttribute(`aFacade`,new n(l,3)),d.setIndex(new t(u,1)),d.computeBoundingSphere(),d.boundingSphere&&(d.boundingSphere.radius+=500),d}function M(e,t,n){let r=t*w,i=n*w;u.getCartographicToPosition(r,i,0,j),e.position.copy(j),u.getEastNorthUpFrame(r,i,0,D),D.decompose(k,O,A),e.quaternion.copy(O)}var N=3.5,P=[2.55,3.15,3.85],F=[.11,.18,.28],I=[{r:.67,g:.48,b:.42},{r:.68,g:.67,b:.64},{r:.48,g:.55,b:.63}];function L(e){return Math.min(.86,Math.max(.32,e))}function R(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function z(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function B(e,t){let n=z((Number.isFinite(t)?t:0)*1.7+4.2),r=R(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function V(e){return z(Number.isFinite(e)?e:0)}function H(e,t,n){let r=I[B(e,t)],i=z((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.05,o=r.g+i*.025,s=r.b-i*.02;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:L(a),g:L(o),b:L(s)}}function U(){return`
const float FLOOR_H = ${N.toFixed(2)};
const float BAY_BRICK = ${P[0].toFixed(2)};
const float BAY_CONCRETE = ${P[1].toFixed(2)};
const float BAY_GLASS = ${P[2].toFixed(2)};
const float LIT_BRICK = ${F[0].toFixed(2)};
const float LIT_CONCRETE = ${F[1].toFixed(2)};
const float LIT_GLASS = ${F[2].toFixed(2)};
`}var W=new r(.42,.78,.28).normalize();function G(e,t,n){Number.isFinite(e+t+n)&&(W.set(e,t,n),W.lengthSq()<1e-8||W.normalize())}function K(){return W}function q(){return new l({uniforms:{uSunDir:{value:new r().copy(K())},uHeightScale:{value:1}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aFacade;
varying vec3 vColor;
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
  vFacade = aFacade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
uniform vec3 uSunDir;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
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
  // Wrap so a wall facing away from the sun still has a tone, and the lit face
  // stays clearly lighter. That is what makes a block read as solid.
  float day = clamp(ndl * 0.75 + 0.22, 0.0, 1.0);
  float shade = mix(0.32, 1.16, day);
  vec3 grade = mix(vec3(0.90, 0.94, 1.04), vec3(1.08, 1.02, 0.92), day);
  float roof = smoothstep(0.70, 0.96, nrm.z);
  // Darken the foot of the wall, then a little more in the last couple of metres.
  float ao = mix(0.46, 1.0, smoothstep(0.0, 28.0, vExtrude));
  ao *= mix(0.72, 1.0, smoothstep(0.0, 3.0, vExtrude));
  vec3 color = vColor * shade * grade * ao;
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

  vec3 roofCol = min(color * vec3(1.18, 1.17, 1.14) + vec3(0.05), vec3(0.98));
  roofCol = mix(roofCol, vec3(dot(roofCol, vec3(0.333))), 0.15);
  color = mix(color, roofCol, roof);

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, 0.48, clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, 0.74, graze);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`})}var J={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function oe(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function se(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?J[t]||oe(t):null}var ce=-.1,le=.14;function Y(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}function ue(e,t,n,r,i){if(!Number.isFinite(e+t+n+r+i))return 1;let a=(90-e)*Math.PI/180,o=(t+180)*Math.PI/180,s=-Math.sin(a)*Math.cos(o),c=Math.cos(a),l=Math.sin(a)*Math.sin(o);return s*n+c*r+l*i}function de(e){return Number.isFinite(e)?1-Y(ce,le,e):0}function fe(e,t){return!(e>0)||!(t>=5)?0:(1-Y(140,200,e))*Y(5,14,t)}function pe(e,t,n,r,i,a,o){let s=fe(a,o);return s<=0?0:de(ue(e,t,n,r,i))*s}function me(e){return e>0?Y(.45,.95,e):0}var he=`vec3(0.03, 0.04, 0.12)`;function ge(){let e=new l({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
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
  vec3 factor = mix(vec3(1.0), ${he}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new i(new s(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}function _e(e,t){let n=Math.max(0,e)*Math.max(1,t)*10;return Math.min(4e4,Math.max(8e3,n))}function ve(e,t,n,r){e.scale.set(r,r,1),M(e,t,n)}var ye={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function be(e,t){return t===`tunnel`||typeof e!=`string`?null:ye[e]??null}function xe(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function Se(e,t,n){let r=xe(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var X=Math.PI/180,Z=6371e3;function Ce(e,t,n,r){let i=(e-n)*X*Z;return{east:(t-r)*X*Z*Math.cos(n*X),north:i}}function we(e,r,i){let a=[],s=[],c=[],l=[],u=[],d=[];for(let t of e){if(t.points.length<2)continue;let e=t.points[0].glow,n=Se(t.points.map(e=>{let t=Ce(e.lat,e.lon,r,i);return{east:t.east,north:t.north,base:e.base}}),e.halfWidth,e.gain);if(!n)continue;let o=a.length/3;for(let e of n.verts)a.push(e.east,e.north,0),s.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of n.indices)d.push(e+o)}if(a.length===0)return null;let f=new o;return f.setAttribute(`position`,new n(a,3)),f.setAttribute(`aBase`,new n(s,1)),f.setAttribute(`aSide`,new n(c,1)),f.setAttribute(`aGain`,new n(l,1)),f.setAttribute(`aAlong`,new n(u,1)),f.setIndex(new t(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function Q(){return new l({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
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
`})}var $=14,Te=9,Ee=1800,De=4e3,Oe=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;material=q();streetsMaterial=Q();nightGround;nightGroundMaterial;visible=!1;constructor(t,n,r){this.parent=t,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new e,this.root.name=`osm-buildings`,t.add(this.root),this.root.visible=!1;let i=ge();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(e),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(K());let[r,i]=p(e.lat,e.lon,$),a=new Set;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++)a.add(h($,r+e,i+t));for(let e of this.tiles.keys())a.has(e)||this.dropTile(e);for(let e of this.pending.keys())a.has(e)||this.pending.delete(e);for(let e of a)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=Te)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(e){let t=K(),n=pe(e.lat,e.lon,t.x,t.y,t.z,e.obliqueMpp,e.pitchDeg),r=me(n);this.streetsMaterial.uniforms.uNight.value=r;let i=r>.02;for(let e of this.tiles.values())e.streets&&(e.streets.visible=i);let a=n>.02;if(this.nightGround.visible=a,!a)return;let o=this.sampleElevation(e.lat,e.lon);this.nightGroundMaterial.uniforms.uBase.value=o??0,this.nightGroundMaterial.uniforms.uHeightScale.value=this.terrainHeightScale(),this.nightGroundMaterial.uniforms.uNight.value=n,ve(this.nightGround,e.lat,e.lon,_e(e.obliqueMpp,e.viewportHeightPx))}dropTile(e){let t=this.tiles.get(e);t&&(t.mesh&&(t.mesh.geometry.dispose(),this.root.remove(t.mesh)),t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e))}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=`https://tiles.openfreemap.org/planet/latest/${t}/${n}/${r}.pbf`,a=await fetch(i,{cache:`force-cache`});if(!a.ok)return;let o=await a.arrayBuffer();if(o.byteLength===0||!this.visible)return;let s=await this.parseTile(o,n,r,t);if(!this.visible)return;this.pending.set(e,s),this.materialize(e)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,a]=e.split(`/`).map(Number),o=g(r,a,n),s=this.terrainHeightScale(),c=x(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=x(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=C(e.top,e.minH);r>.5&&l.push({ring:e.ring,extrudeM:r,baseRawM:S(t,e.minH),color:H(e.top,e.seed,se(e.colour)),kind:B(e.top,e.seed),seedUnit:V(e.seed)})}let u=ae(l,o.lat,o.lon),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null;u&&(f=new i(u,this.material),f.frustumCulled=!0,f.layers.enable(1),M(f,o.lat,o.lon),this.root.add(f)),this.tiles.set(e,{mesh:f,streets:d,key:e}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}buildStreets(e,t,n,r){if(e.length===0)return null;let a=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=x(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&a.push({points:e})}let o=we(a,t.lat,t.lon);if(!o)return null;let s=new i(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,M(s,t.lat,t.lon),this.root.add(s),s}async parseTile(e,t,n,r){let[{VectorTile:i},{default:a}]=await Promise.all([d(()=>import(`./vector-tile-Dz4c_bud.js`),[]),d(()=>import(`./pbf-CuBy8heg.js`),[])]),o=new i(new a(new Uint8Array(e))),s=[],c=this.parseRoads(o,t,n,r),l=o.layers.building,u=[];if(l){let e=l.extent||4096;for(let e=0;e<l.length;e++){let t=l.feature(e);if(t.type!==3)continue;let n=t.properties,r=_(n);u.push({feature:t,props:n,sortHeight:r})}u.sort((e,t)=>t.sortHeight-e.sortHeight);let i=0;for(let a of u){if(i>=Ee)break;let o=a.feature.loadGeometry()[0];if(!o||o.length<3)continue;let c=o.map(i=>m(i.x,i.y,t,n,r,e)),l=0;for(let e of c)l+=e.lat*1e3+e.lon;s.push({ring:c,top:a.sortHeight,minH:v(a.props),seed:l,colour:a.props.colour}),i++}}return{parts:s,roads:c}}parseRoads(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=be(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>m(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>De||(s.push(e),c+=e.points.length);return s}};export{h as a,p as i,G as n,m as r,Oe as t};