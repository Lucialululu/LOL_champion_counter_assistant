// Ink that trails the pointer: a small fluid simulation, cut to a hard edge.
// The canvas is white and blended with "difference", so it flips black and white beneath it.
const VERT = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 px; uniform float aspect, dt;\n`;
const FRAG = {
  advect: `uniform sampler2D vel, src; uniform float keep, fade;
    void main(){ vec2 v=texture(vel,uv).xy; o=max(abs(texture(src,uv-dt*v/vec2(aspect,1.)))*keep-fade,0.)*sign(texture(src,uv-dt*v/vec2(aspect,1.))); }`,
  // Paints along the segment the pointer travelled, so fast moves leave no gaps.
  splat: `uniform sampler2D src; uniform vec2 a, b; uniform vec3 value; uniform float radius;
    void main(){ vec2 s=vec2(aspect,1.), p=uv*s, A=a*s, d=b*s-A;
      float t=clamp(dot(p-A,d)/max(dot(d,d),1e-7),0.,1.); float r=length(p-A-d*t)/radius;
      o=mix(texture(src,uv),vec4(value,1.),exp(-r*r)); }`,
  diverge: `uniform sampler2D vel;
    void main(){ o=vec4(.5*(texture(vel,uv+vec2(px.x,0)).x-texture(vel,uv-vec2(px.x,0)).x+texture(vel,uv+vec2(0,px.y)).y-texture(vel,uv-vec2(0,px.y)).y)); }`,
  pressure: `uniform sampler2D src, div;
    void main(){ o=vec4((texture(src,uv+vec2(px.x,0)).x+texture(src,uv-vec2(px.x,0)).x+texture(src,uv+vec2(0,px.y)).x+texture(src,uv-vec2(0,px.y)).x-texture(div,uv).x)*.25); }`,
  project: `uniform sampler2D vel, src;
    void main(){ o=vec4(texture(vel,uv).xy-.5*vec2(texture(src,uv+vec2(px.x,0)).x-texture(src,uv-vec2(px.x,0)).x,texture(src,uv+vec2(0,px.y)).x-texture(src,uv-vec2(0,px.y)).x),0,1); }`,
  show: `uniform sampler2D src;
    void main(){ float d=texture(src,uv).x, w=max(fwidth(d),.004); o=vec4(smoothstep(.4-w,.4+w,d)); }`,
};

export function startGoo(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { canvas.remove(); return; }

  const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  const programs = {};
  for (const [name, body] of Object.entries(FRAG)) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, HEAD + body));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('Goo cursor off:', gl.getProgramInfoLog(p)); canvas.remove(); return; }
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      at[n] = gl.getUniformLocation(p, n);
    }
    programs[name] = { p, at };
  }
  gl.bindVertexArray(gl.createVertexArray());

  const target = (w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const pair = (w, h) => ({ a: target(w, h), b: target(w, h), swap() { [this.a, this.b] = [this.b, this.a]; } });

  let vel, ink, press, div, all = [], aspect = 1;
  function resize() {
    for (const t of all) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    aspect = innerWidth / innerHeight;
    const size = (h) => [Math.round(h * aspect), h];
    vel = pair(...size(128)); press = pair(...size(128)); div = target(...size(128)); ink = pair(...size(512));
    all = [vel.a, vel.b, press.a, press.b, div, ink.a, ink.b];
  }

  function pass(name, out, uniforms) {
    const { p, at } = programs[name];
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fbo ?? null);
    const w = out?.w ?? canvas.width, h = out?.h ?? canvas.height;
    gl.viewport(0, 0, w, h);
    let unit = 0;
    for (const [k, v] of Object.entries({ px: [1 / w, 1 / h], aspect, ...uniforms })) {
      if (!at[k]) continue;
      if (v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(at[k], unit++); }
      else if (Array.isArray(v)) gl[`uniform${v.length}fv`](at[k], v);
      else gl.uniform1f(at[k], v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let from = null, to = null, last = 0, moved = 0, running = false;
  function frame(now) {
    if (now - moved > 2500 || document.hidden) { // all ink has dried up: stop working
      running = false; from = to = null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const t of all) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clear(gl.COLOR_BUFFER_BIT); }
      return;
    }
    const dt = Math.min(Math.max((now - last) / 1000, 0.004), 0.033);
    last = now;
    if (from && (from[0] !== to[0] || from[1] !== to[1])) {
      const speed = [((to[0] - from[0]) * aspect) / dt, (to[1] - from[1]) / dt];
      const k = 0.6 * Math.min(1, 2.6 / (Math.hypot(...speed) || 1));
      pass('splat', vel.b, { src: vel.a, a: from, b: to, value: [speed[0] * k, speed[1] * k, 0], radius: 0.05 }); vel.swap();
      pass('splat', ink.b, { src: ink.a, a: from, b: to, value: [1, 1, 1], radius: 0.036 }); ink.swap();
    }
    from = to;
    pass('advect', vel.b, { vel: vel.a, src: vel.a, dt, keep: Math.exp(-1.4 * dt), fade: 0 }); vel.swap();
    pass('diverge', div, { vel: vel.a });
    for (let i = 0; i < 18; i++) { pass('pressure', press.b, { src: press.a, div }); press.swap(); }
    pass('project', vel.b, { vel: vel.a, src: press.a }); vel.swap();
    pass('advect', ink.b, { vel: vel.a, src: ink.a, dt, keep: Math.exp(-0.5 * dt), fade: 0.42 * dt }); ink.swap();
    pass('show', null, { src: ink.a });
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    to = [e.clientX / innerWidth, 1 - e.clientY / innerHeight];
    from ??= to;
    moved = performance.now();
    if (!running) { running = true; last = moved; requestAnimationFrame(frame); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { from = to = null; });
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
}
