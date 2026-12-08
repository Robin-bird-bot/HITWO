// The Trading Post's background (WebGL2, GLSL ES 3.00 fragment body).
// Prepend: #version 300 es / precision highp float; / out vec4 outColor;
//
// A sibling of hiker-select-bg.frag: the same chunky pixels, flat painted
// tones and thin gold seams, but slow rays turning round a point under the
// machine, folded through drifting ribbons, instead of the swirl. Its colors
// cross-fade between a purple set and a red set, one way and back every
// uCycle seconds.
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform vec3 uDeepA;
uniform vec3 uMidA;
uniform vec3 uHiA;
uniform vec3 uDeepB;
uniform vec3 uMidB;
uniform vec3 uHiB;
uniform vec3 uGlow;
uniform float uPixels;
uniform float uPull;
uniform float uRays;
uniform float uCycle;
uniform float uDim;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5; mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.02; a *= 0.5; }
  return v;
}
void main() {
  // chunky pixels, like hiker select
  float px = max(uResolution.y / max(uPixels, 20.0), 1.0);
  vec2 fc = (floor(gl_FragCoord.xy / px) + 0.5) * px;
  vec2 p = (fc - 0.5 * uResolution) / uResolution.y;
  vec2 m = (uMouse - 0.5) * uResolution / uResolution.y;
  float t = uTime;
  // the rays turn round a point low in the middle, which leans toward the pointer
  vec2 c = vec2(0.0, -0.28) + uPull * 0.22 * m;
  vec2 d = p - c;
  float r = length(d);
  float a = atan(d.y, d.x);
  // ribbons: warped noise drifting slowly up
  vec2 q = p * 1.9 + vec2(0.0, -t * 0.02);
  q += 0.45 * vec2(fbm(q + t * 0.04), fbm(q + 3.7 - t * 0.035));
  float rib = fbm(q * 1.4);
  // the rays bend a little with the ribbons, so they're painted, not ruled
  float rays = 0.5 + 0.5 * sin(a * uRays + r * 2.4 + rib * 2.2 - t * 0.22);
  float v = mix(rays, rib, 0.5) + 0.22 - r * 0.32;
  // posterize into flat tones
  float lv = floor(clamp(v, 0.0, 0.999) * 4.0) / 3.0;
  // purple ↔ red: rest on each, then fade across
  float k = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(t * 6.28318 / max(uCycle, 1.0)));
  vec3 deep = mix(uDeepA, uDeepB, k);
  vec3 mid = mix(uMidA, uMidB, k);
  vec3 hi = mix(uHiA, uHiB, k);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.5, lv));
  col = mix(col, hi, smoothstep(0.6, 1.0, lv) * 0.55);
  // thin gold seams where tones meet
  float seam = 1.0 - smoothstep(0.0, 0.05, abs(fract(clamp(v, 0.0, 0.999) * 4.0) - 0.02));
  col += uGlow * seam * step(0.55, v) * 0.14;
  // a soft glow behind the machine
  col += hi * 0.18 * exp(-r * r * 5.0);
  // dark edges keep the shop's panels readable
  col *= 1.0 - 0.45 * smoothstep(0.35, 1.1, length((fc - 0.5 * uResolution) / uResolution.y));
  col += (hash(fc) - 0.5) * 0.015;
  col *= uDim;
  outColor = vec4(col, 1.0);
}
