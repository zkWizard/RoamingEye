function e(e){return e===`nightlights`}var t={r:.01,g:.07,b:.12},n=-.22,r=.32,i=-.28,a=-.04,o=.04,s=.22,c={r:1,g:.42,b:.16},l=.38,u={r:.86,g:.93,b:1.08},d=.05,f=.28,p=.02,m=.1,h=.85,g={r:1,g:.96,b:.88},_=.92,v=.78,y=1.2,b=.04,x=3.4,S={r:.72,g:.86,b:1},C=.22,w=.22,T=.62,E=1.6;function D(){return`
const float RE_NIGHT_FLOOR = 0.1;
const float RE_SCIENCE_FLOOR = 0.045;
const float RE_MAP_NIGHT_FLOOR = 0.14;
const float RE_CITY_DAY_CUTOFF = ${C};
float reDayFactor(vec3 nrm, vec3 sunWorld) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  float ndl = dot(normalize(nrm), sunV);
  return smoothstep(${n}, ${r}, ndl);
}
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${E.toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${w}, ${T}, luma);
  // nightLights.ts is a 1024x512 map. fwidth is texels per pixel; invert
  // it to learn how many pixels one city texel covers. A zero derivative
  // (a flat triangle) keeps the lights rather than blanking the night side.
  float span = max(fwidth(u) * 1024.0, fwidth(v) * 512.0);
  float pixels = span > 0.0 ? 1.0 / span : 1.0;
  float detail = 1.0 - smoothstep(2.0, 5.0, pixels);
  return raw * vec3(1.15, 0.92, 0.62) * city * ${E.toFixed(2)} * detail;
}
vec3 reShade(vec3 albedo, vec3 sunWorld, float glintOn, float emissive, float nightFloor, float coolNight, vec3 nightLights, vec3 nrm, vec3 viewPos) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  vec3 n = normalize(nrm);
  float ndl = dot(n, sunV);
  float day = smoothstep(${n}, ${r}, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${u.r}, ${u.g}, ${u.b}), vec3(1.0), day);
  float tw = smoothstep(${i}, ${a}, ndl)
    * (1.0 - smoothstep(${o}, ${s}, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 viewDir = normalize(viewPos);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float photo = clamp(glintOn, 0.0, 1.0);
  float limbFloor = mix(${_}, ${v}, photo);
  float limbShade = mix(limbFloor, 1.0, pow(ndv, ${y}));
  vec3 color = albedo * shade * tint * limbShade;
  color += vec3(${c.r}, ${c.g}, ${c.b}) * tw * uTwilightGain * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${d}, ${f}, luma))
    * smoothstep(${p}, ${m}, blue);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
  color += vec3(${g.r}, ${g.g}, ${g.b}) * spec * water * day * glintOn * ${h};
  float sheen = pow(1.0 - ndv, ${x}) * water * photo * ${b};
  color += vec3(${S.r}, ${S.g}, ${S.b}) * sheen;
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`}function O(){return`
vec3 orbN = normalize(vPhotoWorld);
vec3 orbView = normalize(cameraPosition - vPhotoWorld);
float orbNdv = clamp(dot(orbN, orbView), 0.0, 1.0);
float orbLimb = mix(${v}, 1.0, pow(orbNdv, ${y}));
float orbLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
float orbBlue = diffuseColor.b - max(diffuseColor.r, diffuseColor.g);
float orbWater = (1.0 - smoothstep(${d}, ${f}, orbLuma))
  * smoothstep(${p}, ${m}, orbBlue);
float orbSheen = pow(1.0 - orbNdv, ${x}) * orbWater * ${b};
diffuseColor.rgb = diffuseColor.rgb * orbLimb + vec3(${S.r}, ${S.g}, ${S.b}) * orbSheen;
`}export{D as a,O as i,l as n,e as r,t};