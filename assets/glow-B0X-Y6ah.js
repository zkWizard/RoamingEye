import{Tt as e,Ut as t,Z as n,kt as r}from"./three-CMNgX_0s.js";import{i,n as a,o,t as s}from"./oval-BArnoQcq.js";var c=`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = normalize(world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,l=`
uniform vec3 uNorthPole;
uniform vec3 uSouthPole;
uniform float uPoleward;
uniform float uPeak;
uniform float uEquatorward;
uniform float uBrightness;
uniform float uTime;
varying vec3 vWorld;

float band(float magLat) {
  float halfWidth = max(0.5 * (uPoleward - uEquatorward), 0.8);
  float dist = abs(magLat - uPeak) / halfWidth;
  float core = smoothstep(1.05, 0.12, dist);
  float veil = smoothstep(1.45, 0.55, dist) * 0.45;
  return max(core, veil);
}

void main() {
  vec3 p = normalize(vWorld);
  float north = degrees(asin(clamp(dot(p, uNorthPole), -1.0, 1.0)));
  float south = degrees(asin(clamp(dot(p, uSouthPole), -1.0, 1.0)));
  float glow = max(band(north), band(south));
  if (glow <= 0.01) discard;
  float pulse = 0.88 + 0.12 * sin(uTime * 1.4 + p.x * 8.0 + p.z * 6.0);
  float edge = smoothstep(uEquatorward - 1.5, uPeak, max(north, south));
  vec3 green = vec3(0.25, 1.0, 0.48);
  vec3 violet = vec3(0.62, 0.38, 1.0);
  vec3 color = mix(violet, green, edge);
  float alpha = glow * uBrightness * pulse * 0.82;
  gl_FragColor = vec4(color * (0.75 + glow), alpha);
}
`;function u(e,n){let r=i(e,n);return new t(r.x,r.y,r.z)}function d(t){let i=new e({uniforms:{uNorthPole:{value:u(s.lat,s.lon)},uSouthPole:{value:u(a.lat,a.lon)},uPoleward:{value:74},uPeak:{value:70},uEquatorward:{value:66},uBrightness:{value:.5},uTime:{value:0}},vertexShader:c,fragmentShader:l,transparent:!0,depthWrite:!1,blending:2,toneMapped:!1}),d=new n(new r(1.02,96,96),i);return d.name=`aurora-glow`,d.renderOrder=3,d.frustumCulled=!1,d.visible=!1,t.add(d),{setActivity(e){let t=o(e);i.uniforms.uPoleward.value=t.poleward,i.uniforms.uPeak.value=t.peak,i.uniforms.uEquatorward.value=t.equatorward,i.uniforms.uBrightness.value=t.brightness},setVisible(e){d.visible=e},tick(e){i.uniforms.uTime.value=e/1e3},dispose(){t.remove(d),d.geometry.dispose(),i.dispose()}}}export{d as mountAuroraGlow};