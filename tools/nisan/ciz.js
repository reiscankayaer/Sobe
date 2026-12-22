import { FRAMES, GUNS } from './silahlar.js';

// Nişan çizgisi x=0, y=0'dır; z ileri gider (cm). Nişangâh resmin (600, 330) noktasına düşer.
export const [W, H, CX, CY, F, SS] = [1200, 860, 600, 330, 900, 2];

const HEAD = `#version 300 es
precision highp float;
uniform vec2 tile; out vec4 o;
float box(vec3 p, vec3 c, vec3 h, float r){ vec3 q=abs(p-c)-h+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p, vec2 c, float z0, float z1, float r, float e){ vec2 d=vec2(length(p.xy-c)-r, abs(p.z-(z0+z1)*.5)-(z1-z0)*.5)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float tube(vec3 p, vec2 c, float z0, float z1, float r, float i, float e){ float w=(r-i)*.5; vec2 d=vec2(abs(length(p.xy-c)-(r+i)*.5)-w, abs(p.z-(z0+z1)*.5)-(z1-z0)*.5)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float cap(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r1,r2,h); }
float cylv(vec3 p, vec3 c, float r, float h, float e){ vec2 d=vec2(length(p.xz-c.xz)-r, abs(p.y-c.y)-h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float cylh(vec3 p, vec3 c, float r, float h, float e){ vec2 d=vec2(length(p.yz-c.yz)-r, abs(p.x-c.x)-h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.1)*.27+noise(p*4.3)*.15+noise(p*8.7)*.08; }
vec2 res; void u(float d,float m){ if(d<res.x) res=vec2(d,m); }
void cut(float d){ res.x=max(res.x,-d); }
`;
const TAIL = `
vec3 nrm(vec3 p,float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
vec3 env(vec3 d,float r){ float s=mix(.04,.5,r);
  vec3 c=mix(vec3(.10,.095,.09),vec3(.34,.37,.41),smoothstep(-.4-s,.5+s,d.y));
  c+=vec3(1.9,1.8,1.65)*smoothstep(.75-s,.97,dot(d,normalize(vec3(-.55,.8,-.2))));
  c+=vec3(.55,.62,.72)*smoothstep(.7-s,.98,dot(d,normalize(vec3(.8,.45,-.3))));
  return c; }
float shadow(vec3 p,vec3 l){ float t=.15,s=1.; for(int i=0;i<26;i++){ float d=map(p+l*t).x; s=min(s,7.*d/t); t+=clamp(d,.12,1.6); if(s<.01||t>22.)break; } return clamp(s,0.,1.); }
vec4 shade(vec2 px){
  vec3 rd=normalize(vec3((px.x-600.)/900.,-(px.y-330.)/900.,1.)), ro=vec3(0);
  float t=6.; vec2 h; bool hit=false;
  for(int i=0;i<230;i++){ h=map(ro+rd*t); if(h.x<.0007*t){hit=true;break;} t+=h.x*.8; if(t>130.)break; }
  if(!hit) return vec4(0);
  vec3 p=ro+rd*t; float m=h.y; vec3 n=nrm(p,.012);
  vec3 a=vec3(.034,.035,.037); float ro_=.42, f0=.35, wear=1.;
  if(m>.5&&m<1.5){ a=vec3(.05,.05,.052); ro_=.68; f0=.05; wear=.35; }
  if(m>1.5&&m<2.5){ a=vec3(.20,.135,.075); ro_=.6; f0=.05; wear=.5; }
  if(m>2.5&&m<3.5){ float g=sin(p.x*7.+p.y*2.+fbm(vec3(p.xy*1.1,p.z*.1))*13.); a=mix(vec3(.055,.017,.007),vec3(.13,.042,.016),.5+.5*g)*(.75+.5*fbm(vec3(p.xy*9.,p.z*.8))); ro_=.33; f0=.05; wear=.15; }
  if(m>3.5&&m<4.5){ a=vec3(.062,.07,.032); ro_=.62; f0=.05; wear=.5; }
  if(m>4.5&&m<5.5){ a=vec3(.42,.27,.07); ro_=.3; f0=.7; wear=.3; }
  if(m>5.5&&m<6.5){ a=vec3(.035,.034,.034)*(.75+.6*fbm(p*2.)); ro_=.6; f0=.05; wear=0.; }
  if(m>6.5&&m<7.5){ a=vec3(.13,.13,.13); ro_=.36; f0=.5; wear=.5; }
  if(m>7.5&&m<8.5){ a=vec3(.14,.014,.014); ro_=.5; f0=.05; wear=.2; }
  if(m>8.5&&m<9.5){ a=vec3(.85); ro_=.6; f0=.05; wear=0.; }
  if(m>9.5&&m<10.5){ a=vec3(.024,.025,.03); ro_=.95; f0=.02; wear=0.; }
  if(m>10.5){ return vec4(vec3(1.,.25,.08),1); }
  // İnce yüzey dokusu
  float gr=(m>5.5&&m<6.5)?5.:(m>9.5?9.:16.), am=(m>5.5&&m<6.5)?.10:(m>9.5?.14:.035);
  vec3 b=vec3(noise(p*gr),noise(p*gr+31.),noise(p*gr+67.))-.5; n=normalize(n+b*am);
  // Aşınmış kenarlar: dışbükey yerlerde metal parlar.
  float cv=clamp((map(p+n*.0).x-map(p-n*.09).x-.09)*-22.,0.,1.);
  float edge=clamp((map(p-n*.10).x+.10)*13.,0.,1.)*(.35+.65*smoothstep(.4,.6,fbm(p*vec3(5.,5.,1.2))));
  a=mix(a,(m<1.5)?vec3(.30,.29,.27):a*1.55,edge*wear*.75);
  a*=.9+.2*fbm(p*1.3);
  float ao=1.; for(int i=1;i<6;i++){ float d=.16*float(i*i)*.5; ao-=(d-map(p+n*d).x)*.34/float(i); } ao=clamp(ao,.06,1.);
  vec3 l=normalize(vec3(-.5,.85,-.35)); float sh=shadow(p+n*.05,l);
  vec3 v=-rd, r=reflect(rd,n); float fr=f0+(1.-f0)*pow(1.-max(dot(n,v),0.),5.)*(1.-ro_*.7);
  vec3 hv=normalize(l+v); float nh=max(dot(n,hv),0.), k=ro_*ro_; k*=k; float D=k/(3.14*pow(nh*nh*(k-1.)+1.,2.));
  vec3 spec=(f0>.3)?mix(vec3(.55),a*2.2+.25,.6):vec3(1.);
  vec3 c=a*(vec3(2.5,2.35,2.1)*max(dot(n,l),0.)*sh+vec3(.62,.68,.76)*(.55+.45*n.y)*ao+vec3(.25,.22,.2)*max(dot(n,normalize(vec3(.8,.2,-.6))),0.)*ao);
  c+=env(r,ro_)*fr*spec*ao*(.35+.65*sh)*(1.-ro_*.55); c+=spec*D*fr*max(dot(n,l),0.)*sh*.55;
  // Uzaktaki namlu hafifçe solar; derinlik hissi verir.
  c=mix(c,vec3(.20,.21,.22),clamp((t-34.)/190.,0.,.2));
  c*=.5;
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  return vec4(pow(c,vec3(1./2.2)),1); }
void main(){ vec2 px=(gl_FragCoord.xy+tile)/${SS}.; px.y=${H}.-px.y; vec4 c=shade(px); o=vec4(c.rgb*c.a,c.a); }`;

const f = (n) => (Number.isInteger(n) ? n + '.' : String(n));
const v = (...a) => `vec${a.length}(${a.map(f)})`;
/** Parça listesini uzaklık fonksiyonuna çevirir. */
const body = (parts) =>
  parts.map((p) => {
    const [kind, ...a] = p;
    const put = (d, m) => (kind[0] === '-' ? `cut(${d});` : `u(${d},${f(m)});`);
    switch (kind.replace('-', '')) {
      case 'box': { const [x, y, z, hx, hy, hz, r, m] = a; return put(`box(p,${v(x, y, z)},${v(hx, hy, hz)},${f(r)})`, m); }
      case 'cyl': { const [x, y, z0, z1, r, m, e = 0.06] = a; return put(`cyl(p,${v(x, y)},${f(z0)},${f(z1)},${f(r)},${f(e)})`, m); }
      case 'tube': { const [x, y, z0, z1, r, i, m, e = 0.05] = a; return put(`tube(p,${v(x, y)},${f(z0)},${f(z1)},${f(r)},${f(i)},${f(e)})`, m); }
      case 'cylv': { const [x, y, z, r, h, m, e = 0.06] = a; return put(`cylv(p,${v(x, y, z)},${f(r)},${f(h)},${f(e)})`, m); }
      case 'cylh': { const [x, y, z, r, h, m, e = 0.06] = a; return put(`cylh(p,${v(x, y, z)},${f(r)},${f(h)},${f(e)})`, m); }
      case 'cap': { const [s, t, r1, r2, m] = a; return put(`cap(p,${v(...s)},${v(...t)},${f(r1)},${f(r2)})`, m); }
      case 'soft': { // yumuşak birleşen kapsüller (eldiven, kol)
        const [list, k, m, bump = 0] = a;
        return `{float d=1e3;${list.map(([s, t, r1, r2]) => `d=smin(d,cap(p,${v(...s)},${v(...t)},${f(r1)},${f(r2)}),${f(k)});`).join('')}${bump ? `if(d<1.)d+=(fbm(p*vec3(.55,.8,.45))-.5)*${f(bump)};` : ''}u(d*.85,${f(m)});}`;
      }
      case 'glsl': return a[0];
      // Parçaları birlikte kaydırır.
      case 'move': return `{vec3 keep=p; p-=${v(...a[0])};\n${body(a[1])}\np=keep;}`;
    }
    throw new Error(kind);
  }).join('\n');
const compile = (parts) => `vec2 map(vec3 p){ res=vec2(1e3,0.);\n${body(parts)}\nreturn res; }`;

const canvas = document.createElement('canvas');
[canvas.width, canvas.height] = [W * SS, H * SS];
const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
function program(src) {
  const pr = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);gl_Position=vec4(p,0,1);}'], [gl.FRAGMENT_SHADER, src]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); return pr;
}

window.draw = async (id, frame = 0) => {
  gl.useProgram(program(HEAD + compile(GUNS[id](...FRAMES[id][frame])) + TAIL));
  gl.enable(gl.SCISSOR_TEST);
  const T = 240; // küçük karolar ekran kartını kilitlemez
  for (let y = 0; y < canvas.height; y += T) for (let x = 0; x < canvas.width; x += T) {
    gl.scissor(x, y, T, T); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (x % 960 === 0) { gl.finish(); await new Promise((r) => setTimeout(r)); }
  }
  const small = document.createElement('canvas');
  [small.width, small.height] = [W, H];
  const ctx = small.getContext('2d');
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(canvas, 0, 0, W, H);
  const blob = await new Promise((r) => small.toBlob(r));
  await fetch(`/${id}/${frame || ''}`, { method: 'POST', body: blob });
  const img = document.body.appendChild(new Image());
  img.src = URL.createObjectURL(blob);
};
window.done = false; window.failed = [];
const only = new URLSearchParams(location.search).get('silah')?.split(',');
for (const id of only ?? Object.keys(GUNS))
  for (let i = 0; i < FRAMES[id].length; i++) await window.draw(id, i).catch((e) => window.failed.push(id + ': ' + e));
window.done = true;
