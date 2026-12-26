var e={r:.01,g:.07,b:.12},t=-.22,n=.32,r=-.28,i=-.04,a=.04,o=.22,s={r:1,g:.42,b:.16},c=.38,l={r:.86,g:.93,b:1.08},u=.05,d=.28,f=.02,p=.1,m=.85,h={r:1,g:.96,b:.88},g=.92,_=.78,v=1.2,y=.04,b=3.4,x={r:.72,g:.86,b:1},S=.22,C=.22,w=.62,T=1.6;function E(){return`
const float RE_NIGHT_FLOOR = 0.1;
const float RE_SCIENCE_FLOOR = 0.045;
const float RE_MAP_NIGHT_FLOOR = 0.14;
const float RE_CITY_DAY_CUTOFF = ${S};
float reDayFactor(vec3 nrm, vec3 sunWorld) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  float ndl = dot(normalize(nrm), sunV);
  return smoothstep(${t}, ${n}, ndl);
}
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${T.toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${C}, ${w}, luma);
  // nightLights.ts is a 1024x512 map. fwidth is texels per pixel; invert
  // it to learn how many pixels one city texel covers. A zero derivative
  // (a flat triangle) keeps the lights rather than blanking the night side.
  float span = max(fwidth(u) * 1024.0, fwidth(v) * 512.0);
  float pixels = span > 0.0 ? 1.0 / span : 1.0;
  float detail = 1.0 - smoothstep(2.0, 5.0, pixels);
  return raw * vec3(1.15, 0.92, 0.62) * city * ${T.toFixed(2)} * detail;
}
vec3 reShade(vec3 albedo, vec3 sunWorld, float glintOn, float emissive, float nightFloor, float coolNight, vec3 nightLights, vec3 nrm, vec3 viewPos) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  vec3 n = normalize(nrm);
  float ndl = dot(n, sunV);
  float day = smoothstep(${t}, ${n}, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${l.r}, ${l.g}, ${l.b}), vec3(1.0), day);
  float tw = smoothstep(${r}, ${i}, ndl)
    * (1.0 - smoothstep(${a}, ${o}, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 viewDir = normalize(viewPos);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float photo = clamp(glintOn, 0.0, 1.0);
  float limbFloor = mix(${g}, ${_}, photo);
  float limbShade = mix(limbFloor, 1.0, pow(ndv, ${v}));
  vec3 color = albedo * shade * tint * limbShade;
  color += vec3(${s.r}, ${s.g}, ${s.b}) * tw * uTwilightGain * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${u}, ${d}, luma))
    * smoothstep(${f}, ${p}, blue);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
  color += vec3(${h.r}, ${h.g}, ${h.b}) * spec * water * day * glintOn * ${m};
  float sheen = pow(1.0 - ndv, ${b}) * water * photo * ${y};
  color += vec3(${x.r}, ${x.g}, ${x.b}) * sheen;
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`}function D(){return`
vec3 orbN = normalize(vPhotoWorld);
vec3 orbView = normalize(cameraPosition - vPhotoWorld);
float orbNdv = clamp(dot(orbN, orbView), 0.0, 1.0);
float orbLimb = mix(${_}, 1.0, pow(orbNdv, ${v}));
float orbLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
float orbBlue = diffuseColor.b - max(diffuseColor.r, diffuseColor.g);
float orbWater = (1.0 - smoothstep(${u}, ${d}, orbLuma))
  * smoothstep(${f}, ${p}, orbBlue);
float orbSheen = pow(1.0 - orbNdv, ${b}) * orbWater * ${y};
diffuseColor.rgb = diffuseColor.rgb * orbLimb + vec3(${x.r}, ${x.g}, ${x.b}) * orbSheen;
`}export{E as i,c as n,D as r,e as t};