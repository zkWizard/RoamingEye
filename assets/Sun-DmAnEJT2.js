import{B as e,Ct as t,Ut as n,g as r,vt as i}from"./three-CMNgX_0s.js";import{a,n as o}from"./solar-CUQhYOb8.js";import{i as s,n as c,t as l}from"./realLight-C-kGbW6R.js";import{n as u}from"./buildings-CUIcq-GP.js";import{t as d}from"./sunClock-DJSLq3kM.js";var f=`realEarth`,p=/tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/;function m(){return{uSunImagery:{value:new n(1,0,0)},uSunScience:{value:new n(1,0,0)},uRealLight:{value:1},uPhotoFlat:{value:0},uScienceLight:{value:0},uNightEmissive:{value:0},uHasNight:{value:0},uNightMap:{value:h()},uTwilightGain:{value:c}}}function h(){let n=new Uint8Array([0,0,0,255]),a=new r(n,1,1,i);return a.colorSpace=t,a.magFilter=e,a.minFilter=e,a.needsUpdate=!0,a}function g(e,t,n){e.uniforms.uSunImagery=t.uSunImagery,e.uniforms.uSunScience=t.uSunScience,e.uniforms.uRealLight=t.uRealLight,e.uniforms.uPhotoFlat=t.uPhotoFlat,e.uniforms.uScienceLight=t.uScienceLight,e.uniforms.uNightEmissive=t.uNightEmissive,e.uniforms.uHasNight=t.uHasNight,e.uniforms.uNightMap=t.uNightMap,e.uniforms.uTwilightGain=t.uTwilightGain;let r=`
uniform vec3 uSunImagery;
uniform vec3 uSunScience;
uniform float uRealLight;
uniform float uPhotoFlat;
uniform float uScienceLight;
uniform float uNightEmissive;
uniform float uHasNight;
uniform sampler2D uNightMap;
uniform float uTwilightGain;
${n}
${s()}
`;e.fragmentShader=e.fragmentShader.replace(`void main() {`,`${r}\nvoid main() {`)}function _(e){let t=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>`${t()}|real-earth`}function v(e,t){let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),t(r,i)},_(e),e.needsUpdate=!0,e.userData[f]=!0}var y=`
void main() {
  reBase = vec3(1.0);
  reImageryStraight = vec3(1.0);
  reImageryCover = 0.0;
  reScienceStraight = vec3(0.0);
  reScienceCover = 0.0;
`,b=`
#if UNROLLED_LOOP_INDEX == 0
  reImageryStraight = tint.rgb;
  reImageryCover = tint.a;
#else
  reScienceStraight = tint.rgb * tint.a + reScienceStraight * (1.0 - tint.a);
  reScienceCover = tint.a + reScienceCover * (1.0 - tint.a);
#endif
tint.rgb *= tint.a;
diffuseColor = tint + diffuseColor * (1.0 - tint.a);
`,x=`
vec3 imagery = mix(reBase, reImageryStraight, clamp(reImageryCover, 0.0, 1.0));
if (reImageryCover <= 0.0 && reScienceCover <= 0.0) {
  imagery = diffuseColor.rgb;
}
vec3 nightLights = reNightCityLights(vNightWorld, uHasNight);
if (uPhotoFlat > 0.5) {
  vec3 outc = imagery;
  if (reScienceCover > 0.001) {
    vec3 sci = reScienceStraight / max(reScienceCover, 0.001);
    outc = sci * reScienceCover + imagery * (1.0 - reScienceCover);
  }
  outgoingLight = outc;
} else if (uRealLight > 0.5) {
  vec3 lit = reShade(imagery, uSunImagery, 1.0, uNightEmissive, RE_NIGHT_FLOOR, 0.0, nightLights, normal, vViewPosition);
  vec3 outc = lit;
    if (reScienceCover > 0.001) {
    vec3 sci = reScienceStraight / max(reScienceCover, 0.001);
    float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
    sci = reShade(sci, uSunScience, 0.0, 0.0, nightFloor, 1.0, vec3(0.0), normal, vViewPosition);
    outc = sci * reScienceCover + lit * (1.0 - reScienceCover);
  }
  outgoingLight = outc;
}
#include <opaque_fragment>
`,S=`
if (uRealLight > 0.5) {
  if (diffuseColor.a < 0.02) {
    // The colour map leaves water empty, so the bright daytime photo shows
    // through. Cover that hole with the same sun. Day stays clear so the
    // photograph is unchanged. Night becomes the dark sea.
    vec3 sea = reShade(vec3(${l.r}, ${l.g}, ${l.b}), uSunScience, 0.0, 0.0, RE_NIGHT_FLOOR, 0.0, vec3(0.0), normal, vViewPosition);
    float day = reDayFactor(normal, uSunScience);
    outgoingLight = sea;
    diffuseColor.a = 1.0 - day;
  } else {
    vec3 nightLights = reNightCityLights(vNightWorld, uHasNight);
    float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
    outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, nightFloor, 1.0, nightLights, normal, vViewPosition);
  }
}
#include <opaque_fragment>
`,C=!1;function w(e,t){e.userData[f]||v(e,e=>{g(e,t,`
varying vec3 vNightWorld;
vec3 reBase;
vec3 reImageryStraight;
float reImageryCover;
vec3 reScienceStraight;
float reScienceCover;
`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader.includes(`void main() {`)&&(e.fragmentShader=e.fragmentShader.replace(`void main() {`,y),e.fragmentShader.includes(`vec4 tint;`)&&(e.fragmentShader=e.fragmentShader.replace(`vec4 tint;`,`vec4 tint;
	reBase = diffuseColor.rgb;`)),p.test(e.fragmentShader)?e.fragmentShader=e.fragmentShader.replace(p,b):C||(C=!0,console.warn(`RoamingEye: terrain lighting could not find the imagery overlay blend`)),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,x))})}function T(e,t){e.userData[f]||v(e,e=>{g(e,t,`varying vec3 vNightWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,S)})}var E=`
if (uRealLight > 0.5) {
  vec3 nrm = normalize(mat3(viewMatrix) * normalize(vReWorld));
  vec3 viewPos = -(viewMatrix * vec4(vReWorld, 1.0)).xyz;
  vec3 nightLights = reNightCityLights(vReWorld, uHasNight);
  float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
  outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, nightFloor, 1.0, nightLights, nrm, viewPos);
}
#include <opaque_fragment>
`;function D(e,t){e.userData[f]||v(e,e=>{g(e,t,`varying vec3 vReWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vReWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vReWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,E)})}var O=null;function k(){return O}var A=new n(5,3,5),j=new n;function M(e,t){return t.set(e.x,e.y,e.z)}function N(e){let t=m();T(e.earthMaterial,t);let n=!1,r={satellite:{x:1,y:0,z:0},monthly:null,shown:{x:1,y:0,z:0}},i=()=>{let i=e.getRealLight(),s=e.getScienceLight();t.uRealLight.value=+!!i,t.uScienceLight.value=+!!s,t.uTwilightGain.value=d()?.64:c;let l=e.getTerrain()?.dataCover;t.uPhotoFlat.value=+(l!=null&&l<.2);let f=e.getClock(),p=o(f),m=a(p.satellite),h=p.monthly?a(p.monthly):null,g=s&&h?h:m;if(r={satellite:m,monthly:h,shown:g},M(g,t.uSunImagery.value),M(g,t.uSunScience.value),i?(e.sunLight.position.copy(M(g,j)).multiplyScalar(8),u(g.x,g.y,g.z)):(e.sunLight.position.copy(A),u(A.x,A.y,A.z)),!n){let r=e.getTerrain();r&&(n=!0,r.setRealLightPatch(e=>{w(e,t)}))}e.getScienceRoot().traverse(e=>{let n=e;if(!n.isMesh)return;let r=Array.isArray(n.material)?n.material:[n.material];for(let e of r)`isMeshBasicMaterial`in e&&e.isMeshBasicMaterial===!0&&D(e,t)})},s=e.scene.onBeforeRender;e.scene.onBeforeRender=function(e,t,n,r,a,o){s.call(this,e,t,n,r,a,o),i()};let l={setNightEmissive(e){t.uNightEmissive.value=e},setNightMap(e){e.flipY=!0,t.uNightMap.value=e,t.uHasNight.value=1},illumination:()=>r};return O=l,i(),l}export{k as n,N as t};