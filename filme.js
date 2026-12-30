/* O filme: um canvas só. Cada troca de cena é um mergulho na pupila do bicho. */
(() => {
  const filme = document.querySelector('.filme'), palco = filme.querySelector('.palco');
  const tela = document.getElementById('tela');
  const falas = [...filme.querySelectorAll('.fala')];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const retrato = () => innerWidth <= innerHeight;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* olho: [segundo, x, y] da pupila no recorte vertical, medido quadro a quadro.
     a/b: meia largura e meia altura da pupila, em frações da altura da imagem.
     caixa: quanto da altura da tela a imagem ocupa. larga: converte a medida para
     o recorte horizontal (desktop) do mesmo vídeo. */
  const coluna = x0 => ({ x: x => (x0 + 712 * x) / 1920, y: y => y, z: 1 });
  const faixa = (y0, h) => ({ x: x => x, y: y => (y * 1920 - y0) / h, z: 1920 / h });
  const CENAS = [
    { nome: 'olho', fenda: 1, giro: .31, fundo: .3, caixa: 1, foco: .62, a: .025, b: .075, larga: faixa(260, 760),
      olho: [[0, .56, .321], [.5, .527, .325], [1, .499, .327], [1.5, .473, .33], [1.83, .443, .327], [2.33, .417, .33], [2.83, .4, .333]] },
    { nome: 'familia', fenda: 0, giro: 0, fundo: 1, caixa: .8, foco: .5, a: .018, b: .018, larga: coluna(530),
      olho: [[0, .7, .459], [.5, .698, .454], [1.5, .7, .449], [3.2, .727, .441]] },
    { nome: 'tosa', fenda: 0, giro: 0, fundo: 1, caixa: .78, foco: .3, a: .022, b: .022, larga: coluna(560),
      olho: [[0, .533, .415], [.5, .486, .392], [1, .452, .377], [1.5, .433, .363], [2, .475, .4], [2.4, .51, .43]] },
    { nome: 'clinica', fenda: 1, giro: .09, fundo: 1.15, caixa: 1, foco: .45, a: .026, b: .062, larga: faixa(0, 640),
      olho: [[0, .438, .157], [.33, .435, .149], [.83, .429, .137], [1.33, .428, .125], [1.83, .431, .117], [2.5, .438, .116]] },
    { nome: 'leva', fenda: 0, giro: 0, fundo: 1, caixa: .82, foco: .55, a: .009, b: .009, larga: coluna(830),
      olho: [[0, .496, .338], [.5, .501, .336], [1.17, .503, .332], [1.83, .494, .328], [2.5, .487, .324], [3, .484, .321]] },
    { nome: 'loja', foto: 1, fenda: 1, giro: 0, fundo: 1, caixa: .8, foco: .4, a: .1, b: .1, larga: coluna(0), olho: [[0, .5, .5]] },
  ].map(({ caixa, foco, a, b, olho, larga: l, ...c }) => ({ ...c,
    m: { caixa, foco, a, b, olho },
    d: { caixa: 1, foco: .5, a: a * l.z, b: b * l.z, olho: olho.map(([t, x, y]) => [t, l.x(x), l.y(y)]) } }));
  const N = CENAS.length, FOLGA = .75, PARADA = .46;

  const gl = tela.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
  uniform vec2 R; uniform sampler2D A,B;
  uniform vec4 qa,qb;            // off.xy, tam.xy em px
  uniform vec2 ca,cs; uniform float za,zb,t,m,abre,tempo;
  uniform vec3 pup; uniform float fenda;   // a,b,giro em px
  uniform vec4 fa;               // caixa A, caixa B, fundo A, fundo B
  uniform vec4 lente; uniform float cao; uniform float largo;
  const vec3 INK=vec3(.027,.071,.122); const vec3 IRIS=vec3(.95,.84,.36);
  float forma(vec2 q,vec2 r,float g,float f){float c=cos(g),s=sin(g);q=mat2(c,s,-s,c)*q;
    float sl=abs(q.x)/r.x+(q.y*q.y)/(r.y*r.y); float ro=length(q/r); return mix(ro,sl,f);}
  vec3 dog(vec3 c){vec3 l=pow(c,vec3(2.2));float y=.33*l.r+.67*l.g;
    return pow(clamp(vec3(y,y*.94,l.b*.97+.03*y),0.,1.),vec3(1./2.2));}
  vec3 cena(sampler2D T,vec4 q,vec2 px,float cx,float fd,vec2 tela){
    vec2 uv=(px-q.xy)/q.zw; vec3 c=texture2D(T,clamp(uv,.002,.998)).rgb;
    float y=px.y/R.y; float g=smoothstep(cx*.5,cx*.985,y);
    float s=mix(g*min(fd,1.),g*.7*fd,largo);
    s=max(s,largo*.62*min(fd,1.)*(1.-smoothstep(.0,.62,tela.x/R.x))*smoothstep(.2,.9,tela.y/R.y));
    c=mix(c,INK,clamp(s,0.,1.)); c*=mix(.62,1.,smoothstep(0.,.13,tela.y/R.y)); return c;}
  float rnd(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23))+tempo)*43758.5);}
  void main(){
    vec2 px=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
    vec2 pa=ca+(px-cs)/za;
    vec3 c=cena(A,qa,pa,fa.x,fa.z,px);
    if(abre<1.){float e=forma(px-ca,pup.xy*(.02+pow(abre,2.6)*42.),pup.z,1.);
      c=mix(c,INK*.35,smoothstep(.72,1.,e)*(1.-smoothstep(.85,1.,abre)));}
    if(t>0.){
      float d=forma(px-cs,pup.xy*m,pup.z,fenda);
      vec2 ref=(px-cs)*(1.-.22*smoothstep(.55,1.,d));
      vec2 pb=cs+ref/zb;
      vec3 b=cena(B,qb,pb,fa.y,fa.w,px)*smoothstep(.04,.42,t);
      b*=mix(1.,.45,smoothstep(.6,1.,d)*(1.-smoothstep(.75,1.,t)));
      float borda=smoothstep(.9,1.03,d);
      float aro=smoothstep(.86,1.,d)*(1.-smoothstep(1.,1.5,d));
      c=mix(b,c,borda); c+=IRIS*aro*.34*sin(3.1416*min(t*1.05,1.));
    }
    if(cao>0.){
      float d=forma(px-lente.xy,lente.zw,0.,1.);
      float in_=1.-smoothstep(.97,1.,d);
      vec3 v=dog(c)*1.06;
      vec3 fora=c*mix(1.,.8,cao);
      c=mix(fora,mix(c,v,cao),in_);
      float aro=smoothstep(.955,.985,d)*(1.-smoothstep(1.03,1.07,d));
      c=mix(c,IRIS,aro*cao*(1.-smoothstep(.78,.86,px.y/R.y)));
    }
    c+=(rnd(px)-.5)*.035;
    gl_FragColor=vec4(c,1.);
  }`;

  let U = {}, texs = [], ok = false;
  function monta() {
    const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    for (const n of ['R', 'A', 'B', 'qa', 'qb', 'ca', 'cs', 'za', 'zb', 't', 'm', 'abre', 'tempo', 'pup', 'fenda', 'fa', 'lente', 'cao', 'largo'])
      U[n] = gl.getUniformLocation(p, n);
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
    texs = CENAS.map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([7, 18, 31]));
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      return x; });
    ok = true;
  }
  const sobe = (i, fonte) => { gl.bindTexture(gl.TEXTURE_2D, texs[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fonte); };

  let k, W, H, dpr, midia = [], largura = 0;
  function carregaFoto(i) {
    const c = midia[i]; if (c.img) return;
    c.img = new Image(); c.img.src = c.foto;
    c.img.decode().then(() => { if (midia[i] !== c) return; c.w = c.img.naturalWidth; c.h = c.img.naturalHeight; c.pronta = 1; if (ok && !c.viva) sobe(i, c.img); acorda(); })
      .catch(() => { c.img = null; });
  }
  function carregaVideo(i) {
    const c = midia[i]; if (!c || c.v || CENAS[i].foto || calmo) return;
    const v = c.v = document.createElement('video');
    v.muted = v.loop = v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:.01;pointer-events:none;left:0;top:0';
    v.src = c.video; palco.prepend(v);
  }
  function mede() {
    const novo = retrato() ? 'm' : 'd';
    W = palco.clientWidth; H = palco.clientHeight; largura = innerWidth;
    dpr = Math.min(devicePixelRatio || 1, W > 900 ? 1.25 : 1.75);
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
    gl.viewport(0, 0, tela.width, tela.height);
    if (novo !== k) {
      k = novo; midia.forEach(c => c.v && (c.v.pause(), c.v.removeAttribute('src'), c.v.load(), c.v.remove()));
      midia = CENAS.map(c => ({ foto: c.foto ? 'i/loja.webp' : `i/${c.nome}-${k}.webp`, video: `v/${c.nome}-${k}.mp4`, w: 9, h: 16 }));
      carregaFoto(0);
    }
    const curso = filme.offsetHeight - H;
    filme.querySelectorAll('.marco').forEach(x => { x.style.top = (+x.dataset.ir + .12) / (N - 1 + FOLGA) * curso + 'px'; });
    acorda();
  }
  function encaixa(i) {
    const c = midia[i], g = CENAS[i][k], bh = g.caixa * tela.height, s = Math.max(tela.width / c.w, bh / c.h);
    const w = c.w * s, h = c.h * s; return [(tela.width - w) * g.foco, (bh - h) * .5, w, h];
  }
  function pupila(i, q) {
    const g = CENAS[i][k], c = midia[i], o = g.olho; let x = o[0][1], y = o[0][2];
    if (c.viva && c.v.duration) {
      const D = c.v.duration, t = c.v.currentTime < D / 2 ? c.v.currentTime : D - c.v.currentTime;
      for (let j = 1; j < o.length; j++) if (t >= o[j - 1][0]) { const f = clamp((t - o[j - 1][0]) / (o[j][0] - o[j - 1][0])); x = lerp(o[j - 1][1], o[j][1], f); y = lerp(o[j - 1][2], o[j][2], f); }
    }
    return { x: q[0] + x * q[2], y: q[1] + y * q[3], a: g.a * q[3], b: g.b * q[3] };
  }

  const dedo = { x: .5, y: .4, alvoX: .5, alvoY: .4, ate: 0 };
  const segue = e => { if (atual < N - 1.3) return; dedo.alvoX = e.clientX / W; dedo.alvoY = clamp(e.clientY / H, .12, .5); dedo.ate = performance.now() + 2600; };
  tela.addEventListener('pointerdown', segue, { passive: true });
  tela.addEventListener('pointermove', segue, { passive: true });

  let atual = 0, visivel = true, rodando = false, inicio = 0, saudou = calmo;
  function progresso() { const r = filme.getBoundingClientRect(); return clamp(-r.top / (filme.offsetHeight - H)) * (N - 1 + FOLGA); }

  function quadro(agora) {
    if (!visivel || !ok) { rodando = false; return; }
    const alvo = progresso(); atual = Math.abs(alvo - atual) > 1.5 ? alvo : lerp(atual, alvo, calmo ? 1 : .16);
    const i = Math.min(N - 1, Math.floor(atual)), loc = i === N - 1 ? 0 : atual - i;
    const t = clamp((loc - PARADA) / (1 - PARADA)), prox = Math.min(i + 1, N - 1);

    carregaFoto(i); carregaFoto(prox); if (midia[i].pronta) carregaVideo(i); if (loc > .08) carregaVideo(prox);
    midia.forEach((c, j) => { if (!c.v) return;
      const usa = j === i || (j === prox && loc > .3);
      if (usa && c.v.paused) c.v.play().catch(() => {}); else if (!usa && !c.v.paused) c.v.pause();
      if (usa && c.v.readyState >= 2 && c.v.currentTime !== c.tt && c.v.currentTime > 0) { c.tt = c.v.currentTime; c.viva = 1; c.w = c.v.videoWidth; c.h = c.v.videoHeight; sobe(j, c.v); }
    });

    if (!inicio && midia[0].pronta) inicio = agora;
    const abre = saudou || i > 0 ? 1 : inicio ? clamp((agora - inicio) / 2600) : 0; if (abre >= 1) saudou = true;
    const C = CENAS[i], q = encaixa(i), p = pupila(i, q), TW = tela.width, TH = tela.height;
    const e = t * t * (3 - 2 * t), cx = lerp(p.x, TW / 2, e * .8), cy = lerp(p.y, TH * .46, e * .8);
    const lx = Math.max(cx, TW - cx), ly = Math.max(cy, TH - cy);
    let M = C.fenda ? Math.max(2, lx / p.a + ly / p.b) : Math.hypot(lx, ly) / p.a; M *= 1.3;
    const m = Math.exp(t * Math.log(M)), za = Math.pow(m, .72) * (1 + (calmo ? 0 : .05 * loc));

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[i]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[prox]); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(U.R, TW, TH); gl.uniform4fv(U.qa, q); gl.uniform4fv(U.qb, encaixa(prox));
    gl.uniform2f(U.ca, p.x, p.y); gl.uniform2f(U.cs, cx, cy); gl.uniform1f(U.za, za); gl.uniform1f(U.zb, lerp(1.5, 1, e));
    gl.uniform1f(U.t, t); gl.uniform1f(U.m, m); gl.uniform1f(U.abre, abre); gl.uniform1f(U.tempo, calmo ? 0 : (agora / 1000) % 7);
    gl.uniform3f(U.pup, p.a, p.b, C.giro); gl.uniform1f(U.fenda, C.fenda);
    gl.uniform4f(U.fa, C[k].caixa, CENAS[prox][k].caixa, C.fundo, CENAS[prox].fundo);
    gl.uniform1f(U.largo, k === 'd' ? 1 : 0);
    const cao = i === N - 1 ? suave(0, .12, atual - i) : 0;
    if (agora > dedo.ate) { const s = calmo ? 0 : agora / 1000; dedo.alvoX = .5 + .24 * Math.sin(s * .7); dedo.alvoY = .34 + .04 * Math.sin(s * 1.1); }
    dedo.x = lerp(dedo.x, dedo.alvoX, .12); dedo.y = lerp(dedo.y, dedo.alvoY, .12);
    gl.uniform1f(U.cao, cao); gl.uniform4f(U.lente, dedo.x * TW, dedo.y * TH, (k === 'm' ? .13 : .2) * TH, (k === 'm' ? .22 : .32) * TH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    falas.forEach((f, j) => {
      const entra = j === 0 ? (calmo ? 1 : suave(.45, .85, abre)) : suave(j - .14, j - .02, atual);
      const sai = j === N - 1 ? 0 : suave(j + PARADA - .06, j + PARADA + .12, atual);
      const o = entra * (1 - sai); f.style.opacity = o.toFixed(3);
      f.style.transform = calmo ? '' : `translateY(${((1 - entra) * 26 - sai * 18).toFixed(1)}px)`;
    });
    requestAnimationFrame(quadro);
  }
  function acorda() { if (!rodando && visivel && ok) { rodando = true; requestAnimationFrame(quadro); } }

  function semWebgl() { // sem WebGL: fotos paradas, texto trocando
    const troca = () => { H = palco.clientHeight; k = retrato() ? 'm' : 'd'; const a = progresso(), i = Math.min(N - 1, Math.round(a));
      palco.style.backgroundImage = `linear-gradient(transparent 40%,#07121f 88%),url(i/${CENAS[i].foto ? 'loja' : CENAS[i].nome + '-' + k}.webp)`;
      falas.forEach((f, j) => { f.style.opacity = j === i ? 1 : 0; }); };
    tela.remove(); addEventListener('scroll', troca, { passive: true }); addEventListener('resize', troca); troca();
  }

  if (!gl) return semWebgl();
  try { monta(); } catch (err) { console.error('filme:', err); return semWebgl(); }
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
  tela.addEventListener('webglcontextrestored', () => { monta(); midia.forEach((c, i) => { c.viva = 0; c.tt = -1; if (c.pronta) sobe(i, c.img); }); acorda(); });
  mede(); atual = progresso(); if (atual > .3) saudou = true;
  let ag; addEventListener('resize', () => { clearTimeout(ag); ag = setTimeout(() => { if (innerWidth !== largura || palco.clientHeight !== H) mede(); }, 120); });
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acorda(); else midia.forEach(c => c.v && c.v.pause()); }).observe(palco);
  // Modo de pouca energia do iPhone segura o autoplay: o primeiro toque libera.
  addEventListener('touchend', () => midia.forEach(c => { if (c.v && c.v.paused && visivel) c.v.play().catch(() => {}); }), { once: true, passive: true });
})();
