"use strict";

// The foreground remains a transparent 2D instrument layer. World coordinates
// use +z forward, +y up. All passes share the same lens and moving camera.
const Scenery = (() => {
  const surface = document.getElementById("world");
  const base = new URL(".", document.currentScript.src);
  const version = new URL(document.currentScript.src).search;
  const names = ["dusk", "storm", "river", "aurora", "ocean", "cosmos"];
  const textures = new Map();
  const requested = new Set();
  const failed = new Set();
  let displayed = null;
  const gl = surface.getContext("webgl2", { alpha:false, antialias:false, depth:false });
  const unavailable = { draw: () => false };
  if (!gl) return unavailable;

  const common = `#version 300 es
  precision highp float;
  uniform float t, aspect, horizon, wind, bass, flash, drum, age, strikeX, strikeY;
  uniform int scene;
  uniform vec3 notes[7]; // projected x,y and measured level
  uniform vec2 look;
  uniform sampler2D sky, grain;
  const vec3 gold = vec3(1.,.61,.24);
  const vec3 aqua = vec3(.22,.86,1.);
  float sq(float x) {return x*x;}
  float hash(float x) {return fract(sin(x*123.4)*3425.72);}
  float noise(vec2 p) {return textureLod(grain,p/256.,0.).r;}
  vec3 camera() {
    return vec3(look.x*1.8+.55*sin(t*.29), 1.+.032*sin(t*.58), .43*t);
  }
  `;

  const vertex = `#version 300 es
  out vec2 uv;
  void main(){
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    uv=vec2(p.x,1.-p.y);
    gl_Position=vec4(p*2.-1.,0.,1.);
  }`;

  const fragment = common + `
  in vec2 uv;
  out vec4 color;

  // A moving veil above the fjord. The reflected ray samples this too.
  vec3 aurora(vec2 p) {
    vec3 sum=vec3(0.);
    for(int j=0;j<3;j++){
      float i=float(j), x=p.x*9.+i*2.8;
      float phase=x+t*.52+i+.47*sin(2.*x-t*.42);
      float y=p.y-.34-.115*sin(phase)-.04*cos(phase*2.2)+i*.064;
      float curtain=noise(vec2(x*4.+sin(t*.45+x),t*.32+i));
      float light=exp(-abs(y)*mix(9.,60.,step(0.,y)));
      vec3 tint=mix(vec3(.1,1.,.72),vec3(.6,.25,1.),smoothstep(0.,.23,-y));
      sum+=tint*light*(.18+.65*curtain)*(.56+.4*cos(phase*1.3));
    }
    return sum*(1.+wind*.68+drum*.5);
  }

  vec3 mountain(vec2 p) {
    vec3 col=textureLod(sky,p,0.).rgb;
    if(scene==3) col+=aurora(p);
    if(scene==1) {
      // The white cloud cores catch the lightning before the thunder rolls.
      float cloud=smoothstep(.15,.64,col.b);
      // Suppress the bright filaments between flashes, reveal them on strike.
      float bolt=smoothstep(.68,.97,col.b)*smoothstep(.23,.36,abs(p.x-.5));
      col*=.59+.18*cloud-.44*bolt+flash*(.48+cloud+bolt);
      col+=aqua*.12*bass*cloud;
    }
    if(scene==2) {
      // Fine falling streams and spray confined to the luminous cascades.
      float mask=smoothstep(.4,.8,col.b)*smoothstep(.22,.45,p.y);
      float foam=noise(p*vec2(680.,58.)-vec2(0.,t*32.));
      col+=mask*(foam-.44)*(.33+.4*wind);
    }
    return col;
  }

  // Trace the camera ray onto the horizontal lake. Combine swells with
  // smaller capillary waves before reflecting the view around the normal.
  vec3 lake(vec3 ray,vec2 st,float zoom,vec3 glow) {
    vec3 eye=camera();
    float distanceToWater=eye.y/max(.0001,-ray.y);
    vec2 pos=(eye.xz+ray.xz*distanceToWater)*vec2(.83,3.2);
    float fade=smoothstep(0.,.12,-ray.y);
    vec2 drift=vec2(t*.65,-t*.94);
    vec2 slope=vec2(0.);
    float weight=1.;
    for(int i=0;i<4;i++){
      vec2 texel=textureLod(grain,(pos*1.4+drift)/256.,0.).rg;
      slope+=(texel-.5)*weight;
      pos=mat2(1.86,1.33,-1.33,1.86)*pos;
      drift=drift.yx*1.39;
      weight*=.62;
    }
    float wave=0.;
    for(int i=0;i<7;i++){
      vec2 delta=(uv-notes[i].xy)*vec2(aspect,2.9);
      float d=length(delta);
      wave+=notes[i].z*sin(74.*d-t*6.)*exp(-d*4.);
    }
    float beat=length((uv-vec2(strikeX,strikeY))*vec2(aspect,2.1))-age*.82;
    float wake=exp(-abs(beat)*34.)*exp(-age*.8);
    slope.y+=wave*.51+wake*1.8;
    vec3 n=normalize(vec3(slope.x*.047,1.,slope.y*.068)*vec3(fade,1.,fade));
    vec3 reflected=reflect(ray,n);
    vec2 sampleAt=st+vec2((reflected.x-ray.x)*zoom/aspect,-abs(reflected.y)*zoom);
    sampleAt.y=abs(sampleAt.y);
    vec3 mirror=mountain(sampleAt);
    vec3 deep=scene==2?vec3(.007,.12,.14):vec3(.018,.025,.085);
    float fresnel=pow(1.-max(0.,dot(n,-normalize(ray))),3.);
    vec3 water=mix(deep, mirror, .17+.65*fresnel);
    float gleam=pow(max(0.,dot(mirror,vec3(.32,.5,.18))),4.);
    water+=mirror*gleam*.45+glow*(.12+.36*abs(slope.y));
    water*=1.-.52*smoothstep(.04,.36,-ray.y);
    water+=(scene==0?gold:aqua)*(.26*wake+.11*max(wave,0.));
    return water;
  }

  // Ray/sphere and ray/plane intersections give the rings the correct
  // occlusion and perspective as the camera moves above their plane.
  vec3 saturn(vec2 p,vec3 background) {
    float scale=min(1.,aspect*1.55);
    vec3 ro=vec3(.45*sin(t*.24),.24*cos(t*.31),-8.);
    vec3 rd=normalize(vec3(p/scale,1.));
    vec3 axis=normalize(vec3(-.27+.07*sin(t*.22),1.,-.26+.08*cos(t*.31)));
    float b=dot(ro,rd), disc=b*b-dot(ro,ro)+1.;
    float sphere=100.;
    vec3 col=background;
    if(disc>0.){
      sphere=-b-sqrt(disc);
      vec3 normal=normalize(ro+sphere*rd);
      float lat=dot(normal,axis);
      float longitude=atan(normal.x,-normal.z)+t*.19;
      vec2 q=vec2(longitude*3.,lat*60.);
      float bands=noise(q+1.65*noise(q*.26))+.35*noise(q*2.);
      vec3 albedo=mix(vec3(.29,.15,.56),vec3(1.,.72,.57),bands);
      float day=max(0.,dot(normal,normalize(vec3(-.8,.63,-.36))));
      float rim=pow(1.+dot(normal,rd),3.);
      col=albedo*(.09+.91*day)+rim*vec3(.59,.59,1.);
    }else col+=vec3(.42,.27,.87)*exp(disc*3.5)*(.6+wind);
    float plane=-dot(ro,axis)/dot(rd,axis);
    if(plane>0. && plane<sphere){
      vec3 point=ro+plane*rd;
      float r=length(point);
      if(r>1.29 && r<2.48){
        float density=noise(vec2(r*92.,1.))*.52+noise(vec2(r*44.,2.))*.44;
        float orbit=atan(point.x,point.z)+t*1.6/pow(r,1.5);
        float dust=noise(vec2(orbit*21.,r*34.));
        float ring=1.-smoothstep(.017,.044,abs(r-2.14));
        vec3 tint=mix(vec3(.72,.51,1.),vec3(1.,.89,.78),density);
        col=mix(col,tint*(.78+dust*.53+drum*.5),density*(1.-ring*.84));
      }
    }
    return col;
  }

  void main(){
    vec2 p=(uv-.5)*vec2(aspect,1.);
    vec3 ray=vec3(p.x,horizon-uv.y,1.);
    vec3 glow=vec3(0.);
    for(int i=0;i<7;i++){
      vec2 d=(uv-notes[i].xy)*vec2(aspect,1.);
      vec3 tint=mix(gold,aqua,float(i)/6.);
      glow+=notes[i].z*tint*exp(-abs(d.x)*10.-abs(d.y)*2.);
    }
    vec3 col;
    if(scene<4){
      float shore=scene==1?.735:.754;
      float zoom=(scene==0?(aspect<.8?2.76:2.05):1.81)*(1.-.024*sin(t*.21));
      float span=min(zoom/2.5,.914/aspect);
      // Keep the center at the lens scale while fitting the whole shoreline.
      float edgeX=uv.x*2.-1.;
      float dx=p.x*span;
      if(scene==0 && zoom*aspect>2.25) {
        float curve=min(.067,(zoom*aspect/5.-.45)/4.);
        dx=.45*edgeX+curve*sin(edgeX*4.)*(1.-abs(edgeX));
      }
      vec2 st=vec2(.5+look.x*.05+.019*sin(t*.21)+dx,shore);
      if(ray.y>0.){
        vec2 at=st-vec2(0.,ray.y*zoom);
        col=mountain(at);
        // Extend the clear upper sky for the top controls.
        float edge=smoothstep(-.17,.065,at.y);
        if(at.y<0.) col=mix(vec3(.054,.046,.145),mountain(vec2(at.x,-at.y*.4)),smoothstep(-.07,0.,at.y));
        col=mix(vec3(.054,.046,.145),col,edge);
        float haze=noise(vec2(at.x*8.-t*.24,at.y*14.+t*.11));
        col+=vec3(.76,.8,1.)*haze*exp(-sq((at.y-.68)*9.))*(.12+wind*.18);
        col+=glow*(.18+.32*haze);
        col*=smoothstep(-.15,.11,at.y)*.53+.47;
      }else col=lake(ray,st,zoom,glow);
    }else{
      vec2 at=.5+vec2(p.x/max(2.5,aspect*1.1),p.y)*(.91+.028*sin(t*.27));
      at.x+=.035*sin(t*.23)+look.x*.07;
      col=texture(sky,at).rgb;
      if(scene==5){
        col=saturn(vec2(p.x-look.x*.09,.27-uv.y),col*.67);
      }else{
        float angle=atan(p.x,.2+uv.y);
        float shaft=noise(vec2(angle*19.+sin(t*.45),t*.45));
        col+=aqua*(shaft*shaft)*(.23+.42*wind)*exp(-uv.y*2.);
      }
      col*=1.-.74*smoothstep(.33,.91,uv.y);
      col+=glow*.23;
    }
    // Highlights briefly flare at the travelling front of each drum wave.
    float front=length((uv-vec2(strikeX,strikeY))*vec2(aspect,1.))-age*1.04;
    col+=exp(-abs(front)*32.-age*1.42)*(.08+col*.5);
    float vignette=1.-.42*dot(uv-.5,uv-.5);
    col*=vignette*(1.-.5*smoothstep(.74,1.,uv.y));
    color=vec4(col,1.);
  }`;

  // Project a moving volume of sparks, droplets, plankton or stardust.
  // Nearby particles pass the camera faster and spread out of focus.
  const points = common + `
  uniform float height;
  out vec4 tint;
  out float kind;
  void main(){
    float id=float(gl_VertexID)+.17;
    vec3 eye=camera();
    float z=mod(hash(id)*25.-eye.z*(scene==5?3.:1.),25.)+.38;
    float x=(hash(id+1.)-.5)*24.*aspect-eye.x;
    float y=(hash(id+2.)-.5)*18.;
    float speed=.3+hash(id+5.)*.5;
    float shimmer=.5+.5*sin(id*4.+t*(.9+speed*2.));
    float size=(.029+.125*hash(id+3.))*height/z;
    vec3 hue=aqua;
    kind=0.;
    if(scene==1){
      y=mod(y-t*speed*14.,18.)-9.;
      x+=y*.16;
      size*=2.6;
      kind=1.;
    }else if(scene==5){
      hue=mix(vec3(.74,.49,1.),vec3(.85,.95,1.),hash(id+4.));
      size*=.6;
    }else{
      y=mod(y+t*speed*(scene==3?-.64:.69),14.)-7.;
      x+=.42*sin(id*2.+t*.65)+.23*sin(t*1.65+id);
      if(scene==0 || scene==2) hue=mix(gold,vec3(1.,.9,.42),hash(id));
      if(scene==4) kind=2.;
      if(scene==2 && mod(id,5.)<1.) { kind=3.; size*=1.3; hue=vec3(1.,.48,.66); }
    }
    vec2 screen=vec2(x/aspect,eye.y-y)/z+vec2(.5,horizon);
    float excitation=0.;
    for(int i=0;i<7;i++){
      float d=abs(notes[i].x-screen.x);
      excitation+=notes[i].z*exp(-d*12.);
    }
    vec2 delta=screen-vec2(strikeX,strikeY);
    float pulse=exp(-18.*abs(length(delta)-age*.71))*exp(-age);
    screen+=delta*pulse*.14;
    screen.y-=excitation*.065*(.5+shimmer);
    float alpha=(.22+.62*shimmer+excitation+wind*.48+pulse)*smoothstep(.38,2.1,z);
    alpha*=1.-smoothstep(18.,25.,z);
    tint=vec4(hue,alpha);
    gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,0.,1.);
    gl_PointSize=clamp(size*(1.+excitation+pulse+wind*.45),2.,height*.16);
  }`;
  const dots = `#version 300 es
  precision highp float;
  in vec4 tint;
  in float kind;
  out vec4 color;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=length(p);
    float light=exp(-r*9.)+1.2*exp(-r*36.);
    if(kind==1.) light=.66*exp(-abs(p.x+p.y*.16)*42.)*(1.-abs(p.y)*2.);
    if(kind==2.) light=.25*light+.46*exp(-abs(r-.32)*43.)*(.6-p.y);
    if(kind==3.) {
      light=.19*exp(-r*6.)+.62*(1.-smoothstep(.09,.17,length(vec2(p.x+p.y*.45,p.y*.62))));
    }
    color=vec4(tint.rgb*light*tint.a,1.);
  }`;

  function program(vs,fs) {
    const prog=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    const locations={};
    for(const name of ["t","aspect","horizon","wind","bass","flash","drum","age","strikeX","strikeY",
                        "scene","notes[0]","look","height","sky","grain"])
      locations[name]=gl.getUniformLocation(prog,name);
    return {prog,locations};
  }

  let world, motes, grain;
  function setup() {
    world=program(vertex,fragment);
    motes=program(points,dots);
    const noise=new Uint8Array(256*256*2);
    for(let i=0;i<noise.length;i++) noise[i]=Math.random()*256;
    grain=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,grain);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,256,256,0,gl.RG,gl.UNSIGNED_BYTE,noise);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  }
  try { setup(); } catch(error) { console.warn(error); return unavailable; }
  surface.addEventListener("webglcontextlost",e=>e.preventDefault());
  surface.addEventListener("webglcontextrestored",()=>{
    textures.clear();
    requested.clear();
    failed.clear();
    displayed=null;
    setup();
  });

  // Local script assets allow WebGL uploads even from an offline file:// page.
  function request(name) {
    if (requested.has(name)) return;
    requested.add(name);
    const tag = document.createElement("script");
    tag.src = new URL(name+".js"+version,base);
    tag.onerror = () => failed.add(name);
    document.head.appendChild(tag);
  }

  function load(name,url) {
    const img=new Image();
    img.onload=()=>{
      const texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      textures.set(name,texture);
    };
    img.onerror=()=>failed.add(name);
    img.src=url;
  }
  const noteData=new Float32Array(21);
  let pointerX=0, pointerY=0, panX=0, panY=0;
  addEventListener("pointermove",e=>{
    pointerX=e.clientX/innerWidth-.5;
    pointerY=e.clientY/innerHeight-.5;
  });
  let quality=1, last=0, frames=0, interval=0;
  function draw(name,now,width,h,levels,events,still) {
    if(gl.isContextLost()) return false;
    request(name);
    // Keep the previous environment moving until the next texture is ready.
    // A failed request falls through to the original Canvas scenery.
    if (failed.has(name)) return false;
    if (textures.has(name)) displayed = name;
    if (!displayed) return false;
    name = displayed;
    const dt=Math.min(100,now-last);
    last=now;
    interval+=dt;
    if(++frames>=48) {
      if(interval/frames>32) quality=Math.max(.77,quality-.08);
      else if(interval/frames<19) quality=Math.min(1,quality+.06);
      frames=interval=0;
    }
    const scale=quality*Math.min(devicePixelRatio,1.6,Math.sqrt(2100000/(width*h)));
    if(surface.width!==Math.round(width*scale)||surface.height!==Math.round(h*scale)){
      surface.width=Math.round(width*scale);
      surface.height=Math.round(h*scale);
      gl.viewport(0,0,surface.width,surface.height);
    }
    panX+=(pointerX-panX)*(1-Math.exp(-dt/700));
    panY+=(pointerY-panY)*(1-Math.exp(-dt/850));
    levels.forEach((b,i)=>{
      noteData[i*3]=b.cx/width;
      noteData[i*3+1]=(b.cy+b.depth)/h;
      noteData[i*3+2]=still?0:b.level;
    });
    const t=still ? 0 : now/1000 * (sceneRate[name] ?? 1);
    const horizon=(width < 650 && h > width ? .375 : .45)+(still?0:panY*.026+.009*Math.sin(t*.37));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,textures.get(name));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,grain);
    for(const {prog,locations:u} of [world,motes]){
      gl.useProgram(prog);
      gl.uniform1i(u.sky,0);
      gl.uniform1i(u.grain,1);
      gl.uniform1i(u.scene,names.indexOf(name));
      gl.uniform1f(u.height,surface.height);
      gl.uniform1f(u.t,t);
      gl.uniform1f(u.aspect,width/h);
      gl.uniform1f(u.horizon,horizon);
      gl.uniform1f(u.wind,still?0:events.wind);
      gl.uniform1f(u.bass,still?0:events.bass);
      gl.uniform1f(u.flash,still?0:events.flash);
      gl.uniform1f(u.drum,still?0:events.drum);
      gl.uniform1f(u.age,still?20:events.age);
      gl.uniform1f(u.strikeX,events.x);
      gl.uniform1f(u.strikeY,events.y);
      gl.uniform2f(u.look,still?0:panX,still?0:panY);
      gl.uniform3fv(u["notes[0]"],noteData);
      if(prog===world.prog){
        gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }else{
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE);
        gl.drawArrays(gl.POINTS,0,name==="storm"?3400:1900);
      }
    }
    return true;
  }

  // Floating paper lanterns have a hexagonal frame, an open foot and a
  // light source inside. Project each corner independently, back to front.
  const flights = [];
  const lastLaunch = new Float32Array(7).fill(-4000);
  let lastBeat = -1;
  function lanterns(c, now, w, h, levels, events, still) {
    const seconds = now/1000;
    const eye = still ? 0 : .55*Math.sin(seconds*.29) + 1.8*panX;
    const line = h*((w<650 && h>w ? .375 : .45)+.009*Math.sin(seconds*.37)+(still ? 0 : panY*.026));
    const size = Math.min(w, h);
    const visible = [];
    function place(id, x, y, z, radius, opacity) {
      const cx = w/2+(x-eye)*size/z;
      const cy = line-y*size/z;
      const r = radius*size/z;
      if (cx < -r || cx > w+r || cy < -2*r || cy>line+10 || opacity<=0) return;
      visible.push({ id, cx, cy, z, r, opacity });
    }
    for(let i=0;i<58;i++){
      const phase = i*2.39996;
      const d = 3.4 + (i*73%29)*.73;
      const life = (i*.75488+seconds*(.023+.012*Math.cos(phase)))%1;
      const x = Math.cos(i*57.92)*d*.92 + .39*Math.sin(seconds*.64+phase);
      const y = life*6.2 + .17*Math.cos(phase+seconds*.79);
      place(i,x,y,d+.78*Math.sin(seconds*.24+phase),.074,Math.min(1,life*9));
    }
    if (!still) {
      levels.forEach((b,i)=>{
        if (b.level>.29 && now-lastLaunch[i]>3400) {
          flights.push({x:b.cx/w,start:now});
          lastLaunch[i]=now;
        }
      });
      if(events.age<.28 && now-lastBeat>350) {
        flights.push({x:events.x,start:now});
        lastBeat=now;
      }
    }
    for (let i=flights.length-1;i>=0;i--) {
      const f=flights[i], age=(now-f.start)/1000;
      if(age>9) { flights.splice(i,1); continue; }
      const z=5.1+age*.28;
      place(f.start,(f.x-.5)*w/size*5.1+Math.sin(age*1.1)*.25,
        age*.61,z,.105,Math.min(1,age*3,9-age));
    }
    visible.sort((a,b)=>b.z-a.z);
    c.save();
    for(const {id,cx,cy,z,r,opacity} of visible) {
      c.save();
      c.translate(cx,cy);
      c.scale(r,r);
      c.rotate(.093*Math.sin(id+seconds*1.2));
      const intensity = opacity*(.76+.14*Math.sin(3.4*seconds+id)+events.wind*.28);
      c.globalAlpha = Math.min(1,intensity);
      c.globalCompositeOperation="lighter";
      const glow=c.createRadialGradient(0,.35,0,0,.35,3.9);
      glow.addColorStop(0,"#ffcc6ee6");
      glow.addColorStop(.34,"#ff611840");
      glow.addColorStop(1,"#ff4b0800");
      c.fillStyle=glow;
      c.fillRect(-4,-4,8,8);
      c.globalCompositeOperation="source-over";
      const turn=id+seconds*.49;
      function corner(j,top) {
        const a=turn+j*Math.PI/3;
        const k=1/(1+Math.sin(a)*.09/z);
        const dy=(line-cy)/size;
        return [Math.cos(a)*k*(top ? .82 : .54), (top?-1.16:1.02)*k+Math.sin(a)*dy*.72];
      }
      for(let j=0;j<6;j++) {
        if(Math.sin(turn+(j+.5)*Math.PI/3)>0) continue;
        const wall=c.createLinearGradient(0,-1,0,1);
        wall.addColorStop(0,j%2?"#e25319":"#ff8032");
        wall.addColorStop(.72,j%2?"#ffbb45":"#ffd572");
        wall.addColorStop(1,"#fffaaf");
        c.fillStyle=wall;
        c.beginPath();
        c.moveTo(...corner(j,true));
        c.lineTo(...corner(j+1,true));
        c.lineTo(...corner(j+1,false));
        c.lineTo(...corner(j,false));
        c.closePath();
        c.fill();
      }
      c.fillStyle="#fff9b0";
      c.beginPath();
      c.ellipse(0,1,.5,.14,0,0,Math.PI*2);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  request("dusk");
  return {draw,load,lanterns};
})();
