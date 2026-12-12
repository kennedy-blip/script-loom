#version 300 es
precision highp float;
out vec4 color;
uniform float time;
uniform float energy;
uniform vec2 size;
uniform vec2 origin;

vec2 hash(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(.1031, .11369, .13787));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.xx + p3.yz) * p3.zy);
}
// Two planes of billowing particles with camera-space parallax. Long trails
// follow the projection axis at high energy, not the vertical screen axis.
float dust(vec2 p, float z, float t) {
  vec2 s = p * (17. + z * 12.) + vec2(t * (.24 + z * .12), -t * .11);
  s.y += .28 * sin(s.x * .65 + t * .45);
  vec2 cell = floor(s);
  vec2 seed = hash(cell);
  vec2 d = fract(s) - .16 - .68 * seed;
  d += .11 * vec2(sin(t * .61 + 6.28 * seed.x), cos(t * .54 + 6.28 * seed.y));
  d.y += .13 * d.x;
  d.x /= 1. + energy * 3.;
  float r = dot(d, d);
  float glow = exp(-r * (650. - 350. * z));
  return glow * seed.x * seed.x * (.55 + .45 * sin(seed.y * 30. + t * .6));
}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = (origin - uv) * vec2(size.x / size.y, 1.);
  float t = time;
  float axis = p.y + p.x * (.163 + .02 * sin(t * .4) + energy * .04);
  float radius = .008 + .30 * max(0., p.x);
  // Analytic cross-section of the illuminated volume, integrated along Z.
  float falloff = exp(-3. * p.x * p.x);
  float beam = smoothstep(-.02, .04, p.x) * exp(-axis * axis / (radius * radius)) * falloff;
  float shaft = .84 + .11 * sin(axis / radius * 24. + time * .13);
  float scatter = beam * shaft * (.24 + energy * .40);
  float flecks = dust(p, .1, t) + dust(p, .86, t * .76);
  float c = scatter + (.30 + beam + energy * .25) * flecks;
  color = vec4(c * vec3(1., .67, .30), min(1., c));
}
