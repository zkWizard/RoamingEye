import{St as e,Vt as t,_t as n,h as r,z as i}from"./three-DX2GE8Oc.js";import{i as a,n as o}from"./solar-CAnSb7oA.js";import{r as s,t as c}from"./realLight-egyiHOEp.js";import{n as l}from"./buildings-C4H9COvY.js";var u=`realEarth`,d=/tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/;function f(){return{uSunImagery:{value:new t(1,0,0)},uSunScience:{value:new t(1,0,0)},uRealLight:{value:1},uPhotoFlat:{value:0},uScienceLight:{value:0},uNightEmissive:{value:0},uHasNight:{value:0},uNightMap:{value:p()}}}function p(){let t=new Uint8Array([0,0,0,255]),a=new r(t,1,1,n);return a.colorSpace=e,a.magFilter=i,a.minFilter=i,a.needsUpdate=!0,a}function m(e,t,n){e.uniforms.uSunImagery=t.uSunImagery,e.uniforms.uSunScience=t.uSunScience,e.uniforms.uRealLight=t.uRealLight,e.uniforms.uPhotoFlat=t.uPhotoFlat,e.uniforms.uScienceLight=t.uScienceLight,e.uniforms.uNightEmissive=t.uNightEmissive,e.uniforms.uHasNight=t.uHasNight,e.uniforms.uNightMap=t.uNightMap;let r=`
uniform vec3 uSunImagery;
uniform vec3 uSunScience;
uniform float uRealLight;
uniform float uPhotoFlat;
uniform float uScienceLight;
uniform float uNightEmissive;
uniform float uHasNight;
uniform sampler2D uNightMap;
${n}
${s()}
`;e.fragmentShader=e.fragmentShader.replace(`void main() {`,`${r}\nvoid main() {`)}function h(e){let t=e.customProgramCacheKey.bind(e);e.customProgramCacheKey=()=>`${t()}|real-earth`}function g(e,t){let n=e.onBeforeCompile;e.onBeforeCompile=(r,i)=>{n.call(e,r,i),t(r,i)},h(e),e.needsUpdate=!0,e.userData[u]=!0}var _=`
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
    float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
    sci = reShade(sci, uSunScience, 0.0, 0.0, nightFloor, 1.0, vec3(0.0), normal, vViewPosition);
    outc = sci * reScienceCover + lit * (1.0 - reScienceCover);
  }
  outgoingLight = outc;
}
#include <opaque_fragment>
`,b=`
if (uRealLight > 0.5) {
  if (diffuseColor.a < 0.02) {
    // The colour map leaves water empty, so the bright daytime photo shows
    // through. Cover that hole with the same sun. Day stays clear so the
    // photograph is unchanged. Night becomes the dark sea.
    vec3 sea = reShade(vec3(${c.r}, ${c.g}, ${c.b}), uSunScience, 0.0, 0.0, RE_NIGHT_FLOOR, 0.0, vec3(0.0), normal, vViewPosition);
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
`,x=!1;function S(e,t){e.userData[u]||g(e,e=>{m(e,t,`
vec3 reBase;
vec3 reImageryStraight;
float reImageryCover;
vec3 reScienceStraight;
float reScienceCover;
`),e.fragmentShader.includes(`void main() {`)&&(e.fragmentShader=e.fragmentShader.replace(`void main() {`,_),e.fragmentShader.includes(`vec4 tint;`)&&(e.fragmentShader=e.fragmentShader.replace(`vec4 tint;`,`vec4 tint;
	reBase = diffuseColor.rgb;`)),d.test(e.fragmentShader)?e.fragmentShader=e.fragmentShader.replace(d,v):x||(x=!0,console.warn(`RoamingEye: terrain lighting could not find the imagery overlay blend`)),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,y))})}function C(e,t){e.userData[u]||g(e,e=>{m(e,t,`varying vec3 vNightWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vNightWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vNightWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,b)})}var w=`
if (uRealLight > 0.5) {
  vec3 nrm = normalize(mat3(viewMatrix) * normalize(vReWorld));
  vec3 viewPos = -(viewMatrix * vec4(vReWorld, 1.0)).xyz;
  vec3 nightLights = reNightCityLights(vReWorld, uHasNight);
  float nightFloor = uScienceLight > 0.5 ? RE_SCIENCE_FLOOR : RE_MAP_NIGHT_FLOOR;
  outgoingLight = reShade(diffuseColor.rgb, uSunScience, 0.0, 0.0, nightFloor, 1.0, nightLights, nrm, viewPos);
}
#include <opaque_fragment>
`;function T(e,t){e.userData[u]||g(e,e=>{m(e,t,`varying vec3 vReWorld;`),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vReWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
	vReWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,w)})}var E=null;function D(){return E}var O=new t(5,3,5),k=new t;function A(e,t){return t.set(e.x,e.y,e.z)}function j(e){let t=f();C(e.earthMaterial,t);let n=!1,r={satellite:{x:1,y:0,z:0},monthly:null,shown:{x:1,y:0,z:0}},i=()=>{let i=e.getRealLight(),s=e.getScienceLight();t.uRealLight.value=+!!i,t.uScienceLight.value=+!!s;let c=e.getTerrain()?.dataCover;t.uPhotoFlat.value=+(c!=null&&c<.2);let u=e.getClock(),d=o(u),f=a(d.satellite),p=d.monthly?a(d.monthly):null,m=s&&p?p:f;if(r={satellite:f,monthly:p,shown:m},A(m,t.uSunImagery.value),A(m,t.uSunScience.value),i?(e.sunLight.position.copy(A(m,k)).multiplyScalar(8),l(m.x,m.y,m.z)):(e.sunLight.position.copy(O),l(O.x,O.y,O.z)),!n){let r=e.getTerrain();r&&(n=!0,r.setRealLightPatch(e=>{S(e,t)}))}e.getScienceRoot().traverse(e=>{let n=e;if(!n.isMesh)return;let r=Array.isArray(n.material)?n.material:[n.material];for(let e of r)`isMeshBasicMaterial`in e&&e.isMeshBasicMaterial===!0&&T(e,t)})},s=e.scene.onBeforeRender;e.scene.onBeforeRender=function(e,t,n,r,a,o){s.call(this,e,t,n,r,a,o),i()};let c={setNightEmissive(e){t.uNightEmissive.value=e},setNightMap(e){e.flipY=!0,t.uNightMap.value=e,t.uHasNight.value=1},illumination:()=>r};return E=c,i(),c}export{D as n,j as t};