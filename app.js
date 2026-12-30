'use strict';
{
/* ---------- settings kept on this phone ---------- */
const $ = id => document.getElementById(id), KEY = 'aim-card';
const BASE = { name: '陸時聲', title: '只瞄準你', petal: 55, pts: 0, gyro: false };
let cfg = { ...BASE };
try { cfg = { ...BASE, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const card = $('card'), cv = $('stage'), framed = (() => { try { return self !== top; } catch { return true; } })();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

/* ---------- words ---------- */
const LINES = [
  [0, ['麥克風借我一下，我想點一個人。', '別眨眼，我會分心。', '燈光很亮，可是我看得到你。', '你再靠近一點，收音比較清楚。']],
  [25, ['又是你。我剛剛就在找你。', '今晚的第一首歌，先給你聽。', '你坐這個位子，我每次都會看錯鏡頭。']],
  [55, ['這句歌詞我改過，改成你了。', '散場別走，後台有留你的位子。', '我唱錯一拍，都怪你笑。']],
  [100, ['瞄準好了。這次換你說喜歡我。', '安可只有一首，只唱給你。']]];
const SPOT = { mic: ['瞄準你了，不准躲。', '砰。心跳漏一拍了吧？', '這個距離，不可能失手。'], tape: ['這個？練舞撞到的，你吹一下就好。', 'OK 繃是你挑的，我才貼。'], hair: ['頭髮亂了沒關係，你撥的就好。', '別鬧，等一下還要上台。'] };
let last = '', hide = 0;
function speak(list) {
  let s; do s = pick(list); while (s === last && list.length > 1); last = s;
  $('who').textContent = cfg.name; $('say').textContent = s; $('line').classList.add('on');
  clearTimeout(hide); hide = setTimeout(() => $('line').classList.remove('on'), 3600);
}
const byHeart = () => LINES.filter(l => cfg.pts >= l[0]).flatMap((l, i, a) => i === a.length - 1 ? [...l[1], ...l[1]] : l[1]);
function show() {
  $('name').textContent = cfg.name; $('title').textContent = cfg.title;
  $('pts').textContent = cfg.pts; $('bar').style.width = cfg.pts + '%';
}
const love = n => { cfg.pts = Math.min(100, cfg.pts + n); show(); save(); };
$('stars').innerHTML = '<svg viewBox="0 0 20 20"><path fill="#ffe3a0" stroke="#8a4f22" stroke-width=".8" d="m10 1.500 2.500 5.700 6.200.6-4.700 4.100 1.400 6.100L10 14.800 4.600 18 6 11.900 1.300 7.800l6.200-.6z"/></svg>'.repeat(6);
show();

/* ---------- WebGL ---------- */
const VQ = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
const HEAD = `precision highp float;varying vec2 v;uniform vec2 R;uniform vec4 M;uniform float t,K;uniform vec2 look;uniform vec3 beams;
float beam(vec2 p,vec2 o,float a,float w){vec2 d=p-o;float h=(atan(d.x,d.y)-a)/w;return exp(-h*h)*clamp(1.15-length(d)/(R.y*1.05),0.,1.);}
vec2 lights(vec2 p){return vec2(beam(p,vec2(-.10,-.10)*R.xy,.42+beams.x,.085),beam(p,vec2(1.12,-.12)*R.xy,-.50+beams.y,.075));}`;
/* back wall and curtain */
const F_STAGE = HEAD + `uniform sampler2D A;void main(){vec2 c=v*R;vec2 q=(c-M.xy)/(M.z*1.05)+vec2(M.w,1150.);q+=look*vec2(26.,14.);
 float w=K/(1.+exp((q.x-1372.)/22.));float a=t*1.05,p1=q.x*.0078+q.y*.0011-a,p2=q.x*.0165-q.y*.0013-a*1.7+1.3;
 vec2 s=vec2(q.x+w*(19.*sin(p1)+7.*sin(p2)),q.y+1400.)/vec2(1728.,3704.);vec3 k=texture2D(A,abs(s)).rgb*(1.+w*(.2*cos(p1)+.09*cos(p2)));
 k*=1.-.34*smoothstep(.38,0.,v.y);vec2 L=lights(c);vec3 l=L.x*vec3(.80,.59,.37)*.62+L.y*vec3(.65,.73,.88)*.5;
 k=1.-(1.-k)*(1.-clamp(l,0.,1.));k*=1.-.26*pow(clamp(length((v-vec2(.5,.56))/vec2(.8,.64)),0.,1.3),2.6);gl_FragColor=vec4(k,1.);}`;
/* gold foil frame: r = line, g = soft shadow */
const F_FRAME = HEAD + `uniform sampler2D A;uniform vec2 part;void main(){vec4 m=texture2D(A,v)*smoothstep(part.x,part.y,v.y);vec2 c=v*R;float s=dot(c,vec2(.018,.011))+look.x*3.2+look.y*2.+t*.25;
 float g=.5+.5*sin(s)+.18*sin(s*3.7+c.y*.02);vec3 k=mix(vec3(.56,.33,.15),vec3(.95,.81,.52),smoothstep(0.,.55,g));k=mix(k,vec3(1.,.98,.9),smoothstep(.72,1.12,g));
 float a=m.r;gl_FragColor=vec4(k*a,a+(1.-a)*m.g*.62);}`;
/* the figure: one painting bent by a displacement field */
const F_FIG = HEAD + `uniform sampler2D A,B;uniform vec4 pose;uniform vec4 eye;uniform vec3 hair;uniform float fade;
float ss(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}float bump(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return exp(-dot(d,d));}
vec2 bend(vec2 P){float X=P.x,Y=P.y,a=t*1.05,head=ss((1080.-Y)/330.),lift=ss((2250.-Y)/1100.),br=sin(a)*K;vec2 d=vec2(.0045*br*(X-1050.)*exp(-pow((Y-1250.)/420.,2.)),-9.*br*lift);
 float th=(.017*br*.9+pose.x)*head;d+=vec2(-(Y-1000.),X-980.)*th;d+=look*vec2(15.,8.)*lift*.8;
 d+=look*vec2(17.,11.)*bump(P,vec2(720.,740.),vec2(210.,250.));
 float e=length((P-vec2(745.,600.))/vec2(285.,300.))-1.,hw=ss(e/.55)*ss((800.-Y)/120.)*step(300.,X)*ss((1180.-X)/60.),ph=X*.006+Y*.008;
 d+=hw*vec2(11.*(sin(2.*a-ph)+.45*sin(3.1*a-1.7*ph))*K+hair.x,4.*sin(2.*a-ph+1.)*K+hair.y);
 float bang=bump(P,vec2(905.,560.),vec2(95.,60.))+bump(P,vec2(610.,470.),vec2(60.,80.));d.x+=bang*(3.*sin(2.*a-ph)*K+hair.x*.25);
 d.y+=pow(clamp((X-1390.)/330.,0.,1.),2.)*ss((930.-Y)/40.)*(16.*sin(2.*a)*K+hair.y);
 d.x+=bump(P,vec2(1555.,2150.),vec2(90.,170.))*(10.*sin(2.*a+.6)*K+hair.x*.5);
 d.y-=pose.y*bump(P,vec2(850.,822.),vec2(48.,40.))*7.;d.y-=pose.z*bump(P,vec2(760.,585.),vec2(110.,45.))*6.;
 d+=eye.zw*(bump(P,vec2(783.,636.),vec2(20.,17.))+bump(P,vec2(632.,734.),vec2(17.,14.)));return d;}
vec3 lid(vec3 k,vec2 P,vec2 o,float row,float c){vec2 q=P-o;vec2 b=min(q,144.-q);float w=clamp(min(b.x,b.y)/8.,0.,1.);if(w<=0.||c<.01)return k;
 float n=clamp(c,0.,1.)*7.,i=floor(n),j=min(i+1.,7.);q=clamp(q,.5,143.5);vec2 s=vec2(1152.,288.);
 vec3 e=mix(texture2D(B,(q+vec2(i,row)*144.)/s).rgb,texture2D(B,(q+vec2(j,row)*144.)/s).rgb,n-i);return mix(k,e,w);}
void main(){vec2 c=v*R;vec2 P=(c-M.xy)/(M.z*(1.+pose.w))+vec2(M.w,1150.);P-=bend(P);if(P.x<0.||P.x>1728.||P.y<0.||P.y>2304.){gl_FragColor=vec4(0.);return;}
 vec4 k=texture2D(A,P/vec2(1728.,2304.));vec3 r=k.rgb;if(k.a>.99){r=lid(r,P,vec2(554.,664.),0.,eye.x);r=lid(r,P,vec2(712.,560.),1.,eye.y);}
 vec2 L=lights(c);r*=1.+.10*L.x*vec3(1.25,1.,.7)+.07*L.y;float hi=max(0.,dot(r,vec3(.333))-.70);r*=1.-hi*.30;
 float f=(1.-smoothstep(.70,.83,v.y))*(1.-fade)+fade;r=mix(vec3(.10,.018,.03)*k.a,r,.12+.88*f);gl_FragColor=vec4(min(r,k.a),k.a);}`;
/* diagonal foil shine */
const F_SHINE = HEAD + `uniform float pos;void main(){vec2 c=v*R;float s=(c.x+c.y*.55)/R.x-pos;float g=exp(-pow(s/.08,2.))*.24+exp(-pow((s+.17)/.03,2.))*.15;gl_FragColor=vec4(vec3(1.,.95,.9)*g,0.);}`;
const F_FLOOR = HEAD + `uniform float fade;void main(){float a=smoothstep(.70,.87,v.y)*.94*(1.-fade)+smoothstep(.86,1.05,v.y)*.7*fade;gl_FragColor=vec4(vec3(.165,.024,.043)*a,a);}`;
/* petals, dust, glow discs, glints */
const V_SPR = `attribute vec2 p,q;attribute vec4 k;attribute float m;uniform vec2 R;varying vec2 u;varying vec4 c;varying float o;void main(){u=q;c=k;o=m;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);}`;
const F_SPR = `precision mediump float;varying vec2 u;varying vec4 c;varying float o;uniform sampler2D A;void main(){
 if(o<.5){gl_FragColor=texture2D(A,u)*c.a;return;}vec2 d=u;float r=length(d),g;
 if(o<1.5)g=exp(-r*r*6.);else if(o<2.5)g=(1.-smoothstep(.86,1.,r))*(.55+.45*smoothstep(.5,.95,r));
 else if(o<3.5){g=exp(-abs(d.x)*4.5-abs(d.y)*90.)+exp(-abs(d.y)*4.5-abs(d.x)*90.)+exp(-r*r*140.)+.35*exp(-r*r*9.);g*=1.-smoothstep(.8,1.,r);}
 else g=exp(-pow((r-.9)*22.,2.))*.8;gl_FragColor=vec4(c.rgb*g*c.a,0.);}`;

let gl, prog, tex, quad, vbuf, W = 0, H = 0, D = 1, fine = 1, bare = 0, map = { x: 0, y: 0, s: 1, cx: 876 }, img = {};
function make(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.linkProgram(p); const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u, a: n => gl.getAttribLocation(p, n) };
}
function upload(src) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
  return t;
}
function boot() {
  gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw Error('no webgl');
  prog = { stage: make(VQ, F_STAGE), frame: make(VQ, F_FRAME), fig: make(VQ, F_FIG), shine: make(VQ, F_SHINE), floor: make(VQ, F_FLOOR), spr: make(V_SPR, F_SPR) };
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  vbuf = gl.createBuffer(); tex = { stage: upload(img.stage), figure: upload(img.figure), eyes: upload(img.eyes), petals: upload(img.petals) };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); W = 0;
}

/* frame artwork: thin double line, notched corners with a fan of stage light */
function frameArt() {
  const c = document.createElement('canvas'); c.width = W * D; c.height = H * D; const g = c.getContext('2d');
  const probe = document.createElement('i'); probe.style.cssText = 'position:absolute;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; card.append(probe);
  const st = getComputedStyle(probe), T = Math.max(parseFloat(st.paddingTop) || 0, 10), B = Math.max((parseFloat(st.paddingBottom) || 0) * .5, 10); probe.remove();
  const art = () => {
    const x0 = 11, y0 = T, x1 = W - 11, y1 = H - B, n = 26, m = (y0 + y1) / 2;
    const box = (i, r) => { g.beginPath(); g.moveTo(x0 + i + r, y0 + i); g.lineTo(x1 - i - r, y0 + i); g.arc(x1 - i, y0 + i, r, Math.PI, Math.PI / 2, true); g.lineTo(x1 - i, y1 - i - r); g.arc(x1 - i, y1 - i, r, -Math.PI / 2, Math.PI, true);
      g.lineTo(x0 + i + r, y1 - i); g.arc(x0 + i, y1 - i, r, 0, -Math.PI / 2, true); g.lineTo(x0 + i, y0 + i + r); g.arc(x0 + i, y0 + i, r, Math.PI / 2, 0, true); g.closePath(); g.stroke(); };
    g.lineWidth = 2; box(0, n); g.lineWidth = .9; box(5, n);
    for (const [x, y, a] of [[x0, y0, 0], [x1, y0, 1], [x1, y1, 2], [x0, y1, 3]]) {
      g.save(); g.translate(x, y); g.rotate(a * Math.PI / 2);
      for (let k = 0; k < 7; k++) { const h = Math.PI / 2 * (k + .5) / 7; g.beginPath(); g.moveTo(Math.cos(h) * 7, Math.sin(h) * 7); g.lineTo(Math.cos(h) * (k % 2 ? 17 : 21), Math.sin(h) * (k % 2 ? 17 : 21)); g.lineWidth = 1.7; g.stroke(); }
      g.beginPath(); g.arc(0, 0, 4.500, 0, 7); g.fill(); g.restore();
    }
    for (const x of [x0 + 2.5, x1 - 2.5]) for (const [d, s] of [[0, 8], [-17, 3.5], [17, 3.5]]) { g.beginPath(); g.moveTo(x, m + d - s * 1.5); g.lineTo(x + s * .7, m + d); g.lineTo(x, m + d + s * 1.5); g.lineTo(x - s * .7, m + d); g.fill(); }
  };
  g.globalCompositeOperation = 'lighter'; g.scale(D, D);
  g.strokeStyle = g.fillStyle = '#f00'; art();
  g.shadowColor = '#0f0'; g.shadowBlur = 7 * D; g.shadowOffsetX = 9999 * D; g.translate(-9999, 1.5); art();
  return c;
}
const foot = () => H * .905 + (H * .095 + 26 * map.s) * ease(bare) - (2304 - 1150) * map.s;   // the figure steps down when the panel is hidden
function fit() {
  const w = card.clientWidth, h = card.clientHeight, d = Math.min(devicePixelRatio || 1, 2.5) * fine; if (w === W && h === H && d === D || !w || !h) { map.y = foot(); return; }
  W = w; H = h; D = d; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  const tall = clamp((H / W - 1.6) / .5), s = W / (1690 - 170 * tall);
  map = { s, x: W / 2, cx: 866 + 10 * tall, y: 0 }; map.y = foot();
  if (tex.frame) gl.deleteTexture(tex.frame); tex.frame = upload(frameArt());
}

/* ---------- state ---------- */
const look = { x: 0, y: 0, tx: 0, ty: 0, vx: 0 }, hair = { x: 0, y: 0, vx: 0, vy: 0 };
const eye = { l: 1, r: 0 }, K = calm ? .25 : 1; let aimAt = -9, blinkAt = 1e9, nextBlink = 3.4, nextAim = 8, openAt = 1.1, held = false, touched = -99, now = 0, gx = 0, gy = 0, g0 = null;
const AIM = 1.55;                                         // seconds he keeps one eye closed
const aim = () => { if (now - aimAt < 1.2) return; aimAt = now; nextAim = now + rnd(8, 13); };
const blink = () => { if (now - aimAt > AIM + .4) blinkAt = now; nextBlink = now + rnd(2.4, 5); };
const rings = [];
const toCard = (X, Y) => [(X - map.cx) * map.s + map.x + look.x * 10 * map.s * 1.4, (Y - 1150) * map.s + map.y];

const petals = [], dust = [], discs = [];
const petal = burst => ({ x: rnd(-.05, 1.2), y: burst ? rnd(-.05, .3) : rnd(-.1, 1), z: Math.random(), i: Math.random() * 3 | 0, r: rnd(0, 6.28), w: rnd(-.9, .9), f: rnd(1.2, 2.6), q: rnd(0, 6.28), life: burst ? 1 : 0, burst });
for (let i = 0; i < 70; i++) dust.push({ x: Math.random(), y: Math.random(), r: rnd(2, 6), b: rnd(.3, .9), q: rnd(0, 6.28), s: rnd(.004, .014), f: i > 45 });
for (let i = 0; i < 7; i++) discs.push({ x: Math.random(), y: Math.random(), r: rnd(12, 28), b: rnd(.07, .15), q: rnd(0, 6.28), s: rnd(.002, .006) });
function face(p) { const c = toCard(715, 660); return Math.hypot((p[0] - c[0]) / (330 * map.s), (p[1] - c[1]) / (380 * map.s)); }

let V = []; const FLOATS = 9;
function spr(x, y, hx, hy, a, squash, uv, col, mode) {
  const c = Math.cos(a), s = Math.sin(a), out = [];
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = i * hx, py = j * hy * squash;
    out.push([x + px * c - py * s, y + px * s + py * c, uv ? uv[0] + (i + 1) / 2 * uv[2] : i, uv ? uv[1] + (j + 1) / 2 * uv[3] : j, ...col, mode]); }
  V.push(...out[0], ...out[1], ...out[2], ...out[2], ...out[1], ...out[3]);
}
const drawPetal = p => {
  const near = p.z > .9, s = near ? 34 : 8 + p.z * 15, x = p.x * W + Math.sin(now * .8 + p.q) * 14 + look.x * (6 + p.z * 34), y = p.y * H;
  let a = near ? .7 : .95; if (p.z > .45) a *= ease((face([x, y]) - .95) / .25);
  if (a > .01) spr(x, y, s, s, p.r, .35 + .65 * Math.abs(Math.cos(now * p.f + p.q)), [p.i / 3, near ? .5 : 0, 1 / 3, .5], [1, 1, 1, a], 0);
};
function sprites(list) {
  if (!V.length) return; const { p, u, a } = prog.spr; gl.useProgram(p); gl.uniform2f(u.R, W, H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.petals); gl.uniform1i(u.A, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); let o = 0;
  const on = []; for (const [n, k] of [['p', 2], ['q', 2], ['k', 4], ['m', 1]]) { const l = a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, FLOATS * 4, o * 4); o += k; on.push(l); }
  gl.drawArrays(gl.TRIANGLES, 0, V.length / FLOATS); on.forEach(l => gl.disableVertexAttribArray(l)); V = [];
}
function pass(name, a, b, more) {
  const { p, u, a: at } = prog[name]; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const l = at('p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  if (a) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(u.A, 0); } if (b) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(u.B, 1); }
  gl.uniform2f(u.R, W, H); gl.uniform4f(u.M, map.x, map.y, map.s, map.cx); gl.uniform1f(u.t, now); gl.uniform1f(u.K, K); gl.uniform2f(u.look, look.x, look.y);
  gl.uniform3f(u.beams, .13 * K * Math.sin(now * .7), .12 * K * Math.sin(now * .55 + 2.1), 0); more?.(u); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(l);
}

function step(dt) {
  now += dt;
  if (!held) { const idle = now - touched > 2; look.tx = gx + (idle ? .22 * K * Math.sin(now * .45) : 0); look.ty = gy + (idle ? .16 * K * Math.sin(now * .37 + 1) : 0); }
  const px = look.x, py = look.y, k = 1 - Math.exp(-dt * 6.5); look.x += (clamp(look.tx, -1, 1) - look.x) * k; look.y += (clamp(look.ty, -1, 1) - look.y) * k;
  // hair trails behind the head on a loose spring
  for (const [a, d] of [['x', look.x - px], ['y', look.y - py]]) { const v = 'v' + a; hair[v] += (-hair[a] * 60 - hair[v] * 7) * dt - d * 210 * K; hair[a] = clamp(hair[a] + hair[v] * dt, -24, 24); }
  bare = clamp(bare + (card.classList.contains('clean') ? dt : -dt) / .6);
  if (now > nextBlink) blink(); if (now > nextAim) aim();
  const s = now - aimAt, b = now - blinkAt, w = ease(s / .16) * (1 - ease((s - AIM) / .24)), bl = b < 0 ? 0 : b < .09 ? b / .09 : b < .13 ? 1 : clamp(1 - (b - .13) / .17);
  eye.l = Math.max(s >= 0 ? w : 0, bl, now < openAt + .3 ? 1 - ease((now - openAt) / .24) : 0); eye.r = bl; eye.w = s >= 0 ? w : 0;
  const n = Math.round(calm ? 0 : cfg.petal * .5); let steady = petals.filter(p => !p.burst).length; while (steady < n) petals.push(petal()), steady++;
  for (let i = petals.length; i--;) { const p = petals[i], v = .035 + p.z * .075 + (p.burst ? .05 : 0); p.y += v * dt; p.x -= v * .55 * dt * H / W; p.r += p.w * dt;
    if (p.y > 1.08 || p.x < -.2) { if (p.burst || steady > n) { petals.splice(i, 1); if (!p.burst) steady--; } else Object.assign(p, petal(), { y: rnd(-.25, -.05) }); } }
}
function draw() {
  fit(); gl.viewport(0, 0, cv.width, cv.height); const s = now - aimAt, open = 1 - eye.l;
  pass('stage', tex.stage);
  const speck = d => { const y = (d.y - now * d.s) % 1, yy = y < 0 ? y + 1 : y; spr(d.x * W + Math.sin(now * .5 + d.q) * 8 + look.x * (d.f ? 22 : -6), yy * H, d.r, d.r, 0, 1, null, [1, .86, .62, d.b * (.6 + .4 * Math.sin(now * 1.7 + d.q)) * Math.sin(Math.PI * yy) * (d.f ? ease((face([d.x * W, yy * H]) - .85) / .3) : 1)], 1); };
  dust.forEach(d => d.f || speck(d)); petals.forEach(p => p.z <= .45 && drawPetal(p)); sprites();
  pass('frame', tex.frame, null, u => gl.uniform2f(u.part, -2, -1));
  pass('fig', tex.figure, tex.eyes, u => {
    gl.uniform4f(u.pose, -.012 * eye.w + look.x * .016, eye.w, open * .6 - eye.w * .3, .016 * eye.w); gl.uniform4f(u.eye, eye.l, eye.r, look.x * 3.4 * open, look.y * 2.2 * open);
    gl.uniform3f(u.hair, hair.x, hair.y, 0); gl.uniform1f(u.fade, ease(bare)); });
  pass('floor', null, null, u => gl.uniform1f(u.fade, ease(bare))); pass('frame', tex.frame, null, u => gl.uniform2f(u.part, .74, .86));
  petals.forEach(p => p.z > .45 && drawPetal(p)); dust.forEach(d => d.f && speck(d));
  for (const d of discs) { const y = ((d.y - now * d.s) % 1 + 1) % 1, x = d.x * W + look.x * 30; spr(x, y * H, d.r, d.r, 0, 1, null, [1, .84, .66, d.b * Math.sin(Math.PI * y) * ease((face([x, y * H]) - .9) / .3)], 2); }
  // glint on the end cap of the microphone, with a ring that opens towards the viewer
  const [mx, my] = toCard(500, 785), g = Math.exp(-(((s - .42) / .17) ** 2)); if (g > .01) spr(mx, my, 46 + 74 * g, 46 + 74 * g, (s - .42) * .9, 1, null, [1, .96, .9, g], 3);
  if (s > .3 && s < 1.2) { const r = (s - .3) / .9; for (const o of [0, .18]) if (r > o) { const q = (r - o) / (1 - o), z = 14 + q * W * .42; spr(mx, my, z, z, 0, 1, null, [1, .86, .7, (1 - q) ** 1.6 * .55], 4); } }
  for (let i = rings.length; i--;) { const r = rings[i], q = (now - r.t) / .6; if (q >= 1) { rings.splice(i, 1); continue; } spr(r.x, r.y, 10 + q * 34, 10 + q * 34, 0, 1, null, [1, .9, .8, (1 - q) * .8], 4); }
  sprites(); const u = (s - .1) / 1.1; if (u > 0 && u < 1) pass('shine', null, null, l => gl.uniform1f(l.pos, -.4 + 2.500 * u));
}
let prev = 0, lost = false, slow = 0, seen = 0;
// slower phones get a slightly softer picture instead of a stutter
function pace(ms) { if (ms > 100) return; slow += ms; if (++seen < 90) return; if (slow / seen > 23 && fine > .55) fine *= .82; slow = seen = 0; }
function loop(ms) { requestAnimationFrame(loop); if (lost || document.hidden || !tex) { prev = ms; return; } pace(ms - prev); step(Math.min((ms - prev) / 1000, .05)); prev = ms; draw(); }

/* ---------- touch, tilt, buttons ---------- */
let downAt = null, pill = 0;
const at = e => { const r = card.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const follow = e => { const p = at(e), c = toCard(715, 660); look.tx = clamp((p[0] - c[0]) / (W * .45), -1, 1); look.ty = clamp((p[1] - c[1]) / (H * .32), -1, 1); touched = now; };
cv.addEventListener('pointerdown', e => { held = true; downAt = [e.clientX, e.clientY, performance.now()]; try { cv.setPointerCapture(e.pointerId); } catch {} follow(e); askTilt(); });
cv.addEventListener('pointermove', e => { if (held || e.pointerType === 'mouse') follow(e); });
const up = e => { held = false; touched = now; if (e.type === 'pointerup' && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 12 && performance.now() - downAt[2] < 450) tap(at(e)); downAt = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function tap([x, y]) {
  rings.push({ x, y, t: now }); const X = (x - map.x) / map.s + map.cx, Y = (y - map.y) / map.s + 1150, hit = (cx, cy, rx, ry) => ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 < 1;
  if (hit(530, 830, 150, 150)) { aim(); speak(SPOT.mic); love(2); }
  else if (hit(860, 704, 95, 60)) { blink(); speak(SPOT.tape); love(2); }
  else if (hit(745, 640, 190, 250)) { blink(); speak(byHeart()); love(1); }
  else if (hit(745, 480, 350, 280)) { hair.vx += rnd(-1, 1) > 0 ? 170 : -170; hair.vy -= 90; speak(SPOT.hair); love(1); }
  else if (!calm) for (let i = 0; i < 9 && petals.length < 90; i++) petals.push(petal(true));
  if (card.classList.contains('clean')) { $('back').classList.add('on'); clearTimeout(pill); pill = setTimeout(() => $('back').classList.remove('on'), 2600); }
}
$('aim').onclick = () => { aim(); speak(cfg.pts >= 100 ? LINES[3][1] : SPOT.mic); love(2); };
$('view').onclick = () => { card.classList.add('clean'); $('line').classList.remove('on'); $('back').classList.add('on'); clearTimeout(pill); pill = setTimeout(() => $('back').classList.remove('on'), 2600); };
$('back').onclick = () => { card.classList.remove('clean'); $('back').classList.remove('on'); $('view').focus({ preventScroll: true }); };

const DO = self.DeviceOrientationEvent, needAsk = typeof DO?.requestPermission === 'function'; let listening = false, asked = false;
function tilt(e) { if (e.gamma == null) return; if (!g0) g0 = [e.gamma, e.beta]; const a = e.gamma - g0[0], b = e.beta - g0[1]; g0[0] += a * .004; g0[1] += b * .004; gx = clamp(a / 22, -1, 1); gy = clamp(b / 26, -1, 1); }
function listen() { if (!listening) { listening = true; addEventListener('deviceorientation', tilt); } }
async function askTilt(force) {
  if (framed || !DO || listening || calm) return; if (!needAsk) return listen(); if (!force && (!cfg.gyro || asked)) return; asked = true;
  try { if (await DO.requestPermission() === 'granted') { cfg.gyro = true; save(); listen(); $('gyro').textContent = '傾斜感應已開啟'; } else $('gyro').textContent = '沒有取得權限，關掉 app 再開一次可以重試'; } catch {}
}
if (!needAsk) askTilt();
$('gyro').hidden = framed || !needAsk; $('gyro').onclick = () => askTilt(true);

const alone = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone, ios = /iP(hone|ad|od)/.test(navigator.userAgent); let prompt = null;
$('install').hidden = framed || !!alone;
$('how').textContent = ios ? '用 Safari 打開這一頁，點「分享」，選「加入主畫面」，再按「加入」。' : '打開瀏覽器選單，選「加到主畫面」或「安裝應用程式」。';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('add').hidden = false; });
$('add').onclick = async () => { if (!prompt) return; prompt.prompt(); await prompt.userChoice; prompt = null; $('add').hidden = true; };

const fill = () => { $('inName').value = cfg.name; $('inTitle').value = cfg.title; $('inPetal').value = cfg.petal; };
$('set').onclick = () => { fill(); $('sheet').showModal(); };
$('inName').oninput = e => { cfg.name = e.target.value.trim() || BASE.name; show(); save(); };
$('inTitle').oninput = e => { cfg.title = e.target.value.trim() || BASE.title; show(); save(); };
$('inPetal').oninput = e => { cfg.petal = +e.target.value; save(); };
$('reset').onclick = () => { cfg = { ...BASE, gyro: cfg.gyro }; fill(); show(); save(); };
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };

/* ---------- start ---------- */
const FILES = { stage: 'assets/stage.webp', figure: 'assets/figure.webp', eyes: 'assets/eyes.webp', petals: 'assets/petals.webp' };
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { boot(); lost = false; });
(async () => {
  let done = 0; const all = Object.entries(FILES);
  await Promise.all(all.map(async ([k, src]) => { const i = new Image(); i.src = src; await i.decode(); img[k] = i; $('pct').textContent = ` ${++done}/${all.length}`; }));
  boot(); fit(); card.classList.add('ready'); requestAnimationFrame(loop); self.__card = { aim, blink, eye, look, tap, get now() { return now; } };
})().catch(e => { console.error(e); $('load').textContent = '這支手機打不開動態畫面，換用 Safari 或 Chrome 再試一次。'; });
if (!framed && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
