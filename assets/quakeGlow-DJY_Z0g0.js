import{S as e,c as t,ft as n,p as r,wt as i}from"./three-DX2GE8Oc.js";import{n as a}from"./geo-CliUkK_C.js";import{dt as o,gt as s}from"./records-DOwFfJrY.js";import{i as c,n as l,r as u,t as d}from"./quakeMarkers-D-whyn9G.js";var f=`
  attribute float aSize;
  attribute float aPulse;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  varying float vFacing;
  void main() {
    vColor = aColor;
    vPulseOn = aPulse;
    vWave = 0.5 + 0.5 * sin(uTime * 1.7);
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vec3 normal = normalize(mat3(modelViewMatrix) * position);
    vFacing = dot(normal, normalize(-viewPosition.xyz));
    float scale = mix(1.0, 0.92 + 0.16 * vWave, aPulse);
    gl_PointSize = aSize * uPixelRatio * scale;
    gl_Position = projectionMatrix * viewPosition;
  }
`,p=`
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  varying float vFacing;
  void main() {
    if (vFacing < 0.05) discard;
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float disc = smoothstep(0.78, 0.5, d);
    float glow = smoothstep(1.0, 0.4, d);
    vec3 rgb = vColor * mix(0.9, 1.15, disc);
    float alpha = max(disc * 0.96, glow * 0.4);
    alpha *= mix(1.0, 0.78 + 0.22 * vWave, vPulseOn);
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`,m=`
  varying float vFacing;
  void main() {
    if (vFacing < 0.05) discard;
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float band = smoothstep(0.7, 0.84, d) * smoothstep(1.0, 0.9, d);
    if (band < 0.04) discard;
    gl_FragColor = vec4(0.96, 0.97, 0.98, band * 0.72);
    #include <colorspace_fragment>
  }
`;function h(){if(typeof window>`u`)return 1;let e=window.devicePixelRatio||1;return Math.min(e,2)}function g(e,t){return new i({transparent:!0,depthWrite:!1,depthTest:!1,toneMapped:!1,uniforms:{uTime:{value:0},uPixelRatio:{value:t}},vertexShader:f,fragmentShader:e})}function _(i,f,_,v){if(f.length===0)return null;let y=h(),b=[],x=[],S=[],C=[],w=new r;for(let e of f){let t=a(e.lat,e.lon,_);b.push(t.x,t.y,t.z),w.set(o[s(e.depthKm)]),x.push(w.r,w.g,w.b),S.push(d(e.magnitude)),C.push(+!!c(e.time,v))}let T=new t;T.setAttribute(`position`,new e(b,3)),T.setAttribute(`aColor`,new e(x,3)),T.setAttribute(`aSize`,new e(S,1)),T.setAttribute(`aPulse`,new e(C,1));let E=g(p,y),D=new n(T,E);D.renderOrder=2,D.frustumCulled=!1;let O=u(f.map(e=>e.magnitude)),k=new t,A=O*3;k.setAttribute(`position`,new e([b[A]??0,b[A+1]??0,b[A+2]??0],3)),k.setAttribute(`aColor`,new e([1,1,1],3)),k.setAttribute(`aSize`,new e([l(f[O]?.magnitude??0)],1)),k.setAttribute(`aPulse`,new e([0],1));let j=g(m,y),M=new n(k,j);return M.renderOrder=3,M.frustumCulled=!1,i.add(D),i.add(M),{points:D,ring:M,quakes:f,tick(e){let t=h();E.uniforms.uTime.value=e*.001,E.uniforms.uPixelRatio.value!==t&&(E.uniforms.uPixelRatio.value=t,j.uniforms.uPixelRatio.value=t)},dispose(){D.removeFromParent(),M.removeFromParent(),T.dispose(),k.dispose(),E.dispose(),j.dispose()}}}export{_ as mountQuakeGlow};