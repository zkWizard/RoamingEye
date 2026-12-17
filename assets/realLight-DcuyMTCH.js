var e={r:1,g:.42,b:.16},t=.38,n={r:.86,g:.93,b:1.08},r=.05,i=.28,a=.02,o=.1,s=.85,c={r:1,g:.96,b:.88},l=.92,u=.78,d=1.2,f=.04,p=3.4,m={r:.72,g:.86,b:1},h=.22,g=.7,_=.95;function v(){return`
const float RE_NIGHT_FLOOR = 0.25;
const float RE_SCIENCE_FLOOR = 0.045;
const float RE_CITY_DAY_CUTOFF = ${h};
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${0 .toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${g}, ${_}, luma);
  // nightLights.ts is a 1024x512 map. fwidth is texels per pixel; invert
  // it to learn how many pixels one city texel covers. A zero derivative
  // (a flat triangle) keeps the lights rather than blanking the night side.
  float span = max(fwidth(u) * 1024.0, fwidth(v) * 512.0);
  float pixels = span > 0.0 ? 1.0 / span : 1.0;
  float detail = 1.0 - smoothstep(2.0, 5.0, pixels);
  return raw * vec3(1.15, 0.92, 0.62) * city * ${0 .toFixed(2)} * detail;
}
vec3 reShade(vec3 albedo, vec3 sunWorld, float glintOn, float emissive, float nightFloor, float coolNight, vec3 nightLights, vec3 nrm, vec3 viewPos) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  vec3 n = normalize(nrm);
  float ndl = dot(n, sunV);
  float day = smoothstep(-0.22, 0.32, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${n.r}, ${n.g}, ${n.b}), vec3(1.0), day);
  float tw = smoothstep(-0.28, -0.04, ndl)
    * (1.0 - smoothstep(0.04, 0.22, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 viewDir = normalize(viewPos);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float photo = clamp(glintOn, 0.0, 1.0);
  float limbFloor = mix(${l}, ${u}, photo);
  float limbShade = mix(limbFloor, 1.0, pow(ndv, ${d}));
  vec3 color = albedo * shade * tint * limbShade;
  color += vec3(${e.r}, ${e.g}, ${e.b}) * tw * ${t} * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${r}, ${i}, luma))
    * smoothstep(${a}, ${o}, blue);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
  color += vec3(${c.r}, ${c.g}, ${c.b}) * spec * water * day * glintOn * ${s};
  float sheen = pow(1.0 - ndv, ${p}) * water * photo * ${f};
  color += vec3(${m.r}, ${m.g}, ${m.b}) * sheen;
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`}function y(){return`
vec3 orbN = normalize(vPhotoWorld);
vec3 orbView = normalize(cameraPosition - vPhotoWorld);
float orbNdv = clamp(dot(orbN, orbView), 0.0, 1.0);
float orbLimb = mix(${u}, 1.0, pow(orbNdv, ${d}));
float orbLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
float orbBlue = diffuseColor.b - max(diffuseColor.r, diffuseColor.g);
float orbWater = (1.0 - smoothstep(${r}, ${i}, orbLuma))
  * smoothstep(${a}, ${o}, orbBlue);
float orbSheen = pow(1.0 - orbNdv, ${p}) * orbWater * ${f};
diffuseColor.rgb = diffuseColor.rgb * orbLimb + vec3(${m.r}, ${m.g}, ${m.b}) * orbSheen;
`}export{v as n,y as t};