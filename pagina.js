(() => {
  const ZAP = 'https://wa.me/5511944930843?text=';
  const $ = s => document.querySelector(s);
  const junta = l => new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(l);

  // menu
  const menu = $('#menu'), abre = $('.abre');
  const alterna = v => { menu.classList.toggle('aberto', v); menu.inert = !v; abre.setAttribute('aria-expanded', v);
    document.body.style.overflow = v ? 'hidden' : ''; (v ? $('.fecha') : abre).focus({ preventScroll: true }); };
  abre.onclick = () => alterna(true); $('.fecha').onclick = () => alterna(false);
  menu.addEventListener('click', e => e.target.closest('a[href^="#"]') && alterna(false));
  addEventListener('keydown', e => e.key === 'Escape' && !menu.inert && alterna(false));

  // topo: some ao descer, volta ao subir
  const topo = $('.topo'), filme = $('.filme'); let antes = scrollY;
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - antes) < 8) return;
    topo.classList.toggle('sobe', y > antes && y > 80); topo.classList.toggle('solido', y > filme.offsetHeight - innerHeight); antes = y; }, { passive: true });

  // especialidades
  const pergunta = $('#perguntar');
  $('.lista').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    const l = [...document.querySelectorAll('.lista [aria-pressed=true]')].map(x => x.textContent.toLowerCase());
    pergunta.textContent = l.length === 0 ? 'Perguntar pelo WhatsApp' : l.length < 3 ? `Perguntar sobre ${junta(l)}` : `Perguntar sobre ${l.length} opções`;
    pergunta.href = ZAP + encodeURIComponent(l.length ? `Olá! Gostaria de saber mais sobre ${junta(l)}.` : 'Olá! Gostaria de falar com a clínica.');
  });

  // pedido
  const form = $('#pedido'), balao = $('.balao');
  const texto = () => { const d = new FormData(form), s = d.getAll('serv'), n = d.get('nome').trim(), pet = d.get('pet');
    return `Olá! Gostaria de marcar ${s.length ? junta(s) : 'um horário'} para ${n ? `${n}, meu ${pet}` : `meu ${pet}`}. Quais horários vocês têm?`; };
  const mostra = () => { const t = texto(); balao.textContent = t; $('#enviar').href = ZAP + encodeURIComponent(t); };
  form.addEventListener('input', mostra); mostra();
  form.addEventListener('submit', e => { e.preventDefault(); $('#enviar').click(); });

  // pôr do sol e botão fixo
  const video = $('.ceu video'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return video.pause();
    if (calmo) return;
    if (!video.src) video.src = `v/fim-${innerWidth <= innerHeight ? 'm' : 'd'}.mp4`;
    video.play().catch(() => {});
  }, { rootMargin: '300px' }).observe(video);
  new IntersectionObserver(([e]) => $('#fixo').classList.toggle('some', e.isIntersecting || e.boundingClientRect.top < 0)).observe($('.fim'));
  new IntersectionObserver(([e]) => $('#fixo').classList.toggle('escuro', e.isIntersecting), { rootMargin: '-90% 0px 0px 0px' }).observe($('.promo'));
})();
