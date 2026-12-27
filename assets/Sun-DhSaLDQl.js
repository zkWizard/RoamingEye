import{B as e,Ct as t,Ut as n,g as r,vt as i}from"./three-CWaya3W9.js";import{a,n as o}from"./solar-vsdjKtgH.js";import{a as s,n as c,r as l,t as u}from"./realLight-CaIpnnuN.js";import{n as d}from"./buildings-D2hyV7E-.js";import{t as f}from"./sunClock-DJSLq3kM.js";var p=`realEarth`,m=/tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/;function h(e,t,n){e.uniforms.uSunImagery=t.uSunImagery,e.uniforms.uSunScience=t.uSunScience,e.uniforms.uRealLight=t.uRealLight,e.uniforms.uPhotoFlat=t.uPhotoFlat,e.uniforms.uNightLightsFlat=t.uNightLightsFlat,e.uniforms.uScienceLight=t.uScienceLight,e.uniforms.uNightEmissive=t.uNightEmissive,e.uniforms.uHasNight=t.uHasNight,e.uniforms.uNightMap=t.uNightMap,e.uniforms.uTwilightGain=t.uTwilightGain;let r=`
uniform vec3 uSunImagery;
uniform vec3 uSunScience;
uniform float uRealLight;
uniform float uPhotoFlat;
uniform float uNightLightsFlat;
uniform float uScienceLight;
uniform float uNightEmissive;
uniform float uHasNight;
uniform sampler2D uNightMap;
uniform float uTwilightGain;
${n}
${s()}
`;e.fragmentShader=e.fragmentShader.replace(`void main() {`,`${r}
void main() {`)}function g(e,t){let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),t(r,i)},function(e){let t=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>`${t()}|real-earth`}(e),e.needsUpdate=!0,e.userData[p]=!0}var _=`
void main() {
  reBase = vec3(1.0);
  reImageryStraight = vec3(1.0);
  reImageryCover = 0.0;
  reScienceStraight = vec3(0.0);
  reScienceCover = 0.0;
`,v=`
#if UNROLLED_LOOP_INDEX == 0
  reImageryStraight = tint.rgb;
  reImageryCover = tint.a;
#else
  reScienceStraight = tint.rgb * tint.a + reScienceStraight * (1.0 - tint.a);
  reScienceCover = tint.a + reScienceCover * (1.0 - tint.a);
#endif
tint.rgb *= tint.a;
diffuseColor = tint + diffuseColor * (1.0 - tint.a);
`,y=`
vec3 imagery = mix(reBase, reImageryStraight, clamp(reImageryCover, 0.0, 1.0));
if (reImageryCover <= 0.0 && reScienceCover <= 0.0) {
  imagery = diffuseColor.rgb;
}
vec3 nightLights = reNightCityLights(vNightWorld, uHasNight);
if (uPhotoFlat > 0.5 || uNightLightsFlat > 0.5) {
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
`,b=`
if (uNightLightsFlat > 0.5) {
  outgoingLight = diffuseColor.rgb;
} else if (uRealLight > 0.5) {
  if (diffuseColor.a < 0.02) {
    // The colour map leaves water empty, so the bright daytime photo shows
    // through. Cover that hole with the same sun. Day stays clear so the
    // photograph is unchanged. Night becomes the dark sea.
    vec3 sea = reShade(vec3(${u.r}, ${u.g}, ${u.b}), uSunScience, 0.0, 0.0, RE_NIGHT_FLOOR, 0.0, vec3(0.0), normal, vViewPosition);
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
`,x=!1;function S(e,t){e.userData[p]||g(e,e=>{h(e,t,`
varying vec3 vNightWorld;
vec3 reBase;
vec3 reImageryStraight;
float reImageryCover;
vec3 reScienceStraight;
float reScienceCover;
`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader.includes(`void main() {`)&&(e.fragmentShader=e.fragmentShader.replace(`void main() {`,_),e.fragmentShader.includes(`vec4 tint;`)&&(e.fragmentShader=e.fragmentShader.replace(`vec4 tint;`,`vec4 tint;
	reBase = diffuseColor.rgb;`)),m.test(e.fragmentShader)?e.fragmentShader=e.fragmentShader.replace(m,v):x||(x=!0,console.warn(`RoamingEye: terrain lighting could not find the imagery overlay blend`)),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,y))})}var C=`
if (uNightLightsFlat > 0.5) {
  outgoingLight = diffuseColor.rgb;
} else if (uRealLight > 0.5) {
  vec3 nrm = normalize(mat3(viewMatrix) * normalize(vReWorld));
  vec3 viewPos = -(viewMatrix * vec4(vReWorld, 1.0)).xyz;
  vec3 nightLights = reNightCityLights(vReWorld, uHasNight);
  float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
  outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, nightFloor, 1.0, nightLights, nrm, viewPos);
}
#include <opaque_fragment>
`;function w(e,t){e.userData[p]||g(e,e=>{h(e,t,`varying vec3 vReWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vReWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vReWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,C)})}var T=null;function E(){return T}var D=new n(5,3,5),O=new n;function k(e,t){return t.set(e.x,e.y,e.z)}function A(s){let u={uSunImagery:{value:new n(1,0,0)},uSunScience:{value:new n(1,0,0)},uRealLight:{value:1},uPhotoFlat:{value:0},uNightLightsFlat:{value:0},uScienceLight:{value:0},uNightEmissive:{value:0},uHasNight:{value:0},uNightMap:{value:function(){let n=new Uint8Array([0,0,0,255]),a=new r(n,1,1,i);return a.colorSpace=t,a.magFilter=e,a.minFilter=e,a.needsUpdate=!0,a}()},uTwilightGain:{value:c}};{let e=s.earthMaterial,t=u;e.userData[p]||g(e,e=>{h(e,t,`varying vec3 vNightWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,b)})}let m=!1,_={satellite:{x:1,y:0,z:0},monthly:null,shown:{x:1,y:0,z:0}},v=()=>{let e=s.getRealLight(),t=s.getScienceLight();u.uRealLight.value=+!!e,u.uScienceLight.value=+!!t,u.uNightLightsFlat.value=+!!l(s.getLayerId()),u.uTwilightGain.value=f()?.64:c;let n=s.getTerrain()?.dataCover;u.uPhotoFlat.value=+(n!=null&&n<.2);let r=s.getClock(),i=o(r),p=a(i.satellite),h=i.monthly?a(i.monthly):null,g=t&&h?h:p;if(_={satellite:p,monthly:h,shown:g},k(g,u.uSunImagery.value),k(g,u.uSunScience.value),e?(s.sunLight.position.copy(k(g,O)).multiplyScalar(8),d(g.x,g.y,g.z)):(s.sunLight.position.copy(D),d(D.x,D.y,D.z)),!m){let e=s.getTerrain();e&&(m=!0,e.setRealLightPatch(e=>{S(e,u)}))}s.getScienceRoot().traverse(e=>{let t=e;if(!t.isMesh)return;let n=Array.isArray(t.material)?t.material:[t.material];for(let e of n)`isMeshBasicMaterial`in e&&e.isMeshBasicMaterial===!0&&w(e,u)})},y=s.scene.onBeforeRender;s.scene.onBeforeRender=function(e,t,n,r,i,a){y.call(this,e,t,n,r,i,a),v()};let x={setNightEmissive(e){u.uNightEmissive.value=e},setNightMap(e){e.flipY=!0,u.uNightMap.value=e,u.uHasNight.value=1},illumination:()=>_};return T=x,v(),x}export{E as n,A as t};