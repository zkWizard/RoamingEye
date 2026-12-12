import{St as e,Vt as t,_t as n,h as r,z as i}from"./three-DX2GE8Oc.js";import{n as a}from"./buildings-CYkP-K0M.js";var o=Math.PI/180;function s(e){let t=e.getUTCFullYear(),n=e.getUTCMonth()+1,r=e.getUTCDate();n<=2&&(--t,n+=12);let i=Math.floor(t/100),a=2-i+Math.floor(i/4);return Math.floor(365.25*(t+4716))+Math.floor(30.6001*(n+1))+r+a-1524.5+(e.getUTCHours()*3600+e.getUTCMinutes()*60+e.getUTCSeconds()+e.getUTCMilliseconds()/1e3)/86400}function c(e){return(e-2451545)/36525}function l(e){let t=e%360;return t>360&&(t-=360),t<0&&(t+=360),t}function u(e){return l(280.46646+e*(36000.76983+e*3032e-7))}function d(e){return 357.52911+e*(35999.05029-1537e-7*e)}function f(e){return .016708634-e*(42037e-9+1.267e-7*e)}function p(e){let t=d(e)*o;return Math.sin(t)*(1.914602-e*(.004817+14e-6*e))+Math.sin(t+t)*(.019993-101e-6*e)+Math.sin(t+t+t)*289e-6}function m(e){let t=23+(26+(21.448-e*(46.815+e*(59e-5-e*.001813)))/60)/60,n=125.04-1934.136*e;return t+.00256*Math.cos(n*o)}function h(e){let t=125.04-1934.136*e;return u(e)+p(e)-.00569-.00478*Math.sin(t*o)}function g(e){let t=c(s(e)),n=m(t),r=h(t);return Math.asin(Math.sin(n*o)*Math.sin(r*o))/o}function _(e){let t=c(s(e)),n=m(t)*o,r=u(t)*o,i=f(t),a=d(t)*o,l=Math.tan(n/2),p=l*l;return(p*Math.sin(2*r)-2*i*Math.sin(a)+4*i*p*Math.sin(a)*Math.cos(2*r)-.5*p*p*Math.sin(4*r)-1.25*i*i*Math.sin(2*a))/o*4}function v(e){let t=((e+180)%360+360)%360-180;return Object.is(t,-0)?0:t}function y(e){let t=(720-(e.getUTCHours()*60+e.getUTCMinutes()+e.getUTCSeconds()/60+e.getUTCMilliseconds()/6e4)-_(e))/4;return{lat:g(e),lon:v(t)}}function b(e){let{lat:t,lon:n}=y(e),r=(90-t)*o,i=(n+180)*o;return{x:-Math.sin(r)*Math.cos(i),y:Math.cos(r),z:Math.sin(r)*Math.sin(i)}}function x(e,t){return new Date(Date.UTC(e.year,e.month-1,15,t?t.getUTCHours():12,t?t.getUTCMinutes():0,t?t.getUTCSeconds():0,t?t.getUTCMilliseconds():0))}function ee(e){let t=e.monthlyLayerVisible&&e.month?x(e.month,e.now):null;return{satellite:e.now,monthly:t}}var te=.25,ne=.045,re=-.22,ie=.32,S=-.28,C=-.04,w=.04,T=.22,E={r:1,g:.42,b:.16},D=.38,O={r:.86,g:.93,b:1.08},k=.05,A=.28,j=.02,M=.1,N=.85,P={r:1,g:.96,b:.88},F=.22,I=.7,L=.95;function ae(){return`
const float RE_NIGHT_FLOOR = ${te};
const float RE_SCIENCE_FLOOR = ${ne};
const float RE_CITY_DAY_CUTOFF = ${F};
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${0 .toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${I}, ${L}, luma);
  // nightLights.ts is a 1024x512 map. fwidth is texels per pixel; invert
  // it to learn how many pixels one city texel covers. A zero derivative
  // (a flat triangle) keeps the lights rather than blanking the night side.
  float span = max(fwidth(u) * 1024.0, fwidth(v) * 512.0);
  float pixels = span > 0.0 ? 1.0 / span : 1.0;
  float detail = 1.0 - smoothstep(2.0, 5.0, pixels);
  return raw * vec3(1.15, 0.92, 0.62) * city * ${0 .toFixed(2)} * detail;
}
vec3 reShade(vec3 albedo, vec3 sunWorld, float glintOn, float emissive, float nightFloor, float coolNight, vec3 nightLights, vec3 nrm, vec3 viewPos) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  vec3 n = normalize(nrm);
  float ndl = dot(n, sunV);
  float day = smoothstep(${re}, ${ie}, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${O.r}, ${O.g}, ${O.b}), vec3(1.0), day);
  float tw = smoothstep(${S}, ${C}, ndl)
    * (1.0 - smoothstep(${w}, ${T}, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 color = albedo * shade * tint;
  color += vec3(${E.r}, ${E.g}, ${E.b}) * tw * ${D} * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${k}, ${A}, luma))
    * smoothstep(${j}, ${M}, blue);
  vec3 viewDir = normalize(viewPos);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
  color += vec3(${P.r}, ${P.g}, ${P.b}) * spec * water * day * glintOn * ${N};
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`}var R=`realEarth`,z=/tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/;function B(){return{uSunImagery:{value:new t(1,0,0)},uSunScience:{value:new t(1,0,0)},uRealLight:{value:1},uScienceLight:{value:0},uNightEmissive:{value:0},uHasNight:{value:0},uNightMap:{value:V()}}}function V(){let t=new Uint8Array([0,0,0,255]),a=new r(t,1,1,n);return a.colorSpace=e,a.magFilter=i,a.minFilter=i,a.needsUpdate=!0,a}function H(e,t,n){e.uniforms.uSunImagery=t.uSunImagery,e.uniforms.uSunScience=t.uSunScience,e.uniforms.uRealLight=t.uRealLight,e.uniforms.uScienceLight=t.uScienceLight,e.uniforms.uNightEmissive=t.uNightEmissive,e.uniforms.uHasNight=t.uHasNight,e.uniforms.uNightMap=t.uNightMap;let r=`
uniform vec3 uSunImagery;
uniform vec3 uSunScience;
uniform float uRealLight;
uniform float uScienceLight;
uniform float uNightEmissive;
uniform float uHasNight;
uniform sampler2D uNightMap;
${n}
${ae()}
`;e.fragmentShader=e.fragmentShader.replace(`void main() {`,`${r}\nvoid main() {`)}function U(e){let t=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>`${t()}|real-earth`}function W(e,t){let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),t(r,i)},U(e),e.needsUpdate=!0,e.userData[R]=!0}var G=`
void main() {
  reBase = vec3(1.0);
  reImageryStraight = vec3(1.0);
  reImageryCover = 0.0;
  reScienceStraight = vec3(0.0);
  reScienceCover = 0.0;
`,K=`
#if UNROLLED_LOOP_INDEX == 0
  reImageryStraight = tint.rgb;
  reImageryCover = tint.a;
#else
  reScienceStraight = tint.rgb * tint.a + reScienceStraight * (1.0 - tint.a);
  reScienceCover = tint.a + reScienceCover * (1.0 - tint.a);
#endif
tint.rgb *= tint.a;
diffuseColor = tint + diffuseColor * (1.0 - tint.a);
`,q=`
if (uRealLight > 0.5) {
  vec3 imagery = mix(reBase, reImageryStraight, clamp(reImageryCover, 0.0, 1.0));
  if (reImageryCover <= 0.0 && reScienceCover <= 0.0) {
    imagery = diffuseColor.rgb;
  }
  vec3 lit = reShade(imagery, uSunImagery, 1.0, uNightEmissive, RE_NIGHT_FLOOR, 0.0, vec3(0.0), normal, vViewPosition);
  vec3 outc = lit;
  if (reScienceCover > 0.001) {
    vec3 sci = reScienceStraight / max(reScienceCover, 0.001);
    if (uScienceLight > 0.5) {
      sci = reShade(sci, uSunScience, 0.0, 0.0, RE_SCIENCE_FLOOR, 1.0, vec3(0.0), normal, vViewPosition);
    }
    outc = sci * reScienceCover + lit * (1.0 - reScienceCover);
  }
  outgoingLight = outc;
}
#include <opaque_fragment>
`,J=`
if (uRealLight > 0.5) {
  if (uScienceLight > 0.5) {
    vec3 nightLights = reNightCityLights(vNightWorld, uHasNight);
    outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, RE_SCIENCE_FLOOR, 1.0, nightLights, normal, vViewPosition);
  } else {
    outgoingLight = diffuseColor.rgb;
  }
}
#include <opaque_fragment>
`,Y=!1;function oe(e,t){e.userData[R]||W(e,e=>{H(e,t,`
vec3 reBase;
vec3 reImageryStraight;
float reImageryCover;
vec3 reScienceStraight;
float reScienceCover;
`),e.fragmentShader.includes(`void main() {`)&&(e.fragmentShader=e.fragmentShader.replace(`void main() {`,G),e.fragmentShader.includes(`vec4 tint;`)&&(e.fragmentShader=e.fragmentShader.replace(`vec4 tint;`,`vec4 tint;
	reBase = diffuseColor.rgb;`)),z.test(e.fragmentShader)?e.fragmentShader=e.fragmentShader.replace(z,K):Y||(Y=!0,console.warn(`RoamingEye: terrain lighting could not find the imagery overlay blend`)),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,q))})}function se(e,t){e.userData[R]||W(e,e=>{H(e,t,`varying vec3 vNightWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,J)})}var ce=`
if (uRealLight > 0.5) {
  if (uScienceLight > 0.5) {
    vec3 nrm = normalize(mat3(viewMatrix) * normalize(vReWorld));
    vec3 viewPos = -(viewMatrix * vec4(vReWorld, 1.0)).xyz;
    vec3 nightLights = reNightCityLights(vReWorld, uHasNight);
    outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, RE_SCIENCE_FLOOR, 1.0, nightLights, nrm, viewPos);
  } else {
    outgoingLight = diffuseColor.rgb;
  }
}
#include <opaque_fragment>
`;function le(e,t){e.userData[R]||W(e,e=>{H(e,t,`varying vec3 vReWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vReWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vReWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,ce)})}var X=null;function ue(){return X}var Z=new t(5,3,5),Q=new t;function $(e,t){return t.set(e.x,e.y,e.z)}function de(e){let t=B();se(e.earthMaterial,t);let n=!1,r={satellite:{x:1,y:0,z:0},monthly:null,shown:{x:1,y:0,z:0}},i=()=>{let i=e.getRealLight(),o=e.getScienceLight();t.uRealLight.value=+!!i,t.uScienceLight.value=+!!o;let s=ee(e.getClock()),c=b(s.satellite),l=s.monthly?b(s.monthly):null,u=o&&l?l:c;if(r={satellite:c,monthly:l,shown:u},$(u,t.uSunImagery.value),$(u,t.uSunScience.value),i?(e.sunLight.position.copy($(u,Q)).multiplyScalar(8),a(u.x,u.y,u.z)):(e.sunLight.position.copy(Z),a(Z.x,Z.y,Z.z)),!n){let r=e.getTerrain();r&&(n=!0,r.setRealLightPatch(e=>{oe(e,t)}))}e.getScienceRoot().traverse(e=>{let n=e;if(!n.isMesh)return;let r=Array.isArray(n.material)?n.material:[n.material];for(let e of r)`isMeshBasicMaterial`in e&&e.isMeshBasicMaterial===!0&&le(e,t)})},o=e.scene.onBeforeRender;e.scene.onBeforeRender=function(e,t,n,r,a,s){o.call(this,e,t,n,r,a,s),i()};let s={setNightEmissive(e){t.uNightEmissive.value=e},setNightMap(e){e.flipY=!0,t.uNightMap.value=e,t.uHasNight.value=1},illumination:()=>r};return X=s,i(),s}export{ue as n,de as t};