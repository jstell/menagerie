// One additive point-sprite pass for drifting motes and instrument strikes.
// The scene and its native buttons also work without a GPU.
export function createEffects() {
  const canvas = document.createElement('canvas');
  canvas.ariaHidden = 'true';
  const idle = { canvas, hit() {}, scene() {} };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return idle;
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return idle;
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n' + source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  shader(gl.VERTEX_SHADER, `
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 tint;
    out vec4 color;
    void main(){
      gl_Position=vec4(point.x*2.-1.,1.-point.y*2.,0.,1.);
      gl_PointSize=point.z;
      color=tint;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    in vec4 color;
    out vec4 pixel;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float light=pow(max(0.,1.-r),3.) + 1.-smoothstep(.07,.17,r);
      pixel=color*min(1.,light);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return idle;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const i of [0,1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3+i, gl.FLOAT, false, 28, i*12);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  let mode, frame, last = 0;
  const strikes = [];
  const points = new Float32Array((48+32*11)*7);
  function draw(now) {
    if (reduced.matches || gl.isContextLost()) return;
    frame = requestAnimationFrame(draw);
    if (now-last < 32) return;
    last = now;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0,0,w,h);
    }
    let n = 0;
    function point(x,y,size,r,g,b,a) {
      points.set([x,y,size,r*a,g*a,b*a,a], n);
      n += 7;
    }
    const time = now / 1000;
    if (mode) {
      for (let i=0; i<48; i++) {
        const x = (i*.618 + time*.006)%1;
        const y = (i*.413)%1 + .09*Math.sin(i+time*.5);
        const alpha = .48 + .4*Math.sin(i*15+time*1.7);
        if (mode === 'woods') point(x,.5+y*.48,18,1,.8,.28,alpha);
        else if (mode === 'space') point(x,y,12,.6,.85,1,alpha);
        else if (mode === 'backyard') point(x,y,16,1,.72,.26,alpha*.68);
        else point(x,y,10,1,.84,.58,alpha*.43);
      }
    }
    for (let i=strikes.length-1; i>=0; i--) {
      const {x,y,start,r,g,b,voice} = strikes[i];
      const age = Math.max(0, (now-start)/540);
      if (age >= 1) { strikes.splice(i,1); continue; }
      point(x,y,210,r,g,b,(1-age)*.82);
      for (let j=0; j<10; j++) {
        // Droplets fall from a cloud, splashes and chips follow ballistic arcs.
        if (voice === 'rain' || voice === 'faucet') {
          const t = (age + j*.37) % 1;
          const spread = voice === 'rain' ? 94 : 8;
          const left = voice === 'rain' ? 0 : 20;
          point(x + (left + (j/9-.5)*spread - t*7)/w, y+(16+125*t*t)/h,
            15, .48, .82, 1, (1-age)*Math.sin(t*Math.PI));
          continue;
        }
        const water = voice === 'trough' || voice === 'frog';
        if (water || voice === 'twig' || voice === 'woodpecker') {
          const speed = 130 + (j*43 % 100);
          const dx = (j/9-.5)*(40 + age*speed);
          const dy = (water ? 12 : 0) - speed * age + 245 * age**2;
          point(x+dx/w,y+dy/h,water ? 19 : 12,water ? .55 : 1, .81,water ? 1 : .41, 1-age);
          continue;
        }
        const d = 20 + (45+j%3*15)*Math.sqrt(age);
        point(x+d*Math.cos(j*2.4)/w, y+(d*Math.sin(j*2.4)-age*24)/h,19,r,g,b,1-age);
      }
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, points.subarray(0,n), gl.STREAM_DRAW);
    gl.drawArrays(gl.POINTS, 0, n/7);
    if (!n) cancelAnimationFrame(frame);
  }
  function wake() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  reduced.addEventListener('change', () => { gl.clear(gl.COLOR_BUFFER_BIT); wake(); });
  return {
    canvas,
    scene(id) { mode = id; strikes.length = 0; last = 0; wake(); },
    hit(el, color) {
      const box = el.querySelector('.glyph').getBoundingClientRect();
      const bounds = canvas.getBoundingClientRect();
      const x = (box.left + box.width/2 - bounds.left) / bounds.width;
      const y = (box.top + box.height/2 - bounds.top) / bounds.height;
      const [r,g,b] = color.slice(1).match(/../g).map(hex => parseInt(hex,16)/255);
      if (strikes.length >= 32) strikes.shift();
      strikes.push({x, y, r, g, b, voice: el.dataset.voice, start: performance.now()});
      wake();
    },
  };
}
