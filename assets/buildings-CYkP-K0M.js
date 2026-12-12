import{Dt as e,E as t,Rt as n,S as r,Vt as i,X as a,Y as o,c as s,d as c,ht as l,kt as u,q as d,vt as f,wt as p,y as m}from"./three-DX2GE8Oc.js";var h=`modulepreload`,g=function(e){return`/`+e},_={},v={},y=function(e){return e.pathname.endsWith(`.css`)},b=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},x=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=g(t,n);let r=s(t),i=y(r);return b(_,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?v[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:h,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete v[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(v[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},S=6378137,C=6356752.314245179;function w(e){let{x:t,y:n,z:r}=e;e.x=r,e.y=t,e.z=n}function T(e){return-e+Math.PI/2}var ee=new u,E=new i,D=new i,O=new i,k=new o,A=new o,j=new e,M=new m,N=new i,te=new i,ne=new i,P=new i,F=new f,re=1e-12,ie=.1,I=class{constructor(e=1,t=1,n=1){this.isEllipsoid=!0,this.name=``,this.radius=new i(e,t,n)}intersectRay(e,t){return k.makeScale(...this.radius).invert(),j.center.set(0,0,0),j.radius=1,F.copy(e).applyMatrix4(k),F.intersectSphere(j,t)?(k.makeScale(...this.radius),t.applyMatrix4(k),t):null}getEastNorthUpFrame(e,t,n,r){return n.isMatrix4&&(r=n,n=0,console.warn(`Ellipsoid: The signature for "getEastNorthUpFrame" has changed.`)),this.getEastNorthUpAxes(e,t,N,te,ne),this.getCartographicToPosition(e,t,n,P),r.makeBasis(N,te,ne).setPosition(P)}getOrientedEastNorthUpFrame(e,t,n,r,i,a,o){return this.getObjectFrame(e,t,n,r,i,a,o,0)}getObjectFrame(e,t,n,r,i,a,o,s=2){return this.getEastNorthUpFrame(e,t,n,k),M.set(i,a,-r,`ZXY`),o.makeRotationFromEuler(M).premultiply(k),s===1?(M.set(Math.PI/2,0,0,`XYZ`),A.makeRotationFromEuler(M),o.multiply(A)):s===2&&(M.set(-Math.PI/2,0,Math.PI,`XYZ`),A.makeRotationFromEuler(M),o.multiply(A)),o}getCartographicFromObjectFrame(e,t,n=2){return n===1?(M.set(-Math.PI/2,0,0,`XYZ`),A.makeRotationFromEuler(M).premultiply(e)):n===2?(M.set(-Math.PI/2,0,Math.PI,`XYZ`),A.makeRotationFromEuler(M).premultiply(e)):A.copy(e),P.setFromMatrixPosition(A),this.getPositionToCartographic(P,t),this.getEastNorthUpFrame(t.lat,t.lon,0,k).invert(),A.premultiply(k),M.setFromRotationMatrix(A,`ZXY`),t.azimuth=-M.z,t.elevation=M.x,t.roll=M.y,t}getEastNorthUpAxes(e,t,n,r,i,a=P){this.getCartographicToPosition(e,t,0,a),this.getCartographicToNormal(e,t,i),n.set(-a.y,a.x,0).normalize(),r.crossVectors(i,n).normalize()}getCartographicToPosition(e,t,n,r){this.getCartographicToNormal(e,t,E);let i=this.radius;D.copy(E),D.x*=i.x**2,D.y*=i.y**2,D.z*=i.z**2;let a=Math.sqrt(E.dot(D));return D.divideScalar(a),r.copy(D).addScaledVector(E,n)}getPositionToCartographic(e,t){this.getPositionToSurfacePoint(e,D),this.getPositionToNormal(D,E);let n=O.subVectors(e,D);return t.lon=Math.atan2(E.y,E.x),t.lat=Math.asin(E.z),t.height=Math.sign(n.dot(e))*n.length(),t}getCartographicToNormal(e,t,n){return ee.set(1,T(e),t),n.setFromSpherical(ee).normalize(),w(n),n}getPositionToNormal(e,t){let n=this.radius;return t.copy(e),t.x/=n.x**2,t.y/=n.y**2,t.z/=n.z**2,t.normalize(),t}getPositionToSurfacePoint(e,t){let n=this.radius,r=1/n.x**2,i=1/n.y**2,a=1/n.z**2,o=e.x*e.x*r,s=e.y*e.y*i,c=e.z*e.z*a,l=o+s+c,u=Math.sqrt(1/l),d=D.copy(e).multiplyScalar(u);if(l<ie)return isFinite(u)?t.copy(d):null;let f=O.set(d.x*r*2,d.y*i*2,d.z*a*2),p=(1-u)*e.length()/(.5*f.length()),m=0,h,g,_,v,y,b,x,S,C,w,T;do{p-=m,_=1/(1+p*r),v=1/(1+p*i),y=1/(1+p*a),b=_*_,x=v*v,S=y*y,C=b*_,w=x*v,T=S*y,h=o*b+s*x+c*S-1,g=o*C*r+s*w*i+c*T*a;let e=-2*g;m=h/e}while(Math.abs(h)>re);return t.set(e.x*_,e.y*v,e.z*y)}calculateHorizonDistance(e,t){let n=this.calculateEffectiveRadius(e);return Math.sqrt(2*n*t+t**2)}calculateEffectiveRadius(e){let t=this.radius.x,n=1-this.radius.z**2/t**2,r=e*d.DEG2RAD,i=Math.sin(r)**2;return t/Math.sqrt(1-n*i)}getPositionElevation(e){this.getPositionToSurfacePoint(e,D);let t=O.subVectors(e,D);return Math.sign(t.dot(e))*t.length()}closestPointToRayEstimate(e,t){return this.intersectRay(e,t)?t:(k.makeScale(...this.radius).invert(),F.copy(e).applyMatrix4(k),D.set(0,0,0),F.closestPointToPoint(D,t).normalize(),k.makeScale(...this.radius),t.applyMatrix4(k))}copy(e){return this.radius.copy(e.radius),this}clone(){return new this.constructor().copy(this)}},L=new I(S,S,C);L.name=`WGS84 Earth`;var R=4096;function z(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function B(e,t,n,r,i,a=R){let o=a>0?a:R,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function ae(e,t,n){return`${e}/${t}/${n}`}function oe(e,t,n,r=R){return B(r/2,r/2,e,t,n,r)}function se(e){if(!e)return 12;let t=V(e.render_height);if(t!=null)return H(t);let n=V(e.height);if(n!=null)return H(n);let r=V(e[`building:levels`]);return r==null?12:H(r*3.2)}function ce(e){if(!e)return 0;let t=V(e.render_min_height);if(t!=null)return Math.max(0,t);let n=V(e.min_height);return n==null?0:Math.max(0,n)}function V(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function H(e){return Math.min(420,Math.max(2,e))}function U(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function le(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function ue(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function de(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function fe(e){return de(e)>=0?e:[...e].reverse()}var W=Math.PI/180,pe=6371e3,me=40,he=new o,ge=new l,_e=new i,ve=new i,ye=new i;function be(e,t,n,r){let i=(e-n)*W*pe;return{east:(t-r)*W*pe*Math.cos(n*W),north:i}}function xe(e){if(e.length<=me)return e;let t=Math.ceil(e.length/me),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function Se(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),xe(t)}function Ce(e,t,i){let a=[],o=[],c=[],l=[],u=[];for(let n of e){if(!(n.extrudeM>.5))continue;let e=Se(n.ring);if(e.length<3)continue;let r=fe(e.map(e=>be(e.lat,e.lon,t,i)));if(r.length<3)continue;let s=u.length===0?0:a.length/3,d=r.length,f=n.extrudeM,p=(e,t,r)=>{a.push(e,t,r),o.push(n.baseRawM),c.push(n.color.r,n.color.g,n.color.b),l.push(f,n.seedUnit,n.kind)};for(let e of r)p(e.east,e.north,0);for(let e of r)p(e.east,e.north,f);for(let e=0;e<d;e++){let t=(e+1)%d,n=s+e,r=s+t,i=s+d+e,a=s+d+t;u.push(n,r,i,r,a,i)}for(let e=1;e<d-1;e++)u.push(s+d,s+d+e,s+d+e+1);for(let e=1;e<d-1;e++)u.push(s,s+e+1,s+e)}if(a.length===0)return null;let d=new s;return d.setAttribute(`position`,new r(a,3)),d.setAttribute(`aBase`,new r(o,1)),d.setAttribute(`aColor`,new r(c,3)),d.setAttribute(`aFacade`,new r(l,3)),d.setIndex(new n(u,1)),d.computeBoundingSphere(),d.boundingSphere&&(d.boundingSphere.radius+=500),d}function G(e,t,n){let r=t*W,i=n*W;L.getCartographicToPosition(r,i,0,ye),e.position.copy(ye),L.getEastNorthUpFrame(r,i,0,he),he.decompose(_e,ge,ve),e.quaternion.copy(ge)}var we=3.5,K=[2.55,3.15,3.85],q=[.11,.18,.28],Te=[{r:.67,g:.48,b:.42},{r:.68,g:.67,b:.64},{r:.48,g:.55,b:.63}];function J(e){return Math.min(.86,Math.max(.32,e))}function Ee(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function Y(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function De(e,t){let n=Y((Number.isFinite(t)?t:0)*1.7+4.2),r=Ee(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function Oe(e){return Y(Number.isFinite(e)?e:0)}function ke(e,t,n){let r=Te[De(e,t)],i=Y((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.05,o=r.g+i*.025,s=r.b-i*.02;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:J(a),g:J(o),b:J(s)}}function Ae(){return`
const float FLOOR_H = ${we.toFixed(2)};
const float BAY_BRICK = ${K[0].toFixed(2)};
const float BAY_CONCRETE = ${K[1].toFixed(2)};
const float BAY_GLASS = ${K[2].toFixed(2)};
const float LIT_BRICK = ${q[0].toFixed(2)};
const float LIT_CONCRETE = ${q[1].toFixed(2)};
const float LIT_GLASS = ${q[2].toFixed(2)};
`}var X=new i(.42,.78,.28).normalize();function je(e,t,n){Number.isFinite(e+t+n)&&(X.set(e,t,n),X.lengthSq()<1e-8||X.normalize())}function Z(){return X}function Me(){return new p({uniforms:{uSunDir:{value:new i().copy(Z())},uHeightScale:{value:1}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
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
${Ae()}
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
`})}var Ne={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function Pe(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function Fe(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?Ne[t]||Pe(t):null}var Ie=-.1,Le=.14;function Q(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}function Re(e,t,n,r,i){if(!Number.isFinite(e+t+n+r+i))return 1;let a=(90-e)*Math.PI/180,o=(t+180)*Math.PI/180,s=-Math.sin(a)*Math.cos(o),c=Math.cos(a),l=Math.sin(a)*Math.sin(o);return s*n+c*r+l*i}function ze(e){return Number.isFinite(e)?1-Q(Ie,Le,e):0}function Be(e,t){return!(e>0)||!(t>=5)?0:(1-Q(140,200,e))*Q(5,14,t)}function Ve(e,t,n,r,i,a,o){let s=Be(a,o);return s<=0?0:ze(Re(e,t,n,r,i))*s}function He(e){return e>0?Q(.45,.95,e):0}var Ue=`vec3(0.03, 0.04, 0.12)`;function We(){let e=new p({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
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
  vec3 factor = mix(vec3(1.0), ${Ue}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new a(new c(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}function Ge(e,t){let n=Math.max(0,e)*Math.max(1,t)*10;return Math.min(4e4,Math.max(8e3,n))}function Ke(e,t,n,r){e.scale.set(r,r,1),G(e,t,n)}var qe={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function Je(e,t){return t===`tunnel`||typeof e!=`string`?null:qe[e]??null}function Ye(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function Xe(e,t,n){let r=Ye(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var $=Math.PI/180,Ze=6371e3;function Qe(e,t,n,r){let i=(e-n)*$*Ze;return{east:(t-r)*$*Ze*Math.cos(n*$),north:i}}function $e(e,t,i){let a=[],o=[],c=[],l=[],u=[],d=[];for(let n of e){if(n.points.length<2)continue;let e=n.points[0].glow,r=Xe(n.points.map(e=>{let n=Qe(e.lat,e.lon,t,i);return{east:n.east,north:n.north,base:e.base}}),e.halfWidth,e.gain);if(!r)continue;let s=a.length/3;for(let e of r.verts)a.push(e.east,e.north,0),o.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of r.indices)d.push(e+s)}if(a.length===0)return null;let f=new s;return f.setAttribute(`position`,new r(a,3)),f.setAttribute(`aBase`,new r(o,1)),f.setAttribute(`aSide`,new r(c,1)),f.setAttribute(`aGain`,new r(l,1)),f.setAttribute(`aAlong`,new r(u,1)),f.setIndex(new n(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function et(){return new p({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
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
`})}var tt=14,nt=9,rt=1800,it=4e3,at=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;material=Me();streetsMaterial=et();nightGround;nightGroundMaterial;visible=!1;constructor(e,n,r){this.parent=e,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new t,this.root.name=`osm-buildings`,e.add(this.root),this.root.visible=!1;let i=We();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(e),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(Z());let[r,i]=z(e.lat,e.lon,tt),a=new Set;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++)a.add(ae(tt,r+e,i+t));for(let e of this.tiles.keys())a.has(e)||this.dropTile(e);for(let e of this.pending.keys())a.has(e)||this.pending.delete(e);for(let e of a)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=nt)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(e){let t=Z(),n=Ve(e.lat,e.lon,t.x,t.y,t.z,e.obliqueMpp,e.pitchDeg),r=He(n);this.streetsMaterial.uniforms.uNight.value=r;let i=r>.02;for(let e of this.tiles.values())e.streets&&(e.streets.visible=i);let a=n>.02;if(this.nightGround.visible=a,!a)return;let o=this.sampleElevation(e.lat,e.lon);this.nightGroundMaterial.uniforms.uBase.value=o??0,this.nightGroundMaterial.uniforms.uHeightScale.value=this.terrainHeightScale(),this.nightGroundMaterial.uniforms.uNight.value=n,Ke(this.nightGround,e.lat,e.lon,Ge(e.obliqueMpp,e.viewportHeightPx))}dropTile(e){let t=this.tiles.get(e);t&&(t.mesh&&(t.mesh.geometry.dispose(),this.root.remove(t.mesh)),t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e))}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=`https://tiles.openfreemap.org/planet/latest/${t}/${n}/${r}.pbf`,a=await fetch(i,{cache:`force-cache`});if(!a.ok)return;let o=await a.arrayBuffer();if(o.byteLength===0||!this.visible)return;let s=await this.parseTile(o,n,r,t);if(!this.visible)return;this.pending.set(e,s),this.materialize(e)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,i]=e.split(`/`).map(Number),o=oe(r,i,n),s=this.terrainHeightScale(),c=U(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=U(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=ue(e.top,e.minH);r>.5&&l.push({ring:e.ring,extrudeM:r,baseRawM:le(t,e.minH),color:ke(e.top,e.seed,Fe(e.colour)),kind:De(e.top,e.seed),seedUnit:Oe(e.seed)})}let u=Ce(l,o.lat,o.lon),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null;u&&(f=new a(u,this.material),f.frustumCulled=!0,f.layers.enable(1),G(f,o.lat,o.lon),this.root.add(f)),this.tiles.set(e,{mesh:f,streets:d,key:e}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}buildStreets(e,t,n,r){if(e.length===0)return null;let i=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=U(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&i.push({points:e})}let o=$e(i,t.lat,t.lon);if(!o)return null;let s=new a(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,G(s,t.lat,t.lon),this.root.add(s),s}async parseTile(e,t,n,r){let[{VectorTile:i},{default:a}]=await Promise.all([x(()=>import(`./vector-tile-Dz4c_bud.js`),[]),x(()=>import(`./pbf-CuBy8heg.js`),[])]),o=new i(new a(new Uint8Array(e))),s=[],c=this.parseRoads(o,t,n,r),l=o.layers.building,u=[];if(l){let e=l.extent||4096;for(let e=0;e<l.length;e++){let t=l.feature(e);if(t.type!==3)continue;let n=t.properties,r=se(n);u.push({feature:t,props:n,sortHeight:r})}u.sort((e,t)=>t.sortHeight-e.sortHeight);let i=0;for(let a of u){if(i>=rt)break;let o=a.feature.loadGeometry()[0];if(!o||o.length<3)continue;let c=o.map(i=>B(i.x,i.y,t,n,r,e)),l=0;for(let e of c)l+=e.lat*1e3+e.lon;s.push({ring:c,top:a.sortHeight,minH:ce(a.props),seed:l,colour:a.props.colour}),i++}}return{parts:s,roads:c}}parseRoads(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=Je(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>B(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>it||(s.push(e),c+=e.points.length);return s}};export{ae as a,x as c,z as i,je as n,L as o,B as r,I as s,at as t};