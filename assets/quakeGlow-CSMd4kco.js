import{S as e,c as t,ft as n,p as r,wt as i}from"./three-DX2GE8Oc.js";import{n as a}from"./geo-CliUkK_C.js";import{dt as o,gt as s}from"./records-DWVoRnLD.js";var c=4.5;function l(e){let t=Math.min(1,Math.max(0,((Number.isFinite(e)?e:c)-c)/3));return Math.round(34+t*38)}function u(e){return Math.round(l(e)*1.75)}function d(e,t){if(!Number.isFinite(e)||!Number.isFinite(t))return!1;let n=t-e;return n>=0&&n<=36e5}function f(e){let t=0;for(let n=1;n<e.length;n+=1){let r=e[n],i=e[t];r!==void 0&&i!==void 0&&r>i&&(t=n)}return t}var p=`
  attribute float aSize;
  attribute float aPulse;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  void main() {
    vColor = aColor;
    vPulseOn = aPulse;
    vWave = 0.5 + 0.5 * sin(uTime * 1.7);
    float scale = mix(1.0, 0.88 + 0.24 * vWave, aPulse);
    gl_PointSize = aSize * uPixelRatio * scale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,m=`
  varying vec3 vColor;
  varying float vPulseOn;
  varying float vWave;
  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float core = smoothstep(0.28, 0.02, d);
    float body = smoothstep(0.62, 0.16, d);
    float rim = smoothstep(0.48, 0.66, d) * smoothstep(0.9, 0.68, d);
    float halo = smoothstep(1.0, 0.62, d);
    vec3 rgb = mix(vColor, vec3(1.0), core);
    rgb = mix(rgb, vec3(0.02, 0.025, 0.04), rim);
    float alpha = max(body, rim * 0.92);
    alpha = max(alpha, halo * 0.34);
    alpha *= mix(1.0, 0.72 + 0.28 * vWave, vPulseOn);
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }
`,h=`
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float band = smoothstep(0.68, 0.8, d) * smoothstep(1.0, 0.86, d);
    if (band < 0.03) discard;
    float lip = smoothstep(0.84, 0.98, d);
    vec3 rgb = mix(vec3(1.0), vec3(0.02, 0.03, 0.05), lip);
    gl_FragColor = vec4(rgb, band * 0.85);
    #include <colorspace_fragment>
  }
`;function g(){if(typeof window>`u`)return 1;let e=window.devicePixelRatio||1;return Math.min(e,2)}function _(e,t){return new i({transparent:!0,depthWrite:!1,toneMapped:!1,uniforms:{uTime:{value:0},uPixelRatio:{value:t}},vertexShader:p,fragmentShader:e})}function v(i,c,p,v){if(c.length===0)return null;let y=g(),b=[],x=[],S=[],C=[],w=new r;for(let e of c){let t=a(e.lat,e.lon,p);b.push(t.x,t.y,t.z),w.set(o[s(e.depthKm)]),x.push(w.r,w.g,w.b),S.push(l(e.magnitude)),C.push(+!!d(e.time,v))}let T=new t;T.setAttribute(`position`,new e(b,3)),T.setAttribute(`aColor`,new e(x,3)),T.setAttribute(`aSize`,new e(S,1)),T.setAttribute(`aPulse`,new e(C,1));let E=_(m,y),D=new n(T,E);D.renderOrder=2,D.frustumCulled=!1;let O=f(c.map(e=>e.magnitude)),k=new t,A=O*3;k.setAttribute(`position`,new e([b[A]??0,b[A+1]??0,b[A+2]??0],3)),k.setAttribute(`aColor`,new e([1,1,1],3)),k.setAttribute(`aSize`,new e([u(c[O]?.magnitude??0)],1)),k.setAttribute(`aPulse`,new e([0],1));let j=_(h,y),M=new n(k,j);return M.renderOrder=3,M.frustumCulled=!1,i.add(D),i.add(M),{points:D,ring:M,quakes:c,tick(e){let t=g();E.uniforms.uTime.value=e*.001,E.uniforms.uPixelRatio.value!==t&&(E.uniforms.uPixelRatio.value=t,j.uniforms.uPixelRatio.value=t)},dispose(){D.removeFromParent(),M.removeFromParent(),T.dispose(),k.dispose(),E.dispose(),j.dispose()}}}export{v as mountQuakeGlow};