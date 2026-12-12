// A single full-screen triangle; uniforms use the canvas' physical dimensions.
const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
export function surface(canvas, fragment, maxWidth = 960) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniforms = new Map();
  const location = key => {
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(program, key));
    return uniforms.get(key);
  };
  let painted=false;
  function resize() {
    const scale = Math.min(1, maxWidth / canvas.clientWidth);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(location('size'), canvas.width, canvas.height);
    if (painted) gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  canvas.dataset.renderer = 'WebGL2';
  return {
    draw(props) {
      for (const [key, value] of Object.entries(props)) {
        if (Array.isArray(value)) gl.uniform2f(location(key), ...value);
        else gl.uniform1f(location(key), value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      painted=true;
    },
    dispose() {
      observer.disconnect();
      delete canvas.dataset.renderer;
      gl.useProgram(null);
      gl.deleteProgram(program);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };
}
