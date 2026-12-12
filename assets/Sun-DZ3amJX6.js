import{St as e,Vt as t,_t as n,h as r,z as i}from"./three-DX2GE8Oc.js";import{i as a,n as o}from"./solar-CAnSb7oA.js";import{n as s}from"./buildings-DR3hKy2l.js";var c=.25,l=.045,u=-.22,d=.32,f=-.28,p=-.04,m=.04,h=.22,g={r:1,g:.42,b:.16},_=.38,v={r:.86,g:.93,b:1.08},y=.05,b=.28,x=.02,S=.1,C=.85,w={r:1,g:.96,b:.88},T=.22,E=.7,D=.95;function O(){return`
const float RE_NIGHT_FLOOR = ${c};
const float RE_SCIENCE_FLOOR = ${l};
const float RE_CITY_DAY_CUTOFF = ${T};
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${0 .toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${E}, ${D}, luma);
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
  float day = smoothstep(${u}, ${d}, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${v.r}, ${v.g}, ${v.b}), vec3(1.0), day);
  float tw = smoothstep(${f}, ${p}, ndl)
    * (1.0 - smoothstep(${m}, ${h}, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 color = albedo * shade * tint;
  color += vec3(${g.r}, ${g.g}, ${g.b}) * tw * ${_} * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${y}, ${b}, luma))
    * smoothstep(${x}, ${S}, blue);
  vec3 viewDir = normalize(viewPos);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
  color += vec3(${w.r}, ${w.g}, ${w.b}) * spec * water * day * glintOn * ${C};
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`}var k=`realEarth`,A=/tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/;function j(){return{uSunImagery:{value:new t(1,0,0)},uSunScience:{value:new t(1,0,0)},uRealLight:{value:1},uPhotoFlat:{value:0},uScienceLight:{value:0},uNightEmissive:{value:0},uHasNight:{value:0},uNightMap:{value:M()}}}function M(){let t=new Uint8Array([0,0,0,255]),a=new r(t,1,1,n);return a.colorSpace=e,a.magFilter=i,a.minFilter=i,a.needsUpdate=!0,a}function N(e,t,n){e.uniforms.uSunImagery=t.uSunImagery,e.uniforms.uSunScience=t.uSunScience,e.uniforms.uRealLight=t.uRealLight,e.uniforms.uPhotoFlat=t.uPhotoFlat,e.uniforms.uScienceLight=t.uScienceLight,e.uniforms.uNightEmissive=t.uNightEmissive,e.uniforms.uHasNight=t.uHasNight,e.uniforms.uNightMap=t.uNightMap;let r=`
uniform vec3 uSunImagery;
uniform vec3 uSunScience;
uniform float uRealLight;
uniform float uPhotoFlat;
uniform float uScienceLight;
uniform float uNightEmissive;
uniform float uHasNight;
uniform sampler2D uNightMap;
${n}
${O()}
`;e.fragmentShader=e.fragmentShader.replace(`void main() {`,`${r}\nvoid main() {`)}function P(e){let t=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>`${t()}|real-earth`}function F(e,t){let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),t(r,i)},P(e),e.needsUpdate=!0,e.userData[k]=!0}var I=`
void main() {
  reBase = vec3(1.0);
  reImageryStraight = vec3(1.0);
  reImageryCover = 0.0;
  reScienceStraight = vec3(0.0);
  reScienceCover = 0.0;
`,L=`
#if UNROLLED_LOOP_INDEX == 0
  reImageryStraight = tint.rgb;
  reImageryCover = tint.a;
#else
  reScienceStraight = tint.rgb * tint.a + reScienceStraight * (1.0 - tint.a);
  reScienceCover = tint.a + reScienceCover * (1.0 - tint.a);
#endif
tint.rgb *= tint.a;
diffuseColor = tint + diffuseColor * (1.0 - tint.a);
`,R=`
vec3 imagery = mix(reBase, reImageryStraight, clamp(reImageryCover, 0.0, 1.0));
if (reImageryCover <= 0.0 && reScienceCover <= 0.0) {
  imagery = diffuseColor.rgb;
}
if (uPhotoFlat > 0.5) {
  vec3 outc = imagery;
  if (reScienceCover > 0.001) {
    vec3 sci = reScienceStraight / max(reScienceCover, 0.001);
    outc = sci * reScienceCover + imagery * (1.0 - reScienceCover);
  }
  outgoingLight = outc;
} else if (uRealLight > 0.5) {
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
`,z=`
if (uRealLight > 0.5) {
  if (uScienceLight > 0.5) {
    vec3 nightLights = reNightCityLights(vNightWorld, uHasNight);
    outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, RE_SCIENCE_FLOOR, 1.0, nightLights, normal, vViewPosition);
  } else {
    outgoingLight = diffuseColor.rgb;
  }
}
#include <opaque_fragment>
`,B=!1;function V(e,t){e.userData[k]||F(e,e=>{N(e,t,`
vec3 reBase;
vec3 reImageryStraight;
float reImageryCover;
vec3 reScienceStraight;
float reScienceCover;
`),e.fragmentShader.includes(`void main() {`)&&(e.fragmentShader=e.fragmentShader.replace(`void main() {`,I),e.fragmentShader.includes(`vec4 tint;`)&&(e.fragmentShader=e.fragmentShader.replace(`vec4 tint;`,`vec4 tint;
	reBase = diffuseColor.rgb;`)),A.test(e.fragmentShader)?e.fragmentShader=e.fragmentShader.replace(A,L):B||(B=!0,console.warn(`RoamingEye: terrain lighting could not find the imagery overlay blend`)),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,R))})}function H(e,t){e.userData[k]||F(e,e=>{N(e,t,`varying vec3 vNightWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,z)})}var U=`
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
`;function W(e,t){e.userData[k]||F(e,e=>{N(e,t,`varying vec3 vReWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vReWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vReWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,U)})}var G=null;function K(){return G}var q=new t(5,3,5),J=new t;function Y(e,t){return t.set(e.x,e.y,e.z)}function X(e){let t=j();H(e.earthMaterial,t);let n=!1,r={satellite:{x:1,y:0,z:0},monthly:null,shown:{x:1,y:0,z:0}},i=()=>{let i=e.getRealLight(),c=e.getScienceLight();t.uRealLight.value=+!!i,t.uScienceLight.value=+!!c;let l=e.getTerrain()?.dataCover;t.uPhotoFlat.value=+(l!=null&&l<.2);let u=e.getClock(),d=o(u),f=a(d.satellite),p=d.monthly?a(d.monthly):null,m=c&&p?p:f;if(r={satellite:f,monthly:p,shown:m},Y(m,t.uSunImagery.value),Y(m,t.uSunScience.value),i?(e.sunLight.position.copy(Y(m,J)).multiplyScalar(8),s(m.x,m.y,m.z)):(e.sunLight.position.copy(q),s(q.x,q.y,q.z)),!n){let r=e.getTerrain();r&&(n=!0,r.setRealLightPatch(e=>{V(e,t)}))}e.getScienceRoot().traverse(e=>{let n=e;if(!n.isMesh)return;let r=Array.isArray(n.material)?n.material:[n.material];for(let e of r)`isMeshBasicMaterial`in e&&e.isMeshBasicMaterial===!0&&W(e,t)})},c=e.scene.onBeforeRender;e.scene.onBeforeRender=function(e,t,n,r,a,o){c.call(this,e,t,n,r,a,o),i()};let l={setNightEmissive(e){t.uNightEmissive.value=e},setNightMap(e){e.flipY=!0,t.uNightMap.value=e,t.uHasNight.value=1},illumination:()=>r};return G=l,i(),l}export{K as n,X as t};