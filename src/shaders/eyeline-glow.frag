#version 300 es
precision highp float;
out vec4 color;
uniform vec2 size;
uniform float guide;
uniform float halfHeight;
uniform float power;
uniform float red;
uniform float green;
uniform float blue;

float gaussian(float d, float sigma) {
  return exp(-.5*d*d/(sigma*sigma));
}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float d = abs((1. - uv.y - guide) * size.y);
  float h = max(halfHeight * size.y, 5.);
  float edge = d - h;
  float side = .3 + .7 * pow(abs(uv.x - .5) * 2., 2.);
  vec3 lamp = vec3(red,green,blue);
  vec3 rim = vec3(gaussian(edge-.5,.65),gaussian(edge,.65),gaussian(edge+.5,.65));
  vec3 light = lamp * (.22*gaussian(d,h*.84) + side*.24*gaussian(edge,5.) + side*rim);
  color = vec4(light * power, 1.);
}
