{
'use strict';
/* área do cliente da LIDA: lê só o que o servidor libera pro código do cliente */
const SUPA_URL = 'https://jreymxpeijygbtawfksp.supabase.co';
const SUPA_KEY = 'sb_publishable_y5bUqwAB0mm_hkkXm6taAQ_DdEvqfRl';
const CHAVE = 'lida-cliente-sessao';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => iso(new Date());
const parse = s => { const [y, m, d] = String(s || '').split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const fmt = s => { if (!s) return ''; const d = parse(s); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
const curto = s => { if (!s) return ''; const d = parse(s); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) { } };

const P = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  inicio: P('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  aprovar: P('<path d="M20 6L9 17l-5-5"/>'),
  calendario: P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  financeiro: P('<rect x="2" y="6" width="20" height="13" rx="3"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6 9.5h.01M18 15.5h.01"/>'),
  mais: P('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
  sair: P('<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>'),
  share: P('<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/>'),
  plusq: P('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  baixar: P('<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>'),
  dots: P('<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>'),
  link: P('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'),
  voltar: P('<path d="M15 18l-6-6 6-6"/>'),
  seta: P('<path d="M9 18l6-6-6-6"/>'),
  app: P('<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>'),
};
const STATUS = { roteiro: 'em roteiro', design: 'em criação', 'gravação': 'pra gravar', 'edição': 'em edição', 'aprovação': 'pra aprovar', agendado: 'agendado', publicado: 'publicado' };

const S = { token: lsGet(CHAVE), dados: null, rota: 'inicio', mes: null, dia: null, abertos: {}, ajuste: null, enviando: false, carregando: false, erro: '', instalar: null };

async function rpc(fn, args) {
  const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`servidor ${r.status}`);
  return r.json();
}
function toast(t, ms) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms || 2600); }

/* ---------- dados ---------- */
const itens = tipo => (S.dados && S.dados.itens || []).filter(i => i.tipo === tipo);
const posts = () => itens('post').map(i => ({ ...i.dados, id: i.id, aprovacao: i.aprovacao, comentario: i.comentario, decidido_em: i.decidido_em })).sort((a, b) => `${a.data}${a.hora || ''}`.localeCompare(`${b.data}${b.hora || ''}`));
const pendentes = () => posts().filter(p => p.aprovacao === 'pendente');
const um = tipo => (itens(tipo)[0] || {}).dados || null;

async function carregar(silencioso) {
  if (!S.token) return render();
  if (!silencioso) { S.carregando = true; render(); }
  try {
    const r = await rpc('lida_portal_dados', { p_token: S.token });
    if (!r || !r.ok) { sair(true); return; }
    S.dados = r; S.erro = '';
  } catch (e) { S.erro = 'sem conexão agora. tenta de novo em instantes.'; }
  S.carregando = false; render();
}
function sair(expirou) {
  const t = S.token; S.token = null; S.dados = null; lsSet(CHAVE, null);
  if (t && !expirou) rpc('lida_portal_sair', { p_token: t }).catch(() => { });
  if (expirou) S.erro = 'teu acesso mudou ou expirou. entra de novo com o código que a LIDA te mandou.';
  render();
}
async function entrar(codigo) {
  S.enviando = true; S.erro = ''; render();
  try {
    const r = await rpc('lida_portal_entrar', { p_codigo: codigo });
    if (r && r.ok) { S.token = r.token; lsSet(CHAVE, r.token); S.enviando = false; S.rota = 'inicio'; await carregar(); if (!standalone()) setTimeout(() => abrirInstalar(true), 700); return; }
    S.erro = (r && r.erro) || 'não deu pra entrar.';
  } catch (_) { S.erro = 'sem conexão agora. tenta de novo em instantes.'; }
  S.enviando = false; render();
}
/* pedido de ajuste por áudio: grava no navegador ou escolhe um áudio do celular */
const mmss = s => `${Math.floor((s || 0) / 60)}:${String(Math.round(s || 0) % 60).padStart(2, '0')}`;
function blocoAudio(id) {
  const g = S.grav && S.grav.id === id ? S.grav : null;
  if (g && g.gravando) return `<div class="aud"><span class="aud-rec"><i></i>gravando <b id="aud-t">${mmss((Date.now() - g.inicio) / 1000)}</b></span><button class="btn" data-act="grav-fim">parar</button></div>`;
  if (g && g.url) return `<div class="aud"><audio controls src="${g.url}" preload="metadata"></audio><button class="btn ghost" data-act="grav-del">apagar áudio</button></div>`;
  const pode = !!(navigator.mediaDevices && window.MediaRecorder);
  return `<div class="aud">${pode ? `<button class="btn ghost" data-act="grav-ini" data-id="${esc(id)}">🎙️ gravar áudio</button>` : ''}<label class="btn ghost aud-arq">enviar um áudio<input type="file" accept="audio/*" data-aud-arq="${esc(id)}" hidden></label></div><p class="aud-dica">pode escrever, mandar áudio ou os dois.</p>`;
}
function limparAudio() { const g = S.grav; if (g) { clearInterval(g.timer); if (g.stream) g.stream.getTracks().forEach(t => t.stop()); if (g.url) URL.revokeObjectURL(g.url); } S.grav = null; }
async function gravarAudio(id) {
  limparAudio();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const nav = /CriOS/.test(navigator.userAgent) ? 'Chrome' : /FxiOS/.test(navigator.userAgent) ? 'Firefox' : 'Safari';
    const negado = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    toast(negado
      ? (ios ? `o microfone tá bloqueado pro ${nav}. abre os ajustes do aparelho › ${nav} › microfone, liga e recarrega a página. ou toca em "enviar um áudio" e manda um gravado no celular.` : 'o microfone tá bloqueado pra este site. libera no cadeado ao lado do endereço e recarrega a página, ou envia um áudio gravado.')
      : 'não achei um microfone pra usar. toca em "enviar um áudio" e manda um gravado no celular.', 9000);
    return;
  }
  const tipo = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
  const g = S.grav = { id, stream, rec, partes: [], inicio: Date.now(), gravando: true };
  rec.ondataavailable = e => { if (e.data && e.data.size) g.partes.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop()); clearInterval(g.timer);
    g.blob = new Blob(g.partes, { type: (rec.mimeType || tipo || 'audio/webm').split(';')[0] });
    g.dur = (Date.now() - g.inicio) / 1000; g.gravando = false; g.url = URL.createObjectURL(g.blob);
    if (S.grav === g) render();
  };
  rec.start(1000);
  g.timer = setInterval(() => { const el = document.getElementById('aud-t'); if (el) el.textContent = mmss((Date.now() - g.inicio) / 1000); if (Date.now() - g.inicio > 15 * 60 * 1000) rec.stop(); }, 500);
  render();
}
function audioArquivo(id, f) {
  if (!f) return;
  if (!/^audio\//.test(f.type || '')) { toast('escolhe um arquivo de áudio'); return; }
  if (f.size > 15 * 1024 * 1024) { toast('esse áudio é grande demais. manda um de até uns 15 minutos.'); return; }
  limparAudio();
  const g = S.grav = { id, blob: f, url: URL.createObjectURL(f), dur: 0, gravando: false };
  const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => { if (isFinite(a.duration)) g.dur = a.duration; }; a.src = g.url;
  render();
}
async function enviarAudio(id) {
  const g = S.grav; if (!g || g.id !== id || !g.blob) return null;
  const fd = new FormData(); fd.append('t', S.token); fd.append('ref', id); fd.append('duracao', String(Math.round(g.dur || 0)));
  const ext = /mp4|m4a|aac/.test(g.blob.type) ? 'm4a' : /ogg/.test(g.blob.type) ? 'ogg' : /mpeg|mp3/.test(g.blob.type) ? 'mp3' : /wav/.test(g.blob.type) ? 'wav' : 'webm';
  fd.append('audio', g.blob, `ajuste.${ext}`);
  const r = await fetch(`${SUPA_URL}/functions/v1/portal-audio`, { method: 'POST', body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.erro || 'não deu pra enviar o áudio.');
  return g.dur || 0;
}
async function enviarAjuste(id) {
  const t = document.getElementById('aj-' + id); const v = t ? t.value.trim() : '';
  const temAudio = !!(S.grav && S.grav.id === id && S.grav.blob);
  if (!v && !temAudio) { toast('conta o que precisa mudar, por escrito ou em áudio'); return; }
  S.enviando = true; render();
  let nota = '';
  if (temAudio) {
    try { const d = await enviarAudio(id); nota = `[áudio${d ? ` de ${mmss(d)}` : ''} enviado]`; }
    catch (e) { S.enviando = false; render(); toast(e.message || 'não deu pra enviar o áudio.'); return; }
  }
  S.enviando = false;
  await decidir(id, 'ajuste', [v, nota].filter(Boolean).join('\n\n'));
}
async function decidir(id, decisao, comentario) {
  S.enviando = true; render();
  try {
    const r = await rpc('lida_portal_decidir', { p_token: S.token, p_ref: id, p_decisao: decisao, p_comentario: comentario || null });
    if (r && r.ok) { toast(decisao === 'aprovado' ? 'aprovado. a LIDA já fica sabendo' : 'pedido de ajuste enviado'); S.ajuste = null; S.ajTexto = ''; limparAudio(); S.enviando = false; S.folha = null; const sr = $('#sheet-root'); if (sr) sr.innerHTML = ''; await carregar(true); return; }
    if (r && r.erro === 'sessao') return sair(true);
    toast((r && r.erro) || 'não deu pra enviar');
  } catch (_) { toast('sem conexão agora. tenta de novo'); }
  S.enviando = false; render();
}

/* ---------- telas ---------- */
const vazio = t => `<div class="vazio"><img src="img/flor.png" alt="">${esc(t)}</div>`;
const chipAprov = p => p.aprovacao === 'pendente' ? `<span class="chip pendente">${p.etapa === 'roteiro' ? 'roteiro pra aprovar' : 'pra aprovar'}</span>` : p.aprovacao === 'aprovado' ? `<span class="chip aprovado">${p.etapa === 'roteiro' ? 'roteiro aprovado' : 'aprovado'}</span>` : p.aprovacao === 'ajuste' ? '<span class="chip ajuste">ajuste pedido</span>' : '';
const dataBox = s => { const d = parse(s); return `<div class="data"><b>${d.getDate()}</b><span>${MESES[d.getMonth()].slice(0, 3)}</span></div>`; };
const metaPost = p => [p.hora, p.canal, p.formato].filter(Boolean).map(esc).join(' · ');
const liPost = p => `<button class="li" data-act="post" data-id="${esc(p.id)}">${dataBox(p.data)}<div class="li-body"><span class="li-t">${esc(p.titulo || 'conteúdo')}</span><span class="meta">${metaPost(p)}</span><div class="chips">${chipAprov(p) || `<span class="chip">${esc(STATUS[p.status] || p.status || '')}</span>`}</div></div></button>`;

function viewInicio() {
  const ps = posts(); const pend = pendentes(); const t = hoje();
  const prox = ps.filter(p => p.data >= t).slice(0, 5);
  const grav = itens('gravacao').map(i => ({ ...i.dados, id: i.id })).sort((a, b) => String(a.prazo || a.data).localeCompare(String(b.prazo || b.data)));
  const fin = itens('financeiro').map(i => i.dados).filter(f => f.status !== 'pago');
  const aberto = fin.reduce((s, f) => s + (Number(f.valor) || 0), 0);
  const mes = t.slice(0, 7); const doMes = ps.filter(p => (p.data || '').startsWith(mes));
  return `<div class="page">
    <p class="bilhete">oi, que bom te ver por aqui</p>
    <h1 class="titulo">${esc(S.dados.cliente || '')}</h1>
    <p class="sub">tudo o que a LIDA está produzindo pra ti, num lugar só.</p>
    <section class="grid g4">
      <button class="tile ${pend.length ? 'alerta' : 'a'}" data-go="aprovar"><span class="l">pra aprovar</span><span class="n">${pend.length}</span><span class="f">${pend.length ? 'conteúdos esperando teu ok' : 'nada pendente agora'}</span><img class="deco" src="img/flor.png" alt=""></button>
      <button class="tile b" data-go="calendario"><span class="l">em ${MESES[new Date().getMonth()]}</span><span class="n">${doMes.length}</span><span class="f">conteúdos no calendário</span><img class="deco" src="img/flor.png" alt=""></button>
      <button class="tile c" data-go="gravacoes"><span class="l">pra gravar</span><span class="n">${grav.length}</span><span class="f">${grav.length ? `próximo prazo ${curto(grav[0].prazo || grav[0].data)}` : 'nenhuma gravação pendente'}</span><img class="deco" src="img/flor.png" alt=""></button>
      <button class="tile d" data-go="financeiro"><span class="l">em aberto</span><span class="n" style="font-size:24px">${brl(aberto)}</span><span class="f">${fin.length ? `${fin.length} ${fin.length === 1 ? 'cobrança' : 'cobranças'}` : 'tudo em dia'}</span><img class="deco" src="img/flor.png" alt=""></button>
    </section>
    ${pend.length ? `<section class="card" style="margin-top:14px"><div class="card-head"><h2>esperando aprovação</h2><button class="mais" data-go="aprovar">ver tudo</button></div><div class="list">${pend.slice(0, 3).map(liPost).join('')}</div></section>` : ''}
    <section class="card" style="margin-top:14px"><div class="card-head"><h2>próximos conteúdos</h2><button class="mais" data-go="calendario">calendário</button></div>
      ${prox.length ? `<div class="list">${prox.map(liPost).join('')}</div>` : vazio('o planejamento do próximo período aparece aqui assim que estiver pronto.')}
    </section>
    ${grav.length ? `<section class="card"><div class="card-head"><h2>pendências de gravação</h2><button class="mais" data-go="gravacoes">ver</button></div><div class="list">${grav.slice(0, 3).map(g => `<button class="li" data-act="grav" data-id="${esc(g.id)}">${dataBox(g.prazo || g.data)}<div class="li-body"><span class="li-t">${esc(g.titulo)}</span><span class="meta">gravar até ${esc(fmt(g.prazo || g.data))}</span></div></button>`).join('')}</div></section>` : ''}
    ${atualizado()}
  </div>`;
}
const atualizado = () => S.dados && S.dados.atualizado_em ? `<p class="rodape">atualizado pela LIDA em ${new Date(S.dados.atualizado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>` : '';

// baixar as imagens do card: no celular abre o menu de compartilhar (salvar nas fotos); no computador, baixa os arquivos
const PRONTAS = new Map();
const btBaixar = (id, q, n) => { const k = `${id}:${q}`, ok = PRONTAS.has(k); return `<button class="baixar ${ok ? 'pronto' : ''}" data-act="${ok ? 'salvar' : 'baixar'}" data-id="${esc(id)}" data-q="${q}">${IC.baixar}<span>${ok ? `salvar no celular` : n > 1 ? `baixar as ${n} imagens` : 'baixar imagem'}</span></button>`; };
const nomeArq = t => String(t || 'conteudo').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'conteudo';
const podeCompartilhar = fs => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: fs })); } catch (_) { return false; } };
async function prepararImagens(p, q) {
  const vis = (p.visuais || []).map((v, n) => ({ ...v, n })).filter(v => q === 'artes' ? v.arte : !v.arte);
  const base = nomeArq(p.titulo) + (q === 'refs' ? '-referencia' : '');
  return Promise.all(vis.map(async (v, k) => {
    const r = await fetch(`${SUPA_URL}/functions/v1/portal-midia?t=${encodeURIComponent(S.token || '')}&i=${encodeURIComponent(p.id)}&n=${v.n}`);
    if (!r.ok) throw new Error('midia ' + r.status);
    const b = await r.blob(); const tipo = b.type || 'image/jpeg'; const ext = (tipo.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    return new File([b], `${base}${vis.length > 1 ? `-${String(k + 1).padStart(2, '0')}` : ''}.${ext}`, { type: tipo });
  }));
}
function baixarArquivos(fs) {
  fs.forEach((f, k) => setTimeout(() => { const u = URL.createObjectURL(f); const el = document.createElement('a'); el.href = u; el.download = f.name; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }, k * 450));
}
async function salvarImagens(k, bt) {
  const fs = PRONTAS.get(k); if (!fs) return;
  if (podeCompartilhar(fs)) {
    try { await navigator.share({ files: fs }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  baixarArquivos(fs); toast(fs.length > 1 ? 'baixando as imagens…' : 'baixando a imagem…');
}

function cardPost(p, completo) {
  const longo = (t, k) => { if (!t) return ''; const aberto = S.abertos[`${p.id}:${k}`]; const grande = String(t).length > 300 || String(t).split('\n').length > 8; return `<div class="txt ${grande && !aberto ? 'curto' : ''}">${esc(t)}</div>${grande ? `<button class="ver-mais" data-act="abrir" data-k="${esc(p.id)}:${k}">${aberto ? 'mostrar menos' : 'ler tudo'}</button>` : ''}`; };
  const links = (p.links || []).map(safeUrl).filter(Boolean);
  const emAjuste = S.ajuste === p.id;
  const midia = i => `${SUPA_URL}/functions/v1/portal-midia?t=${encodeURIComponent(S.token || '')}&i=${encodeURIComponent(p.id)}&n=${i}`;
  const vis = (p.visuais || []).map((v, i) => ({ ...v, n: i }));
  const artes = vis.filter(v => v.arte), refsV = vis.filter(v => !v.arte);
  return `<article class="card post">
    <div class="post-top"><div class="chips">${chipAprov(p) || `<span class="chip">${esc(STATUS[p.status] || p.status || '')}</span>`}</div>
      <h3>${esc(p.titulo || 'conteúdo')}</h3>
      <span class="meta">${p.data ? esc(fmt(p.data)) : ''}${p.hora ? ` às ${esc(p.hora)}` : ''}${p.canal ? ` · ${esc(p.canal)}` : ''}${p.formato ? ` · ${esc(p.formato)}` : ''}</span></div>
    ${p.etapa === 'roteiro' && p.aprovacao === 'pendente' ? `<p class="aviso-etapa">esse é o roteiro. depois que tu aprovar, ele vira ${/reels|vídeo|video/i.test(p.formato || '') ? 'vídeo' : 'arte'}, e a versão final também passa por aqui antes de ir pro ar.</p>` : ''}
    ${artes.length ? `<div class="bloco"><div class="rot">a arte${artes.length > 1 ? ` · ${artes.length} imagens, arrasta pro lado` : ''}</div><div class="artes">${artes.map((v, k) => `<a href="${esc(midia(v.n))}" target="_blank" rel="noopener"><img src="${esc(midia(v.n))}" alt="arte ${k + 1} de ${artes.length}" loading="lazy">${artes.length > 1 ? `<span>${k + 1}/${artes.length}</span>` : ''}</a>`).join('')}</div>${btBaixar(p.id, 'artes', artes.length)}</div>` : ''}
    ${p.gancho ? `<div class="bloco"><div class="rot">gancho</div><div class="txt">${esc(p.gancho)}</div></div>` : ''}
    ${p.roteiro ? `<div class="bloco"><div class="rot">${p.formato === 'carrossel' ? 'texto dos slides' : 'roteiro'}</div>${longo(p.roteiro, 'r')}</div>` : ''}
    ${p.legenda ? `<div class="bloco"><div class="rot">legenda</div>${longo(p.legenda, 'l')}</div>` : ''}
    ${refsV.length || links.some(u => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u)) ? `<div class="bloco"><div class="rot">referência visual</div><div class="visuais">${refsV.map(v => { const src = midia(v.n); return `<a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="${esc(v.nota || 'referência visual')}" loading="lazy">${v.nota ? `<span>${esc(v.nota)}</span>` : ''}</a>`; }).join('')}${links.filter(u => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u)).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="referência visual" loading="lazy"></a>`).join('')}</div>${refsV.length ? btBaixar(p.id, 'refs', refsV.length) : ''}</div>` : ''}
    ${links.length ? `<div class="bloco links"><div class="rot">arquivos e referências</div>${links.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${IC.link} abrir ${links.length > 1 ? `arquivo ${i + 1}` : 'arquivo'}</a>`).join('')}</div>` : ''}
    ${completo && p.aprovacao ? `<div class="post-foot">${p.aprovacao === 'pendente'
      ? (emAjuste ? `<label class="rot" for="aj-${esc(p.id)}" style="display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:8px">o que precisa mudar?</label><textarea id="aj-${esc(p.id)}" placeholder="pode ser um detalhe de texto, de imagem, de tom…">${esc(S.ajTexto || '')}</textarea>${blocoAudio(p.id)}<div class="acoes"><button class="btn ghost" data-act="cancelar">voltar</button><button class="btn warn" data-act="enviar-ajuste" data-id="${esc(p.id)}" ${S.enviando || (S.grav && S.grav.gravando) ? 'disabled' : ''}>${S.enviando ? 'enviando…' : 'enviar'}</button></div>`
        : `<div class="acoes"><button class="btn warn" data-act="ajuste" data-id="${esc(p.id)}">pedir ajuste</button><button class="btn ok" data-act="aprovar" data-id="${esc(p.id)}" ${S.enviando ? 'disabled' : ''}>aprovar</button></div>`)
      : `<p class="decisao">${p.aprovacao === 'aprovado' ? 'aprovado' : 'ajuste pedido'}${p.decidido_em ? ` em ${new Date(p.decidido_em).toLocaleDateString('pt-BR')}` : ''}${p.comentario ? `: “${esc(p.comentario)}”` : ''}</p>`}</div>` : ''}
  </article>`;
}
function viewAprovar() {
  const pend = pendentes(); const feitos = posts().filter(p => p.aprovacao && p.aprovacao !== 'pendente').sort((a, b) => String(b.decidido_em || '').localeCompare(String(a.decidido_em || ''))).slice(0, 8);
  return `<div class="page">
    <h1 class="titulo">aprovação</h1>
    <p class="sub">${pend.length ? 'cada conteúdo só vai ao ar depois do teu ok.' : 'nenhum conteúdo esperando aprovação agora. quando tiver, a LIDA te avisa.'}</p>
    <div class="stack">${pend.map(p => cardPost(p, true)).join('')}</div>
    ${feitos.length ? `<section class="card" style="margin-top:22px"><div class="card-head"><h2>já respondidos</h2></div><div class="list">${feitos.map(liPost).join('')}</div></section>` : ''}
  </div>`;
}
function viewCalendario() {
  const ps = posts(); const grav = itens('gravacao').map(i => ({ ...i.dados, id: i.id }));
  const base = S.mes ? parse(S.mes + '-01') : new Date(); const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1); const start = new Date(y, m, 1 - first.getDay());
  const t = hoje(); const sel = S.dia;
  const porDia = {}; ps.forEach(p => { if (p.data) (porDia[p.data] = porDia[p.data] || []).push(p); });
  const gDia = {}; grav.forEach(g => { const d = g.prazo || g.data; if (d) (gDia[d] = gDia[d] || []).push(g); });
  let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = iso(d);
    const evs = (porDia[k] || []).map(p => `<button class="ev ${p.aprovacao === 'pendente' ? 'pendente' : p.status === 'publicado' ? 'publicado' : ''}" data-act="folha" data-id="${esc(p.id)}" title="${esc(p.titulo || 'conteúdo')}">${esc(p.titulo || 'conteúdo')}</button>`).join('') + (gDia[k] || []).map(g => `<button class="ev gravacao" data-act="grav" data-id="${esc(g.id)}" title="gravar: ${esc(g.titulo || '')}">gravar: ${esc(g.titulo || '')}</button>`).join('');
    cells += `<div class="dia ${d.getMonth() !== m ? 'fora' : ''} ${k === t ? 'hoje' : ''} ${k === sel ? 'sel' : ''}"><button class="dia-n" data-act="dia" data-d="${k}" aria-label="${d.getDate()} de ${MESES[d.getMonth()]}${porDia[k] ? `, ${porDia[k].length} conteúdo(s)` : ''}">${d.getDate()}</button><div class="evs">${evs}</div></div>`;
    if (i >= 34 && d.getMonth() !== m && new Date(start.getTime() + (i + 1) * 864e5).getDay() === 0) break;
  }
  const mesK = `${y}-${String(m + 1).padStart(2, '0')}`;
  const lista = sel ? (porDia[sel] || []) : ps.filter(p => (p.data || '').startsWith(mesK));
  const gl = sel ? (gDia[sel] || []) : [];
  return `<div class="page">
    <h1 class="titulo">calendário</h1><p class="sub">toca num conteúdo pra ver e aprovar. toca no número do dia pra ver só aquele dia.</p>
    <section class="card">
      <div class="cal-nav"><button class="icon-btn" data-act="mes" data-v="-1" aria-label="mês anterior">${IC.voltar}</button><h2>${MESES[m]} ${y}</h2><button class="icon-btn" data-act="mes" data-v="1" aria-label="próximo mês">${IC.seta}</button></div>
      <div class="cal">${cells}</div>
      <div class="legenda"><span><i style="background:var(--sky-d)"></i>programado</span><span><i style="background:var(--red)"></i>pra aprovar</span><span><i style="background:var(--ok)"></i>publicado</span><span><i style="background:var(--sun)"></i>prazo de gravação</span></div>
    </section>
    <section class="card"><div class="card-head"><h2>${sel ? esc(fmt(sel)) : `tudo de ${MESES[m]}`}</h2>${sel ? '<button class="mais" data-act="dia" data-d="">ver o mês</button>' : ''}</div>
      ${lista.length || gl.length ? `<div class="list">${lista.map(liPost).join('')}${gl.map(g => `<button class="li" data-act="grav" data-id="${esc(g.id)}">${dataBox(g.prazo || g.data)}<div class="li-body"><span class="li-t">gravar: ${esc(g.titulo)}</span><span class="meta">prazo pra enviar o vídeo</span></div></button>`).join('')}</div>` : vazio('nada programado aqui.')}
    </section>
  </div>`;
}
function viewFinanceiro() {
  const fs = itens('financeiro').map(i => ({ ...i.dados, id: i.id })).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const t = hoje();
  const aberto = fs.filter(f => f.status !== 'pago'); const pago = fs.filter(f => f.status === 'pago');
  const soma = l => l.reduce((s, f) => s + (Number(f.valor) || 0), 0);
  const c = um('contrato');
  const st = f => f.status === 'pago' ? '<span class="chip pago">pago</span>' : f.data && f.data < t ? '<span class="chip atrasado">vencido</span>' : '<span class="chip aberto">em aberto</span>';
  return `<div class="page">
    <h1 class="titulo">financeiro</h1><p class="sub">cobranças e pagamentos do nosso contrato.</p>
    <section class="grid g2">
      <div class="tile b" style="cursor:default"><span class="l">em aberto</span><span class="n" style="font-size:28px">${brl(soma(aberto))}</span><span class="f">${aberto.length} ${aberto.length === 1 ? 'cobrança' : 'cobranças'}</span></div>
      <div class="tile a" style="cursor:default"><span class="l">já pago</span><span class="n" style="font-size:28px">${brl(soma(pago))}</span><span class="f">${pago.length} ${pago.length === 1 ? 'pagamento' : 'pagamentos'}</span></div>
    </section>
    ${c && (c.valor || c.pagamento) ? `<section class="card" style="margin-top:14px"><div class="card-head"><h2>como funciona</h2></div><dl class="ficha">${c.valor ? `<div><dt>valor</dt><dd>${esc(c.valor)}</dd></div>` : ''}${c.pagamento ? `<div><dt>pagamento</dt><dd>${esc(c.pagamento)}</dd></div>` : ''}</dl></section>` : ''}
    <section class="card" style="margin-top:14px"><div class="card-head"><h2>lançamentos</h2></div>
      ${fs.length ? fs.map(f => `<div class="linha"><div class="li-body"><span class="li-t">${esc(f.descricao || 'cobrança')}</span><span class="meta">${f.data ? `vencimento ${esc(curto(f.data))}` : ''}${f.nf ? ` · nota ${esc(f.nf)}` : ''}</span></div><div style="text-align:right"><div class="valor">${brl(f.valor)}</div>${st(f)}</div></div>`).join('') : vazio('nenhuma cobrança lançada ainda.')}
    </section>
  </div>`;
}
function viewMais() {
  const it = (go, t, s) => `<button class="li" data-go="${go}"><div class="li-body"><span class="li-t">${t}</span><span class="meta">${s}</span></div>${IC.seta}</button>`;
  const grav = itens('gravacao').length; const reps = itens('report').length;
  return `<div class="page"><h1 class="titulo">mais</h1><p class="sub">o resto do nosso trabalho junto.</p>
    <section class="card"><div class="list">
      ${it('gravacoes', 'pendências de gravação', grav ? `${grav} pra gravar` : 'nada pendente')}
      ${it('estrategia', 'estratégia', 'pilares e direção do conteúdo')}
      ${it('contrato', 'contrato e entregáveis', 'o que está combinado')}
      ${it('relatorios', 'relatórios', reps ? `${reps} ${reps === 1 ? 'relatório' : 'relatórios'}` : 'ainda nenhum')}
    </div></section>
    <section class="card"><div class="list">
      ${standalone() ? '' : `<button class="li" data-act="instalar"><div class="li-body"><span class="li-t">colocar na tela inicial</span><span class="meta">pra abrir como um aplicativo</span></div>${IC.app}</button>`}
      <button class="li" data-act="sair"><div class="li-body"><span class="li-t">sair</span><span class="meta">pra entrar de novo, usa o código da LIDA</span></div>${IC.sair}</button>
    </div></section>
    <p class="rodape">LIDA estúdio digital · @seguenalida</p>
  </div>`;
}
const voltar = () => `<button class="icon-btn" data-go="mais" aria-label="voltar" style="margin-bottom:14px">${IC.voltar}</button>`;
function viewGravacoes() {
  const gs = itens('gravacao').map(i => ({ ...i.dados, id: i.id })).sort((a, b) => String(a.prazo || a.data).localeCompare(String(b.prazo || b.data)));
  return `<div class="page">${voltar()}<h1 class="titulo">pra gravar</h1><p class="sub">roteiros prontos esperando vídeo. o prazo já conta o tempo de edição.</p>
    ${gs.length ? `<div class="stack">${gs.map(g => `<article class="card post"><div class="post-top"><div class="chips"><span class="chip pendente">gravar até ${esc(curto(g.prazo || g.data))}</span></div><h3>${esc(g.titulo)}</h3><span class="meta">${g.data ? `vai ao ar em ${esc(fmt(g.data))}` : ''}${g.formato ? ` · ${esc(g.formato)}` : ''}</span></div>
      ${g.gancho ? `<div class="bloco"><div class="rot">gancho</div><div class="txt">${esc(g.gancho)}</div></div>` : ''}
      ${g.roteiro ? `<div class="bloco"><div class="rot">roteiro</div><div class="txt">${esc(g.roteiro)}</div></div>` : ''}</article>`).join('')}</div>` : `<section class="card">${vazio('nenhuma gravação pendente agora.')}</section>`}
  </div>`;
}
function viewEstrategia() {
  const e = um('estrategia') || {};
  const lista = (t, arr) => (arr || []).length ? `<section class="card"><div class="card-head"><h2>${t}</h2></div><div class="pilares">${arr.map(x => `<span>${esc(x)}</span>`).join('')}</div></section>` : '';
  return `<div class="page">${voltar()}<h1 class="titulo">estratégia</h1><p class="sub">a direção que guia cada conteúdo.</p>
    ${e.resumo ? `<section class="card"><div class="card-head"><h2>onde a gente quer chegar</h2></div><div class="txt" style="white-space:pre-wrap">${esc(e.resumo)}</div></section>` : ''}
    ${lista('pilares de conteúdo', e.pilares)}
    ${(e.canais || []).length ? `<section class="card"><div class="card-head"><h2>canais</h2></div>${e.canais.map(c => `<div class="linha"><div class="li-body"><span class="li-t">${esc(c.nome)}</span><span class="meta">${esc([c.cadencia, c.objetivo].filter(Boolean).join(' · '))}</span></div></div>`).join('')}</section>` : ''}
    ${!e.resumo && !(e.pilares || []).length ? `<section class="card">${vazio('a estratégia aparece aqui assim que a LIDA publicar.')}</section>` : ''}
  </div>`;
}
function viewContrato() {
  const c = um('contrato');
  if (!c) return `<div class="page">${voltar()}<h1 class="titulo">contrato</h1><section class="card">${vazio('o resumo do contrato aparece aqui assim que a LIDA publicar.')}</section></div>`;
  const link = safeUrl(c.link);
  return `<div class="page">${voltar()}<h1 class="titulo">contrato</h1><p class="sub">o que está combinado entre a gente.</p>
    ${(c.entregaveis || []).length ? `<section class="card"><div class="card-head"><h2>entregáveis por mês</h2></div><div class="grid g2">${c.entregaveis.map((x, i) => `<div class="tile ${['a', 'b', 'c', 'd'][i % 4]}" style="cursor:default;min-height:90px"><span class="n">${esc(x.qtd)}</span><span class="l">${esc(x.formato)}</span></div>`).join('')}</div></section>` : ''}
    <section class="card"><dl class="ficha">
      ${c.inicio ? `<div><dt>início</dt><dd>${esc(fmt(c.inicio))}</dd></div>` : ''}${c.fim ? `<div><dt>vigência até</dt><dd>${esc(fmt(c.fim))}</dd></div>` : ''}
      ${c.valor ? `<div><dt>valor</dt><dd>${esc(c.valor)}</dd></div>` : ''}${c.pagamento ? `<div><dt>pagamento</dt><dd>${esc(c.pagamento)}</dd></div>` : ''}
    </dl></section>
    ${c.combinados ? `<section class="card"><div class="card-head"><h2>combinados</h2></div><div class="txt" style="white-space:pre-wrap">${esc(c.combinados)}</div></section>` : ''}
    ${link ? `<section class="card"><a class="btn ghost" style="width:100%" href="${esc(link)}" target="_blank" rel="noopener">${IC.link} abrir o contrato completo</a></section>` : ''}
  </div>`;
}
function viewRelatorios() {
  const rs = itens('report').map(i => ({ ...i.dados, id: i.id })).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
  return `<div class="page">${voltar()}<h1 class="titulo">relatórios</h1><p class="sub">como o conteúdo está indo.</p>
    ${rs.length ? `<div class="stack">${rs.map(r => { const l = safeUrl(r.link); return `<article class="card post"><div class="post-top">${r.periodo ? `<div class="chips"><span class="chip">${esc(r.periodo)}</span></div>` : ''}<h3>${esc(r.titulo || 'relatório')}</h3></div>
      ${r.resumo ? `<div class="bloco"><div class="rot">resumo</div><div class="txt">${esc(r.resumo)}</div></div>` : ''}
      ${r.destaques ? `<div class="bloco"><div class="rot">destaques</div><div class="txt">${esc(r.destaques)}</div></div>` : ''}
      ${l ? `<div class="bloco links"><a href="${esc(l)}" target="_blank" rel="noopener">${IC.link} abrir relatório completo</a></div>` : ''}</article>`; }).join('')}</div>` : `<section class="card">${vazio('o primeiro relatório aparece aqui no fim do primeiro mês.')}</section>`}
  </div>`;
}
function viewLogin() {
  return `<main class="login"><div class="login-box page">
    <img class="logo" src="img/logo.png" alt="LIDA estúdio digital">
    <h1>área do cliente</h1>
    <p>digita o código de acesso que a LIDA te mandou.</p>
    <form id="f-login" autocomplete="off">
      <label for="codigo" class="mini" style="display:block;margin-bottom:8px">código de acesso</label>
      <input id="codigo" class="code-input" name="codigo" inputmode="text" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX" maxlength="16" value="${esc(S.prefill || '')}" required>
      <button class="btn" ${S.enviando ? 'disabled' : ''}>${S.enviando ? 'entrando…' : 'entrar'}</button>
      <div class="erro" role="alert">${esc(S.erro)}</div>
    </form>
    <p class="mini" style="margin-top:22px">não tem o código? fala com a LIDA pelo whatsapp.</p>
  </div></main>`;
}

const TABS = [['inicio', 'início'], ['aprovar', 'aprovar'], ['calendario', 'calendário'], ['financeiro', 'financeiro'], ['mais', 'mais']];
const VIEWS = { inicio: viewInicio, aprovar: viewAprovar, calendario: viewCalendario, financeiro: viewFinanceiro, mais: viewMais, gravacoes: viewGravacoes, estrategia: viewEstrategia, contrato: viewContrato, relatorios: viewRelatorios };
const ABA = { gravacoes: 'mais', estrategia: 'mais', contrato: 'mais', relatorios: 'mais' };

function render() {
  const app = $('#app');
  if (!S.token) { app.innerHTML = viewLogin(); const i = $('#codigo'); if (i && !S.enviando) i.focus({ preventScroll: true }); return; }
  if (!S.dados) { app.innerHTML = S.erro ? `<main class="login"><div class="login-box"><img class="logo" src="img/logo.png" alt="LIDA"><p>${esc(S.erro)}</p><button class="btn" data-act="recarregar">tentar de novo</button></div></main>` : '<div class="splash"><img src="img/flor.png" alt="" class="splash-flor"></div>'; return; }
  const rota = VIEWS[S.rota] ? S.rota : 'inicio'; const aba = ABA[rota] || rota; const n = pendentes().length;
  const y = window.scrollY;
  app.innerHTML = `<div class="shell">
    <header class="top"><img class="logo" src="img/logo.png" alt="LIDA estúdio digital"><div class="quem"><b>${esc(S.dados.cliente || '')}</b>área do cliente</div></header>
    <nav class="tabs" aria-label="seções">${TABS.map(([k, l]) => `<button data-go="${k}" ${aba === k ? 'aria-current="page"' : ''}>${IC[k]}<span>${l}</span>${k === 'aprovar' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}</nav>
    ${S.erro ? `<p class="erro" style="text-align:center">${esc(S.erro)}</p>` : ''}
    ${VIEWS[rota]()}
  </div>`;
  if (render.last === rota) window.scrollTo(0, y); else window.scrollTo(0, 0);
  render.last = rota;
  if (S.folha) pintaFolha();
}
function pintaFolha() {
  const root = $('#sheet-root'); if (!root) return;
  const p = S.folha && posts().find(x => x.id === S.folha);
  if (!p) { root.innerHTML = ''; S.folha = null; return; }
  root.innerHTML = `<div class="scrim" data-act="fechar"><div class="folha" role="dialog" aria-modal="true">${cardPost(p, true)}<div class="acoes"><button class="btn" data-act="fechar-btn" style="grid-column:1/-1">fechar</button></div></div></div>`;
}
function ir(rota) { S.rota = rota; S.dia = null; S.ajuste = null; if (location.hash.slice(1) !== rota) history.replaceState(null, '', '#' + rota); render(); }

/* ---------- instalar na tela inicial ---------- */
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const sistema = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'outro';
function abrirInstalar(auto) {
  if (auto && lsGet('lida-tutorial-visto')) return;
  lsSet('lida-tutorial-visto', '1');
  S.so = S.so || sistema();
  folha();
}
function folha() {
  const so = S.so === 'outro' ? 'android' : S.so;
  const ios = `<ol class="passos">
      <li><span>abre este link no <b>Safari</b> (no iPhone, só o Safari instala).</span></li>
      <li><span>toca no botão de compartilhar ${IC.share} na barra do Safari. se não aparecer, toca nos três pontinhos ••• e depois em compartilhar.</span></li>
      <li><span>rola as opções e toca em <b>adicionar à tela de início</b> ${IC.plusq}.</span></li>
      <li><span>toca em <b>adicionar</b>. a florzinha da LIDA aparece entre os teus apps.</span></li>
      <li><span>abre pelo ícone e entra com o código mais uma vez (o app guarda o acesso separado do Safari).</span></li></ol>`;
  const and = `<ol class="passos">
      ${S.instalar ? '<li><span>toca no botão <b>instalar</b> aqui embaixo e confirma.</span></li>' : `<li><span>abre este link no <b>Chrome</b>.</span></li>
      <li><span>toca nos três pontinhos ${IC.dots} no canto de cima.</span></li>
      <li><span>toca em <b>instalar app</b> ou <b>adicionar à tela inicial</b>.</span></li>
      <li><span>confirma em <b>instalar</b>. a florzinha da LIDA aparece entre os teus apps.</span></li>`}</ol>`;
  $('#sheet-root').innerHTML = `<div class="scrim" data-act="fechar"><div class="folha" role="dialog" aria-modal="true" aria-labelledby="tt-inst">
    <img src="img/flor.png" alt="" style="width:54px;margin-bottom:10px">
    <h2 id="tt-inst">deixa a LIDA na tua tela inicial</h2>
    <p class="mini">assim a área do cliente abre como um aplicativo, sem precisar procurar o link.</p>
    <div class="so" role="group" aria-label="sistema do celular"><button data-act="so" data-v="ios" aria-pressed="${so === 'ios'}">iPhone</button><button data-act="so" data-v="android" aria-pressed="${so === 'android'}">Android</button></div>
    ${so === 'ios' ? ios : and}
    <div class="acoes">${so === 'android' && S.instalar ? '<button class="btn ghost" data-act="fechar-btn">agora não</button><button class="btn" data-act="instalar-agora">instalar</button>' : '<button class="btn" data-act="fechar-btn" style="grid-column:1/-1">entendi</button>'}</div>
  </div></div>`;
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.instalar = e; });

/* ---------- eventos ---------- */
document.addEventListener('submit', e => {
  if (e.target.id !== 'f-login') return; e.preventDefault();
  const v = (new FormData(e.target).get('codigo') || '').toString().trim(); if (v) entrar(v);
});
document.addEventListener('click', async e => {
  const go = e.target.closest('[data-go]'); if (go) { ir(go.dataset.go); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act, id = a.dataset.id;
  if (act === 'fechar' && e.target !== a) return;
  switch (act) {
    case 'post': { const p = posts().find(x => x.id === id); if (!p) return; if (p.aprovacao === 'pendente') { ir('aprovar'); setTimeout(() => { const el = document.querySelector(`[data-id="${CSS.escape(id)}"][data-act="aprovar"]`); if (el) el.closest('.post').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); return; }
      $('#sheet-root').innerHTML = `<div class="scrim" data-act="fechar"><div class="folha" role="dialog" aria-modal="true">${cardPost(p, true)}<div class="acoes"><button class="btn" data-act="fechar-btn" style="grid-column:1/-1">fechar</button></div></div></div>`; return; }
    case 'folha': S.folha = id; S.ajuste = null; pintaFolha(); return;
    case 'grav': ir('gravacoes'); return;
    case 'abrir': S.abertos[a.dataset.k] = !S.abertos[a.dataset.k]; render(); if ($('#sheet-root').innerHTML) { const p = posts().find(x => a.dataset.k.startsWith(x.id + ':')); if (p) $('#sheet-root .folha').innerHTML = cardPost(p, true) + '<div class="acoes"><button class="btn" data-act="fechar-btn" style="grid-column:1/-1">fechar</button></div>'; } return;
    case 'baixar': {
      const p = posts().find(x => x.id === id); if (!p || a.disabled) return; const k = `${id}:${a.dataset.q}`;
      a.disabled = true; a.querySelector('span').textContent = 'preparando…';
      try {
        const fs = await prepararImagens(p, a.dataset.q); if (!fs.length) throw new Error('vazio');
        PRONTAS.set(k, fs);
        if (podeCompartilhar(fs)) { a.disabled = false; a.dataset.act = 'salvar'; a.classList.add('pronto'); a.querySelector('span').textContent = 'salvar no celular'; toast('pronto! toca de novo pra salvar nas fotos'); }
        else { baixarArquivos(fs); a.disabled = false; a.querySelector('span').textContent = fs.length > 1 ? `baixar as ${fs.length} imagens` : 'baixar imagem'; toast(fs.length > 1 ? 'baixando as imagens…' : 'baixando a imagem…'); }
      } catch (_) { a.disabled = false; a.querySelector('span').textContent = 'tentar de novo'; toast('não consegui baixar agora. confere a internet e tenta de novo.', 3600); }
      return; }
    case 'salvar': salvarImagens(`${id}:${a.dataset.q}`, a); return;
    case 'aprovar': decidir(id, 'aprovado'); return;
    case 'ajuste': S.ajuste = id; S.ajTexto = ''; limparAudio(); render(); setTimeout(() => { const t = document.getElementById('aj-' + id); if (t) t.focus(); }, 30); return;
    case 'cancelar': S.ajuste = null; S.ajTexto = ''; limparAudio(); render(); return;
    case 'enviar-ajuste': enviarAjuste(id); return;
    case 'grav-ini': gravarAudio(id); return;
    case 'grav-fim': if (S.grav && S.grav.rec && S.grav.rec.state !== 'inactive') S.grav.rec.stop(); return;
    case 'grav-del': limparAudio(); render(); return;
    case 'mes': { const b = S.mes ? parse(S.mes + '-01') : new Date(); b.setDate(1); b.setMonth(b.getMonth() + Number(a.dataset.v)); S.mes = iso(b).slice(0, 7); S.dia = null; render(); return; }
    case 'dia': S.dia = a.dataset.d || null; render(); return;
    case 'sair': sair(false); return;
    case 'recarregar': carregar(); return;
    case 'instalar': abrirInstalar(false); return;
    case 'so': S.so = a.dataset.v; folha(); return;
    case 'instalar-agora': if (S.instalar) { S.instalar.prompt(); try { await S.instalar.userChoice; } catch (_) { } S.instalar = null; } $('#sheet-root').innerHTML = ''; return;
    case 'fechar': case 'fechar-btn': S.folha = null; S.ajuste = null; $('#sheet-root').innerHTML = ''; return;
  }
});
document.addEventListener('input', e => { if (e.target && e.target.id && e.target.id.startsWith('aj-')) S.ajTexto = e.target.value; });
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.audArq) audioArquivo(el.dataset.audArq, el.files && el.files[0]); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet-root').innerHTML) { S.folha = null; S.ajuste = null; $('#sheet-root').innerHTML = ''; } });
window.addEventListener('hashchange', () => { const r = location.hash.slice(1); if (VIEWS[r] && r !== S.rota) ir(r); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.token) carregar(true); });

/* ---------- início ---------- */
(function inicio() {
  const h = location.hash.slice(1); const q = new URLSearchParams(location.search);
  const cod = (h.startsWith('c=') ? decodeURIComponent(h.slice(2)) : '') || q.get('c') || '';
  if (cod || q.has('c')) history.replaceState(null, '', location.pathname);
  if (cod) { S.prefill = cod; render(); entrar(cod); }
  else { if (VIEWS[h]) S.rota = h; carregar(); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
}
