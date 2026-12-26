import{Ct as e,Tt as t,Ut as n,c as r,pt as i,s as a}from"./three-CMNgX_0s.js";import{n as o}from"./Sun-CwV-p1Or.js";var s=[.14,.36,1],c=[.58,.8,1],l=[1,.46,.26],u=2.6,d=.06,f=.28,p=.92,m=.55,h=1.06,g=1.09,_=-.08,v=.4,y=-.6,b=-.08,x=.02,S=.14,C=.12;function w(e){return e===`light`?{gain:m,rimPower:5,airWeight:f,stars:!1,shellScale:g}:{gain:p,rimPower:8,airWeight:d,stars:!0,shellScale:h}}var T=2*S*S;function E(){return`
    varying float vRim;
    varying float vSun;
    uniform float uGain;
    uniform float uRimPower;
    uniform float uAirWeight;
    void main() {
      float day = smoothstep(${_}, ${v}, vSun);
      float night = 1.0 - smoothstep(${y}, ${b}, vSun);
      float twilight = exp(-pow(vSun - ${x}, 2.0) / ${T});
      float warmMix = min(1.0, twilight * (1.0 - night * 0.35));
      float rim = clamp(vRim, 0.0, 1.0);
      float fringe = pow(rim, 4.0);
      vec3 rayleigh = mix(
        vec3(${s[0]}, ${s[1]}, ${s[2]}),
        vec3(${c[0]}, ${c[1]}, ${c[2]}),
        fringe
      );
      vec3 color = mix(
        rayleigh,
        vec3(${l[0]}, ${l[1]}, ${l[2]}),
        warmMix
      );
      float edge = pow(rim, uRimPower);
      float air = pow(rim, ${u}) * uAirWeight;
      float limb = min(1.0, edge + air);
      float alpha = limb * (0.05 + 0.95 * day) * mix(${C}, 1.0, 1.0 - night) * uGain;
      gl_FragColor = vec4(color, alpha);
    }
  `}var D=6e3,O=20901;function k(e){let t=e>>>0;return()=>{t|=0,t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function A(e=D,t=O){let n=k(t),r=new Float32Array(e*3),i=new Float32Array(e);for(let t=0;t<e;t++){let e=40+n()*30,a=n()*Math.PI*2,o=Math.acos(2*n()-1),s=Math.sin(o);r[t*3]=e*s*Math.cos(a),r[t*3+1]=e*s*Math.sin(a),r[t*3+2]=e*Math.cos(o),i[t]=.04+.96*n()**8}return{positions:r,brightness:i}}var j=`
  attribute float aBright;
  varying float vBright;
  void main() {
    vBright = aBright;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aBright * 70.0 / -mv.z, 0.35, 1.7);
    gl_Position = projectionMatrix * mv;
  }
`,M=`
  varying float vBright;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float disk = dot(p, p);
    if (disk > 1.0) discard;
    float glow = exp(-disk * 5.0) * vBright;
    gl_FragColor = vec4(0.93, 0.95, 1.0, glow);
  }
`;function N(){let e=A(),n=new r;n.setAttribute(`position`,new a(e.positions,3)),n.setAttribute(`aBright`,new a(e.brightness,1));let o=new t({transparent:!0,depthWrite:!1,toneMapped:!1,vertexShader:j,fragmentShader:M}),s=new i(n,o);return s.name=`starfield`,s.frustumCulled=!1,s}var P=`
  varying float vRim;
  varying float vSun;
  uniform vec3 uSun;
  void main() {
    vec3 n = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
    vSun = dot(normalize(position), normalize(uSun));
    gl_Position = projectionMatrix * mv;
  }
`;function F(e){let r=new n(1,.15,.35),i=w(`dark`),a=new t({transparent:!0,side:0,blending:2,depthWrite:!1,depthTest:!1,toneMapped:!1,uniforms:{uSun:{value:r},uGain:{value:i.gain},uRimPower:{value:i.rimPower},uAirWeight:{value:i.airWeight}},vertexShader:P,fragmentShader:E()}),o=e.material;e.material=a;let s=Array.isArray(o)?o:[o];for(let e of s)e.dispose();return{setSun(e,t,n){r.set(e,t,n)},setLook(t){a.uniforms.uGain.value=t.gain,a.uniforms.uRimPower.value=t.rimPower,a.uniforms.uAirWeight.value=t.airWeight,e.scale.setScalar(t.shellScale)}}}function I(){return document.documentElement.getAttribute(`data-theme`)===`light`?`light`:`dark`}function L(e,t,n){let r=w(e);t.visible=r.stars,n.setLook(r)}function R(e){if(!(`material`in e))return null;let t=e.material;return t?Array.isArray(t)?t:[t]:null}function z(e){let t=e;for(;t;){if(t.name===`terrain-globe`)return!0;t=t.parent}return!1}function B(e,t){let n=R(e);if(n)for(let e of n)e.toneMapped!==t&&(e.toneMapped=t)}function V(e,t){let n=!1,r=null;return()=>{let i=t();n?r!==i&&e.getObjectByName(`terrain-globe`)?.traverse(e=>{B(e,!i)}):(n=!0,e.traverse(e=>{B(e,z(e)&&!i)})),r=i}}function H(t){let n=N();t.scene.add(n);let r=F(t.atmosphere);L(I(),n,r),t.renderer.outputColorSpace=e,t.renderer.toneMapping=6,t.renderer.toneMappingExposure=1;let i=V(t.scene,t.scienceOnTerrain),a=t.scene.onBeforeRender;t.scene.onBeforeRender=function(e,t,s,c,l,u){a.call(this,e,t,s,c,l,u),L(I(),n,r);let d=o()?.illumination().shown;d&&r.setSun(d.x,d.y,d.z),i()}}export{H as bootSky};