import{Bt as e,S as t,Vt as n,X as r,c as i,p as a,wt as o}from"./three-DX2GE8Oc.js";import{n as s}from"./geo-CliUkK_C.js";var c=`
  attribute vec3 start;
  attribute vec3 end;
  attribute float side;
  attribute float along;
  uniform float uWidth;
  uniform vec2 uResolution;
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  void main() {
    vec4 clipA = projectionMatrix * modelViewMatrix * vec4(start, 1.0);
    vec4 clipB = projectionMatrix * modelViewMatrix * vec4(end, 1.0);
    vec2 ndcA = clipA.xy / clipA.w;
    vec2 ndcB = clipB.xy / clipB.w;
    vec2 dir = ndcB - ndcA;
    vec2 px = vec2(2.0 / max(uResolution.x, 1.0), 2.0 / max(uResolution.y, 1.0));
    vec2 dirPx = dir / px;
    float segPx = length(dirPx);
    vec2 alongDir = segPx < 0.25 ? vec2(1.0, 0.0) : dirPx / segPx;
    vec2 nrm = vec2(-alongDir.y, alongDir.x);
    // Half the stroke, plus a fringe so the antialias has pixels to land in.
    float reach = max(uWidth, 0.5) * 0.5 + 1.35;
    float across = side * reach;
    float alongPx = mix(-reach, segPx + reach, along);
    float onSeg = clamp(alongPx, 0.0, max(segPx, 0.001));
    float t = segPx < 0.25 ? along : onSeg / segPx;
    vec4 clip = mix(clipA, clipB, clamp(t, 0.0, 1.0));
    vec2 shiftPx = nrm * across + alongDir * (alongPx - onSeg);
    gl_Position = vec4(clip.xy + shiftPx * px * clip.w, clip.z, clip.w);
    vAcross = across;
    vAlong = alongPx;
    vSeg = segPx;
    vec3 world = mix(start, end, clamp(t, 0.0, 1.0));
    vFacing = dot(normalize(world), normalize(cameraPosition));
  }
`,l=`
  varying float vAcross;
  varying float vAlong;
  varying float vSeg;
  varying float vFacing;
  uniform float uWidth;
  uniform vec3 uCore;
  uniform vec3 uHalo;
  uniform float uOpacity;
  void main() {
    if (uOpacity < 0.02 || vFacing < 0.02) discard;
    float dist = abs(vAcross);
    if (vAlong < 0.0) dist = length(vec2(vAlong, vAcross));
    else if (vAlong > vSeg) dist = length(vec2(vAlong - vSeg, vAcross));
    // One device pixel of softness at any pixel ratio. fwidth is in CSS
    // pixels per fragment, so a 3x screen keeps a crisp edge.
    float aa = max(fwidth(dist), 0.45);
    float haloR = max(uWidth, 0.5) * 0.5;
    float coreR = haloR * 0.42;
    float haloA = 1.0 - smoothstep(haloR - aa, haloR + aa, dist);
    float coreA = 1.0 - smoothstep(coreR - aa, coreR + aa, dist);
    if (haloA < 0.02) discard;
    vec3 color = mix(uHalo, uCore, coreA);
    float alpha = haloA * mix(0.5, 0.92, coreA) * uOpacity;
    gl_FragColor = vec4(color, alpha);
  }
`,u=[[-1,0],[1,0],[-1,1],[-1,1],[1,0],[1,1]],d=.35,f=.055;function p(e,t,n,r,i,a,o){let s=Math.sin((1-r)*i)/a,c=Math.sin(r*i)/a;e.set((t.x*s+n.x*c)*o,(t.y*s+n.y*c)*o,(t.z*s+n.z*c)*o)}function m(m,h,g){let _=[],v=[],y=[],b=[],x=new n,S=new n,C=new n,w=new n,T=new n,E=new n,D=()=>{for(let[e,t]of u)_.push(T.x,T.y,T.z),v.push(E.x,E.y,E.z),y.push(e),b.push(t)};for(let e of m)for(let t=0;t+1<e.length;t++){let n=e[t],r=e[t+1];if(!n||!r)continue;x.copy(s(n[1],n[0],h)),S.copy(s(r[1],r[0],h));let i=x.angleTo(S);if(i>d||i<1e-5)continue;C.copy(x).normalize(),w.copy(S).normalize();let a=Math.max(1,Math.ceil(i/f)),o=Math.sin(i);for(let e=0;e<a;e++)p(T,C,w,e/a,i,o,h),p(E,C,w,(e+1)/a,i,o,h),D()}if(_.length===0)return null;let O=new i;O.setAttribute(`position`,new t(_,3)),O.setAttribute(`start`,new t(_,3)),O.setAttribute(`end`,new t(v,3)),O.setAttribute(`side`,new t(y,1)),O.setAttribute(`along`,new t(b,1));let k=new o({transparent:!0,depthWrite:!1,depthTest:!1,side:2,toneMapped:!1,uniforms:{uWidth:{value:g.widthPx},uResolution:{value:new e(typeof window>`u`?1:window.innerWidth,typeof window>`u`?1:window.innerHeight)},uCore:{value:new a(g.core)},uHalo:{value:new a(g.halo)},uOpacity:{value:1}},vertexShader:c,fragmentShader:l}),A=new r(O,k);return A.frustumCulled=!1,A.renderOrder=2,A}function h(e,t,n){e.traverse(e=>{let r=e.material;r instanceof o&&r.uniforms.uResolution&&r.uniforms.uResolution.value.set(t,n)})}function g(e,t){let n=t>.02;e.traverse(e=>{let r=e.material;r instanceof o&&r.uniforms.uOpacity&&(r.uniforms.uOpacity.value=t,e.visible=n)})}export{m as haloLineMesh,g as setHaloOpacity,h as setHaloResolution};