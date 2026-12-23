import { esc, brl, so, ehCNPJ, semAcento, num, fmtNum, isoLocal, dataBR as dataBRiso, somaDias, MASK, docValido, totais as calcTotais, STATUS, recebido, saldo, situacao, resumo, extenso, chavePix as normalizaChave, pixPayload as montaPix } from './util.js';

const $ = id => document.getElementById(id);
const hojeISO = () => isoLocal(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const CORES = ['#1f6feb', '#0e9f6e', '#7c3aed', '#dc2626', '#ea580c', '#0f172a'];

// ---------- Estado ----------
const padraoCfg = () => ({ tema: 'auto', cor: CORES[0], logo: '', campos: { pTipo: 'doc' }, obsPadrao: 'Pagamento: 50% na aprovação e 50% na entrega.', validade: 15, prox: 1, extenso: true, selo: true, assin: true, secoes: {} });
const novoOrc = () => ({ id: uid(), num: String(cfg.prox).padStart(3, '0'), data: hojeISO(), validade: cfg.validade, status: 'Rascunho',
  cNome: '', cDoc: '', cTel: '', cEnd: '', itens: [{ d: '', u: 'un', q: 1, v: 0 }], desc: 0, descTipo: 'R$', extra: 0, obs: cfg.obsPadrao, alterado: Date.now() });

let reciboAberto = null; // recibo mostrado no lugar do orçamento
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } }; // o navegador pode bloquear o armazenamento
const jaUsava = ['orc.cfg', 'orc.hist', 'orcamento'].some(ler); // antes de o app gravar qualquer coisa
let cfg = Object.assign(padraoCfg(), JSON.parse(ler('orc.cfg') || '{}'));
let hist = JSON.parse(ler('orc.hist') || '[]');
let atual;

// migra a versão anterior (chave única "orcamento")
(function migra() {
  const velho = JSON.parse(ler('orcamento') || 'null');
  if (!velho || hist.length) return;
  const c = velho.campos || {};
  ['eNome','eDoc','eTel','eEnd','pChave','pNome','pCid'].forEach(k => { if (c[k]) cfg.campos[k] = c[k]; });
  cfg.logo = velho.logo || '';
  const o = novoOrc(); Object.assign(o, { num: c.oNum || o.num, cNome: c.cNome || '', cEnd: c.cEnd || '', obs: c.oObs || o.obs,
    validade: +c.oVal || o.validade, desc: num(c.oDesc), extra: num(c.oExtra), itens: (velho.itens || []).map(i => ({ d: i.d, u: 'un', q: +i.q || 0, v: num(i.v) })) });
  hist.push(o); localStorage.removeItem('orcamento');
})();

atual = hist.find(o => o.id === ler('orc.atual')) || hist[0];
if (!atual) { atual = novoOrc(); hist.unshift(atual); cfg.prox++; }

let timer;
function salvar() {
  atual.alterado = Date.now();
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem('orc.cfg', JSON.stringify(cfg));
      localStorage.setItem('orc.hist', JSON.stringify(hist));
      localStorage.setItem('orc.atual', atual.id);
      const sv = $('salvo'); sv.classList.add('on'); clearTimeout(sv._t); sv._t = setTimeout(() => sv.classList.remove('on'), 1500);
    } catch (e) { toast(e.name === 'SecurityError' ? 'Este navegador não deixa salvar. Baixe o PDF antes de fechar.' : 'Sem espaço para salvar. Use um logo menor ou exporte e apague orçamentos antigos.'); }
  }, 250);
}

function toast(msg, acao, fn) {
  const t = $('toast'), b = $('toastAcao');
  $('toastTxt').textContent = msg; b.hidden = !acao; b.textContent = acao || '';
  b.onclick = () => { t.classList.remove('on'); fn && fn(); };
  t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), acao ? 6000 : 2400);
}

// ---------- Modais ----------
function modal({ titulo, texto = '', copiar = '', sim = 'OK', nao = 'Cancelar', perigo = false }) {
  return new Promise(res => {
    const d = $('dlgMsg'), campo = $('msgCampo');
    $('tMsg').textContent = titulo; $('msgTxt').textContent = texto;
    campo.hidden = !copiar; campo.value = copiar;
    $('msgSim').textContent = sim; $('msgSim').className = perigo ? 'perigo' : 'pri';
    $('msgNao').hidden = !nao; $('msgNao').textContent = nao || '';
    const fim = v => { d.close(); res(v); };
    $('msgSim').onclick = () => fim(true); $('msgNao').onclick = () => fim(false);
    d.oncancel = e => { e.preventDefault(); fim(false); };
    d.showModal();
    if (copiar) { campo.focus(); campo.select(); } else $(perigo ? 'msgNao' : 'msgSim').focus();
  });
}
// clique fora do conteúdo fecha qualquer modal
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => {
  if (e.target !== d) return; const r = d.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.id === 'dlgMsg' ? $('msgNao').click() : d.close();
}));

// ---------- Cálculos e Pix ----------
const totais = (o = atual) => calcTotais(o);
const pixPayload = valor => montaPix({
  chave: normalizaChave(cfg.campos.pChave, cfg.campos.pTipo),
  nome: cfg.campos.pNome || cfg.campos.eNome || '', cidade: cfg.campos.pCid || '',
  valor, txid: 'ORC' + so(atual.num)
});

// ---------- Documento ----------
const dataBR = iso => dataBRiso(iso || hojeISO());
const validadeISO = () => somaDias(atual.data || hojeISO(), atual.validade);

const empresaHtml = e => `<div class="emp">
        ${cfg.logo ? `<img src="${cfg.logo}" alt="">` : ''}
        <h3>${esc(e.eNome || 'Sua empresa')}</h3>
        <div class="muted">${esc([e.eDoc && (ehCNPJ(e.eDoc) ? 'CNPJ ' : 'CPF ') + e.eDoc, e.eTel, e.eEnd].filter(Boolean).join('\n'))}</div>
      </div>`;
const COR_SELO = { Aprovado: '#0e9f6e', Pago: '#0e9f6e', Recusado: '#dc2626' };
// Gerar o QR é a parte mais pesada do desenho: só refaz quando o código Pix muda.
let qrFeito = { payload: '', img: '' };
function imagemQR(payload) {
  if (qrFeito.payload !== payload) { const q = qrcode(0, 'M'); q.addData(payload); q.make(); qrFeito = { payload, img: q.createImgTag(4, 0) }; }
  return qrFeito.img;
}
const reciboAtual = () => (atual.recibos || []).find(r => r.id === reciboAberto);

function render() {
  desenhaSituacao();
  const rec = reciboAtual();
  if (rec) return renderRecibo(rec);
  const e = cfg.campos, o = atual, t = totais(), pago = recebido(o), falta = saldo(o);
  const payload = pixPayload(falta);
  let pix = '';
  if (payload && falta > 0 && o.status !== 'Recusado') {
    let img = '';
    if (window.qrcode) img = imagemQR(payload); else img = '<div style="width:150px;height:150px;display:grid;place-items:center;border:1px dashed #ccc">QR indisponível sem internet</div>';
    pix = `<div class="pix">${img}<div><b>Pague com Pix</b><br>${brl(falta)}</div></div>`;
  }
  const selo = cfg.selo && COR_SELO[o.status]
    ? `<div class="selo" style="color:${COR_SELO[o.status]}">${o.status.toUpperCase()}</div>` : '';
  $('doc').innerHTML = `${selo}
    <div class="cab">
      ${empresaHtml(e)}
      <div class="num">
        <div class="rot">Orçamento</div>
        <div class="t">Nº ${esc(o.num)}</div>
        <div class="muted">Emitido em ${dataBR(o.data)}${+o.validade ? '\nVálido até ' + dataBR(validadeISO()) : ''}</div>
      </div>
    </div>
    <div class="cli"><div><div class="rot">Cliente</div><b>${esc(o.cNome || '—')}</b>
      <div class="muted">${esc([o.cDoc, o.cTel, o.cEnd].filter(Boolean).join('\n'))}</div></div></div>
    <table>
      <thead><tr><th style="width:40px">#</th><th>Descrição</th><th class="r">Qtd</th><th class="r">Unitário</th><th class="r">Total</th></tr></thead>
      <tbody>${o.itens.filter(it => it.d || +it.v).map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.d)}${it.o ? `<div class="det-doc">${esc(it.o)}</div>` : ''}</td>
        <td class="r">${(+it.q || 0).toLocaleString('pt-BR')} ${esc(it.u || '')}</td><td class="r">${brl(+it.v || 0)}</td>
        <td class="r">${brl((+it.q || 0) * (+it.v || 0))}</td></tr>`).join('') || '<tr class="noprint"><td colspan="5" class="muted">Adicione itens no formulário.</td></tr>'}</tbody>
    </table>
    <div class="tot">
      <div><span>Subtotal</span><span>${brl(t.sub)}</span></div>
      ${t.desc ? `<div><span>Desconto${o.descTipo === '%' ? ` (${(+o.desc).toLocaleString('pt-BR')}%)` : ''}</span><span>− ${brl(t.desc)}</span></div>` : ''}
      ${+o.extra ? `<div><span>Frete / outros</span><span>${brl(+o.extra)}</span></div>` : ''}
      <div class="g"><span>Total</span><span>${brl(t.total)}</span></div>
      ${pago > 0 && falta > 0 ? `<div><span>Já recebido</span><span>− ${brl(pago)}</span></div><div><b>Saldo a pagar</b><b>${brl(falta)}</b></div>` : ''}
    </div>
    ${cfg.extenso && t.total ? `<div class="extenso">(${extenso(t.total)})</div>` : ''}
    <div class="rod">
      <div style="flex:1">${o.obs ? `<div class="rot">Condições</div><div style="white-space:pre-line">${esc(o.obs)}</div>` : ''}</div>
      ${pix}
    </div>
    ${cfg.assin ? `<div class="assin"><div>${esc(e.eNome || 'Empresa')}</div><div>De acordo: ${esc(o.cNome || 'Cliente')}</div></div>` : ''}`;
}

// ---------- Recibos ----------
const FORMAS = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Transferência', 'Boleto', 'Cheque'];
const numRecibo = r => `${atual.num}/${r.n}`;
const dataExtenso = iso => new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

function renderRecibo(r) {
  const e = cfg.campos, o = atual, total = totais().total, itens = o.itens.filter(it => it.d);
  const soma = (o.recibos || []).filter(x => x.n <= r.n).reduce((s, x) => s + x.valor, 0);
  const resta = Math.max(0, Math.round((total - soma) * 100) / 100);
  const docCli = o.cDoc ? `, ${ehCNPJ(o.cDoc) ? 'CNPJ' : 'CPF'} ${esc(o.cDoc)},` : '';
  $('doc').innerHTML = `
    <div class="cab">
      ${empresaHtml(e)}
      <div class="num">
        <div class="rot">Recibo</div>
        <div class="t">Nº ${esc(numRecibo(r))}</div>
        <div class="muted">${dataBR(r.data)}
Pagamento: ${esc(r.forma)}</div>
      </div>
    </div>
    <div class="rec-valor"><span class="rot">Valor recebido</span><b>${brl(r.valor)}</b></div>
    <p class="rec-txt">Recebemos de <b>${esc(o.cNome || 'Cliente')}</b>${docCli} a quantia de <b>${brl(r.valor)}</b> (${extenso(r.valor).toLowerCase()}), referente ${resta > 0 || r.valor < total ? 'a parte do' : 'ao'} orçamento Nº ${esc(o.num)}${itens.length ? ', que inclui:' : '.'}</p>
    ${itens.length ? `<ul class="rec-itens">${itens.map(it => `<li>${esc(it.d)}${it.o ? ` <span class="muted">(${esc(it.o)})</span>` : ''} — ${(+it.q || 0).toLocaleString('pt-BR')} ${esc(it.u || '')}</li>`).join('')}</ul>` : ''}
    <div class="tot">
      <div><span>Total do orçamento</span><span>${brl(total)}</span></div>
      <div class="g"><span>Este recibo</span><span>${brl(r.valor)}</span></div>
      <div><span>Saldo a pagar</span><span>${resta > 0 ? brl(resta) : 'Quitado'}</span></div>
    </div>
    <p class="rec-data">${cfg.campos.pCid ? esc(cfg.campos.pCid) + ', ' : ''}${dataExtenso(r.data)}</p>
    <div class="assin assin-1"><div>${esc(e.eNome || 'Empresa')}</div></div>`;
}

const pilula = s => `<span class="pil" data-s="${esc(s)}">${esc(s)}</span>`;
function desenhaSituacao() {
  const o = atual, recs = o.recibos || [], s = situacao(o, hojeISO());
  $('pilStatus').innerHTML = pilula(s);
  if ($('oStatus').value !== o.status) $('oStatus').value = o.status;
  desenhaChips('chStatus');
  $('vencAviso').textContent = s === 'Vencido' ? `A validade terminou em ${dataBR(validadeISO())}. Aumente os dias de validade ou fale com o cliente.` : '';
  $('listaRecibos').innerHTML = recs.map(r => `<div class="rec ${r.id === reciboAberto ? 'on' : ''}" data-rec="${r.id}">
      <button data-ver><b>${brl(r.valor)}</b><small>Nº ${esc(numRecibo(r))} · ${dataBR(r.data)} · ${esc(r.forma)}</small></button>
      <button data-recdel class="ico" aria-label="Excluir recibo ${esc(numRecibo(r))}" title="Excluir">✕</button></div>`).join('')
    + (recs.length && saldo(o) > 0 ? `<div class="dica">Falta receber ${brl(saldo(o))}.</div>` : '');
  const temValor = totais(o).total > 0, falta = totais(o).total - recs.reduce((t, r) => t + r.valor, 0) >= 0.005;
  $('docAbas').hidden = !temValor && !recs.length;
  $('docAbas').innerHTML = [['', 'Orçamento'], ...recs.map(r => [r.id, 'Recibo ' + numRecibo(r)])]
    .map(([id, nome]) => `<button data-doc="${id}" aria-pressed="${id === (reciboAberto || '')}">${esc(nome)}</button>`).join('')
    + (temValor && falta ? '<button data-novorec>+ Gerar recibo</button>' : '');
  $('txtPdf').textContent = reciboAberto ? 'Baixar recibo' : 'Baixar PDF';
  $('btnZap').title = reciboAberto ? 'Enviar o recibo pelo WhatsApp' : 'Enviar o orçamento pelo WhatsApp';
  $('btnPixCopia').disabled = totais(o).total > 0 && saldo(o) <= 0;
  $('doc').setAttribute('aria-label', reciboAberto ? 'Pré-visualização do recibo' : 'Pré-visualização do orçamento');
}
function verDoc(id) { reciboAberto = id || null; render(); }
$('docAbas').onclick = e => { if (e.target.closest('[data-novorec]')) return novoRecibo(); const b = e.target.closest('[data-doc]'); if (b) verDoc(b.dataset.doc); };
$('rForma').innerHTML = FORMAS.map(f => `<option>${f}</option>`).join('');

// Opções em botões: cada grupo espelha um <select> escondido, que guarda o valor.
function desenhaChips(id) {
  const g = $(id), sel = $(g.dataset.sel), status = id === 'chStatus';
  g.innerHTML = [...sel.options].map(o => `<button type="button" role="radio" aria-checked="${o.selected}" tabindex="${o.selected ? 0 : -1}" data-v="${esc(o.value)}"${status ? ` data-s="${esc(o.value)}"` : ''}>${esc(o.text)}</button>`).join('');
}
['chStatus', 'chForma'].forEach(id => {
  const g = $(id), escolhe = b => {
    const sel = $(g.dataset.sel); sel.value = b.dataset.v;
    sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change'));
    desenhaChips(id); g.querySelector('[aria-checked=true]').focus();
  };
  g.onclick = e => { const b = e.target.closest('button'); if (b) escolhe(b); };
  g.onkeydown = e => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!passo) return;
    e.preventDefault(); const bs = [...g.children]; escolhe(bs[(bs.indexOf(document.activeElement) + passo + bs.length) % bs.length]);
  };
  desenhaChips(id);
});

function novoRecibo() {
  const total = totais().total, pagoRecibos = (atual.recibos || []).reduce((s, r) => s + r.valor, 0);
  const falta = Math.round((total - pagoRecibos) * 100) / 100;
  if (total <= 0) return toast('Adicione itens com valor antes de gerar o recibo');
  if (falta <= 0) return toast('Este orçamento já tem recibo do valor total');
  $('rValor').value = fmtNum(falta); $('rData').value = hojeISO(); $('rAviso').textContent = '';
  $('rMeio').hidden = pagoRecibos > 0; $('rMeio').dataset.v = Math.round(falta * 50) / 100; $('rTudo').dataset.v = falta;
  $('rTudo').textContent = pagoRecibos > 0 ? 'Saldo' : 'Total';
  $('dlgRecibo').showModal(); $('rValor').select();
}
$('btnRecibo').onclick = novoRecibo;
$('fechaRecibo').onclick = () => $('dlgRecibo').close();
['rMeio', 'rTudo'].forEach(id => $(id).onclick = () => { $('rValor').value = fmtNum(+$(id).dataset.v); $('rAviso').textContent = ''; });
$('formRecibo').onsubmit = e => {
  e.preventDefault();
  const valor = Math.round(num($('rValor').value) * 100) / 100, falta = +$('rTudo').dataset.v;
  if (valor <= 0 || valor > falta) { $('rAviso').textContent = `Informe um valor entre R$ 0,01 e ${brl(falta)}.`; return $('rValor').focus(); }
  const recs = atual.recibos ||= [];
  const r = { id: uid(), n: Math.max(0, ...recs.map(x => x.n)) + 1, valor, data: $('rData').value || hojeISO(), forma: $('rForma').value };
  recs.push(r);
  // um pagamento significa que o cliente aprovou; com o valor todo, está pago
  atual.status = valor >= falta ? 'Pago' : 'Aprovado'; $('oStatus').value = atual.status;
  reciboAberto = r.id; $('dlgRecibo').close(); atualizar();
  if (celular.matches) vista('doc');
  toast(`Recibo Nº ${numRecibo(r)} criado. Baixe o PDF ou envie.`);
};
$('listaRecibos').onclick = async e => {
  const linha = e.target.closest('[data-rec]'); if (!linha) return;
  const o = atual, r = o.recibos.find(x => x.id === linha.dataset.rec);
  if (e.target.closest('[data-ver]')) { verDoc(r.id); if (celular.matches) vista('doc'); return; }
  if (!e.target.closest('[data-recdel]')) return;
  if (!await modal({ titulo: `Excluir o recibo Nº ${numRecibo(r)}?`, texto: `${brl(r.valor)} em ${dataBR(r.data)}. Você ainda poderá desfazer logo em seguida.`, sim: 'Excluir', perigo: true })) return;
  const pos = o.recibos.indexOf(r), antes = o.status;
  o.recibos.splice(pos, 1); if (o.status === 'Pago') o.status = 'Aprovado';
  if (reciboAberto === r.id) reciboAberto = null;
  $('oStatus').value = o.status; atualizar();
  toast('Recibo excluído', 'Desfazer', () => { o.recibos.splice(pos, 0, r); o.status = antes; if (o === atual) $('oStatus').value = antes; atualizar(); });
};
$('oStatus').addEventListener('change', () => {
  if (atual.status === 'Pago' && !(atual.recibos || []).length && totais().total > 0) toast('Marcado como pago', 'Gerar recibo', novoRecibo);
});

// ---------- Formulário ----------
const CAMPOS_ORC = { cNome: 'cNome', cDoc: 'cDoc', cTel: 'cTel', cEnd: 'cEnd', oNum: 'num', oData: 'data', oVal: 'validade', oStatus: 'status', oObs: 'obs', oDescTipo: 'descTipo' };

function preencher() {
  document.querySelectorAll('[data-cfg]').forEach(el => el.value = cfg.campos[el.id] ?? el.value);
  if (!$('pTipo').value) $('pTipo').value = 'doc';
  for (const [id, k] of Object.entries(CAMPOS_ORC)) $(id).value = atual[k] ?? '';
  $('oDesc').value = fmtNum(+atual.desc); $('oExtra').value = fmtNum(+atual.extra);
  $('optExtenso').checked = cfg.extenso; $('optSelo').checked = cfg.selo; $('optAssin').checked = cfg.assin;
  desenhaItens(); listas();
}

const ICO = {
  mais: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>',
  alca: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>'
};
function desenhaItens() {
  $('itens').innerHTML = atual.itens.map((it, i) => `
    <div class="item" data-item="${i}">
      <div class="linha">
        <span class="alca" data-alca="${i}" title="Arraste para reordenar" aria-hidden="true">${ICO.alca}</span>
        <input data-i="${i}" data-k="d" value="${esc(it.d)}" placeholder="Descrição do item ${i + 1}" aria-label="Descrição do item ${i + 1}" list="catalogo" enterkeyhint="next">
        <input data-i="${i}" data-k="u" value="${esc(it.u || '')}" list="unidades" placeholder="un" aria-label="Unidade" enterkeyhint="next">
        <input data-i="${i}" data-k="q" value="${(+it.q || 0).toLocaleString('pt-BR')}" inputmode="decimal" placeholder="Qtd" aria-label="Quantidade" enterkeyhint="next">
        <input data-i="${i}" data-k="v" value="${fmtNum(+it.v)}" inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor unitário" enterkeyhint="${i === atual.itens.length - 1 ? 'enter' : 'next'}">
        <button data-menu="${i}" class="ico" title="Mais opções do item" aria-label="Opções do item ${i + 1}" aria-haspopup="menu">${ICO.mais}</button>
      </div>
      ${it.o !== undefined ? `<input class="det" data-i="${i}" data-k="o" value="${esc(it.o)}" placeholder="Detalhe do item (aparece abaixo da descrição)" aria-label="Detalhe do item ${i + 1}">` : ''}
    </div>`).join('');
}

// Sugestões: o catálogo salvo tem prioridade sobre itens usados em orçamentos anteriores.
function catalogoMap() {
  const m = new Map();
  [...hist].sort((a, b) => a.alterado - b.alterado).forEach(o => o.itens.forEach(it => { if (it.d) m.set(it.d.trim(), it); }));
  (cfg.catalogo || []).forEach(it => m.set(it.d.trim(), it));
  return m;
}
function listas() {
  $('catalogo').innerHTML = [...catalogoMap().keys()].map(d => `<option value="${esc(d)}">`).join('');
  const cli = new Map(); hist.forEach(o => o.cNome && cli.set(o.cNome, o));
  $('listaClientes').innerHTML = [...cli.keys()].map(n => `<option value="${esc(n)}">`).join('');
}

function atualizar() { salvar(); render(); mostraLogo(); }

document.querySelectorAll('[data-mask]').forEach(el => el.addEventListener('input', () => { const v = MASK[el.dataset.mask](el.value); if (v !== el.value) el.value = v; }));
document.querySelectorAll('[data-cfg]').forEach(el => el.addEventListener('input', () => { cfg.campos[el.id] = el.value; atualizar(); }));
for (const [id, k] of Object.entries(CAMPOS_ORC)) $(id).addEventListener('input', () => { atual[k] = $(id).value; atualizar(); });
['oDesc', 'oExtra'].forEach(id => {
  $(id).addEventListener('input', () => { atual[id === 'oDesc' ? 'desc' : 'extra'] = num($(id).value); atualizar(); });
  $(id).addEventListener('blur', () => $(id).value = fmtNum(num($(id).value)));
});
$('pTipo').addEventListener('change', () => { cfg.campos.pTipo = $('pTipo').value; atualizar(); });

// cliente já atendido: completa os dados
$('cNome').addEventListener('change', () => {
  const ant = [...hist].reverse().find(o => o !== atual && o.cNome === $('cNome').value);
  if (ant) { ['cDoc', 'cTel', 'cEnd'].forEach(k => { if (!atual[k]) { atual[k] = ant[k]; $(k).value = ant[k] || ''; } }); atualizar(); }
});

$('itens').addEventListener('input', e => {
  const { i, k } = e.target.dataset; if (i === undefined) return;
  atual.itens[i][k] = (k === 'q' || k === 'v') ? num(e.target.value) : e.target.value; atualizar();
});
$('itens').addEventListener('change', e => {
  const { i, k } = e.target.dataset;
  if (k === 'd') { const c = catalogoMap().get(e.target.value.trim()); const it = atual.itens[i];
    if (c && !+it.v) { it.v = c.v; it.u = c.u || it.u; desenhaItens(); atualizar(); } }
});
$('itens').addEventListener('focusout', e => { if (e.target.dataset.k === 'v') e.target.value = fmtNum(num(e.target.value)); });
$('itens').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.dataset.i === undefined) return;
  e.preventDefault();
  const campos = [...$('itens').querySelectorAll('input')], pos = campos.indexOf(e.target);
  if (e.target.dataset.k === 'v' || e.target.dataset.k === 'o') {
    const prox = e.target.closest('.item').nextElementSibling;
    prox ? prox.querySelector('input').focus() : addItem();
  } else campos[pos + 1]?.focus();
});

// ----- Menu de opções do item -----
const menu = $('menuItem');
let menuIdx = -1;
function fechaMenu() { menu.hidden = true; menuIdx = -1; }
$('itens').addEventListener('click', e => {
  const b = e.target.closest('[data-menu]'); if (!b) return;
  if (menuIdx === +b.dataset.menu && !menu.hidden) return fechaMenu();
  menuIdx = +b.dataset.menu; const it = atual.itens[menuIdx];
  menu.querySelector('[data-op=det]').textContent = it.o !== undefined ? 'Remover detalhe' : 'Adicionar detalhe';
  menu.querySelector('[data-op=cima]').disabled = menuIdx === 0;
  menu.querySelector('[data-op=baixo]').disabled = menuIdx === atual.itens.length - 1;
  menu.hidden = false;
  const r = b.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
  menu.style.top = (r.bottom + h + 8 > innerHeight ? r.top - h - 4 : r.bottom + 4) + 'px';
  menu.querySelector('button:not(:disabled)').focus();
});
document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#menuItem, [data-menu]')) fechaMenu(); });
addEventListener('scroll', fechaMenu, { passive: true });
menu.addEventListener('keydown', e => {
  const bs = [...menu.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
  if (e.key === 'Escape') { const idx = menuIdx; fechaMenu(); $('itens').querySelector(`[data-menu="${idx}"]`)?.focus(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
});
function moveItem(de, para) {
  if (para < 0 || para >= atual.itens.length || de === para) return;
  const [it] = atual.itens.splice(de, 1); atual.itens.splice(para, 0, it); desenhaItens(); atualizar();
}
menu.addEventListener('click', e => {
  const op = e.target.closest('[data-op]')?.dataset.op; if (!op) return;
  const i = menuIdx, it = atual.itens[i]; fechaMenu();
  if (op === 'cima') moveItem(i, i - 1);
  if (op === 'baixo') moveItem(i, i + 1);
  if (op === 'dup') { atual.itens.splice(i + 1, 0, structuredClone(it)); desenhaItens(); atualizar(); }
  if (op === 'det') {
    if (it.o !== undefined) delete it.o; else it.o = '';
    desenhaItens(); atualizar(); if (it.o !== undefined) $('itens').querySelector(`.det[data-i="${i}"]`).focus();
  }
  if (op === 'cat') {
    if (!it.d.trim()) return toast('Preencha a descrição antes de salvar no catálogo');
    cfg.catalogo = (cfg.catalogo || []).filter(c => c.d.trim().toLowerCase() !== it.d.trim().toLowerCase());
    cfg.catalogo.push({ d: it.d.trim(), u: it.u, v: +it.v || 0 }); listas(); salvar(); toast('Salvo no catálogo');
  }
  if (op === 'del') {
    atual.itens.splice(i, 1); if (!atual.itens.length) atual.itens.push({ d: '', u: 'un', q: 1, v: 0 }); desenhaItens(); atualizar();
    if (it.d || +it.v) toast('Item removido', 'Desfazer', () => { atual.itens.splice(i, 0, it); desenhaItens(); atualizar(); });
  }
});

// ----- Arrastar para reordenar (mouse e toque) -----
$('itens').addEventListener('pointerdown', e => {
  const alca = e.target.closest('[data-alca]'); if (!alca || e.button > 0) return;
  e.preventDefault();
  const el = alca.closest('.item'), de = +alca.dataset.alca, lista = $('itens');
  el.classList.add('arrastando'); document.body.style.cursor = 'grabbing';
  const mover = ev => {
    if (ev.pointerId !== e.pointerId) return; ev.preventDefault();
    const irmaos = [...lista.children].filter(x => x !== el);
    const alvo = irmaos.find(x => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; }) || null;
    if (el.nextElementSibling !== alvo) lista.insertBefore(el, alvo);
    if (ev.clientY < 70) scrollBy(0, -12); else if (ev.clientY > innerHeight - 160) scrollBy(0, 12);
  };
  const soltar = ev => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
    el.classList.remove('arrastando'); document.body.style.cursor = '';
    const para = [...lista.children].indexOf(el);
    if (para !== de) moveItem(de, para); else desenhaItens();
  };
  addEventListener('pointermove', mover, { passive: false });
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
});

function addItem() { atual.itens.push({ d: '', u: 'un', q: 1, v: 0 }); desenhaItens(); atualizar(); $('itens').lastElementChild.querySelector('input[data-k=d]').focus(); }
$('addItem').onclick = addItem;

function carregaLogo(f) {
  if (!f || !f.type.startsWith('image/')) return toast('Escolha um arquivo de imagem (PNG, JPG ou SVG)');
  const img = new Image(); img.onerror = () => toast('Não consegui abrir essa imagem'); img.onload = () => { // reduz para caber no armazenamento
    const s = Math.min(1, 400 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = img.width * s; cv.height = img.height * s; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    cfg.logo = cv.toDataURL('image/png'); atualizar(); URL.revokeObjectURL(img.src); };
  img.src = URL.createObjectURL(f); }
function mostraLogo() {
  const tem = !!cfg.logo; $('logoPrev').hidden = !tem; $('tiraLogo').hidden = !tem; $('logoVazio').hidden = tem;
  $('logoZona').classList.toggle('tem', tem); if (tem) $('logoPrev').src = cfg.logo;
}
$('eLogo').onchange = e => { carregaLogo(e.target.files[0]); e.target.value = ''; };
const zona = $('logoZona');
zona.onclick = e => { if (!e.target.closest('#tiraLogo')) $('eLogo').click(); };
zona.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('eLogo').click(); } };
['dragenter', 'dragover'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add('arrasta'); }));
['dragleave', 'drop'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove('arrasta'); }));
zona.addEventListener('drop', e => carregaLogo(e.dataTransfer.files[0]));
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault()); // não abre a imagem se errar o alvo
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); carregaLogo(f); toast('Logo colado'); } });
$('tiraLogo').onclick = () => { const ant = cfg.logo; cfg.logo = ''; atualizar(); toast('Logo removido', 'Desfazer', () => { cfg.logo = ant; atualizar(); }); };
$('salvaObs').onclick = () => { cfg.obsPadrao = atual.obs; cfg.validade = +atual.validade || 0; atualizar(); toast('Condições e validade salvas como padrão'); };
['extenso', 'selo', 'assin'].forEach(k => { const el = $('opt' + k[0].toUpperCase() + k.slice(1)); el.onchange = () => { cfg[k] = el.checked; atualizar(); }; });

// seções abertas/fechadas lembradas
document.querySelectorAll('details[data-sec]').forEach(d => {
  if (cfg.secoes[d.dataset.sec] !== undefined) d.open = cfg.secoes[d.dataset.sec];
  d.addEventListener('toggle', () => { cfg.secoes[d.dataset.sec] = d.open; salvar(); });
});

// ---------- Tema e cor ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
function aplicaTema() {
  const t = cfg.tema === 'auto' ? (mq.matches ? 'escuro' : 'claro') : cfg.tema;
  document.documentElement.dataset.tema = t;
  document.documentElement.style.setProperty('--cor', cfg.cor);
  document.querySelectorAll('#segTema button').forEach(b => b.classList.toggle('on', b.dataset.t === cfg.tema));
  document.querySelectorAll('#cores button').forEach(b => b.classList.toggle('on', b.dataset.c === cfg.cor));
  $('corLivre') && ($('corLivre').value = cfg.cor);
}
mq.addEventListener('change', aplicaTema);
$('segTema').onclick = e => { if (!e.target.dataset.t) return; cfg.tema = e.target.dataset.t; aplicaTema(); salvar(); };
$('btnTema').onclick = () => { const atualT = document.documentElement.dataset.tema; cfg.tema = atualT === 'escuro' ? 'claro' : 'escuro'; aplicaTema(); salvar(); };
$('cores').innerHTML = CORES.map(c => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('') + '<input type="color" id="corLivre" title="Outra cor">';
$('cores').onclick = e => { if (!e.target.dataset.c) return; cfg.cor = e.target.dataset.c; aplicaTema(); salvar(); };
$('corLivre').oninput = e => { cfg.cor = e.target.value; aplicaTema(); salvar(); };

// ---------- Ações ----------
const nomeArquivo = () => `${reciboAtual() ? `Recibo-${atual.num}-${reciboAtual().n}` : `Orcamento-${atual.num}`}${atual.cNome ? '-' + semAcento(atual.cNome).replace(/ +/g, '-') : ''}`;
$('btnPdf').onclick = async () => {
  const falta = [!atual.itens.some(it => it.d && +it.v) && 'itens com valor', !atual.cNome && 'nome do cliente', !cfg.campos.eNome && 'nome da sua empresa'].filter(Boolean);
  if (falta.length && !await modal({ titulo: 'Falta alguma coisa?', texto: `Ainda falta: ${falta.join(', ')}. Quer baixar mesmo assim?`, sim: 'Baixar assim', nao: 'Voltar e completar' })) return;
  const t = document.title; document.title = nomeArquivo(); window.print(); document.title = t;
};

function abreZap(txt) {
  const fone = so(atual.cTel || '');
  window.open(`https://wa.me/${fone ? (fone.length > 11 ? fone : '55' + fone) : ''}?text=${encodeURIComponent(txt)}`, '_blank');
}
$('btnZap').onclick = () => {
  const t = totais(), e = cfg.campos, rec = reciboAtual();
  if (rec) return abreZap([`*Recibo Nº ${numRecibo(rec)}* - ${e.eNome || ''}`, '', `Recebemos de ${atual.cNome || 'Cliente'} a quantia de *${brl(rec.valor)}* (${extenso(rec.valor).toLowerCase()}).`,
    `Pagamento: ${rec.forma}, em ${dataBR(rec.data)}`, `Referente ao orçamento Nº ${atual.num}`].join('\n'));
  const linhas = [`*Orçamento Nº ${atual.num}* - ${e.eNome || ''}`.trim(), atual.cNome ? `Cliente: ${atual.cNome}` : '', '',
    ...atual.itens.filter(it => it.d).map(it => `• ${it.d}${it.o ? ` (${it.o})` : ''} — ${(+it.q).toLocaleString('pt-BR')} ${it.u || ''} x ${brl(+it.v)} = ${brl(it.q * it.v)}`),
    '', t.desc ? `Desconto: − ${brl(t.desc)}` : '', +atual.extra ? `Frete/outros: ${brl(+atual.extra)}` : '',
    `*Total: ${brl(t.total)}*`, +atual.validade ? `Válido até ${dataBR(validadeISO())}` : '', atual.obs ? '\n' + atual.obs : ''];
  const falta = saldo(atual), payload = falta > 0 && atual.status !== 'Recusado' ? pixPayload(falta) : '';
  if (falta > 0 && falta < t.total) linhas.push('', `Já recebido: ${brl(recebido(atual))}`, `*Saldo a pagar: ${brl(falta)}*`);
  if (payload) linhas.push('', 'Pix copia e cola:', payload);
  const txt = linhas.filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i)).join('\n');
  abreZap(txt);
  if (atual.status === 'Rascunho') { atual.status = 'Enviado'; $('oStatus').value = 'Enviado'; atualizar(); }
};
$('btnPixCopia').onclick = async () => {
  const p = pixPayload(saldo(atual));
  if (!p) return toast('Preencha a chave Pix primeiro');
  try { await navigator.clipboard.writeText(p); toast('Pix copia e cola copiado'); }
  catch { modal({ titulo: 'Pix copia e cola', texto: 'Selecione e copie o código abaixo:', copiar: p, sim: 'Fechar', nao: '' }); }
};

function abrir(o) { atual = o; reciboAberto = null; preencher(); atualizar(); $('cDoc').dispatchEvent(new Event('aviso')); }
$('btnNovo').onclick = () => { const o = novoOrc(); cfg.prox++; hist.unshift(o); abrir(o); toast(`Orçamento Nº ${o.num} criado`); $('cNome').focus(); };

// ---------- Histórico ----------
let filtro = '';
const POR_VEZ = 50; // linhas do histórico desenhadas de cada vez
let limite = POR_VEZ;
function desenhaResumo() {
  const r = resumo(hist, hojeISO()), conta = {};
  hist.forEach(o => { const s = situacao(o, hojeISO()); conta[s] = (conta[s] || 0) + 1; });
  if (filtro && !conta[filtro]) filtro = '';
  $('resumo').innerHTML = [['Orçado no mês', brl(r.orcado)], ['Recebido no mês', brl(r.recebido)], ['A receber', brl(r.aReceber)], ['Aprovação', r.taxa === null ? '—' : r.taxa + '%']]
    .map(([n, v]) => `<div><span>${n}</span><b>${v}</b></div>`).join('');
  $('filtros').innerHTML = [['', 'Todos', hist.length], ...['Rascunho', 'Enviado', 'Vencido', 'Aprovado', 'Pago', 'Recusado'].filter(s => conta[s]).map(s => [s, s, conta[s]])]
    .map(([v, n, c]) => `<button data-f="${v}" data-s="${v}" aria-pressed="${v === filtro}">${n} <span>${c}</span></button>`).join('');
}
$('filtros').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; limite = POR_VEZ; desenhaLista(); $('filtros').querySelector(`[data-f="${filtro}"]`).focus(); };
function desenhaLista() {
  desenhaResumo();
  const q = $('busca').value.toLowerCase();
  const itens = [...hist].sort((a, b) => b.alterado - a.alterado).filter(o => !filtro || situacao(o, hojeISO()) === filtro).filter(o => !q || (o.cNome + ' ' + o.num).toLowerCase().includes(q));
  const resto = itens.length - limite;
  $('lista').innerHTML = itens.slice(0, limite).map(o => `
    <div class="reg ${o === atual ? 'atual' : ''}" data-id="${o.id}">
      <b>Nº ${esc(o.num)}</b>
      <div>${esc(o.cNome || 'Sem cliente')}<small>${dataBR(o.data)}${situacao(o, hojeISO()) === 'Vencido' ? ' ' + pilula('Vencido') : ''}${o.status === 'Aprovado' && recebido(o) > 0 ? ` · falta ${brl(saldo(o))}` : ''}</small></div>
      <b style="text-align:right">${brl(totais(o).total)}</b>
      <select data-st="1" data-s="${esc(situacao(o, hojeISO()))}" aria-label="Situação do orçamento ${esc(o.num)}">${STATUS.map(s => `<option data-s="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="acoes"><button data-a="rec" title="Registrar o pagamento e gerar o recibo">Recibo</button><button data-a="abrir">Abrir</button><button data-a="dup" class="ico" title="Duplicar" aria-label="Duplicar"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button><button data-a="del" class="ico" title="Excluir" aria-label="Excluir"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5"/></svg></button></div>
    </div>`).join('') || '<div class="vazio">Nenhum orçamento encontrado.</div>';
  if (resto > 0) $('lista').insertAdjacentHTML('beforeend', `<div class="mais"><button data-mais>Mostrar mais ${Math.min(resto, POR_VEZ)}</button><span class="dica">Mostrando ${limite} de ${itens.length}</span></div>`);
}
$('btnHist').onclick = () => { $('busca').value = ''; filtro = ''; limite = POR_VEZ; desenhaLista(); $('dlgHist').showModal(); };
$('fechaHist').onclick = () => $('dlgHist').close();
$('busca').oninput = () => { limite = POR_VEZ; desenhaLista(); };
$('lista').addEventListener('change', e => { if (!e.target.dataset.st) return;
  const o = hist.find(x => x.id === e.target.closest('.reg').dataset.id); o.status = e.target.value;
  if (o === atual) $('oStatus').value = o.status; salvar(); render(); desenhaLista();
  $('lista').querySelector(`[data-id="${o.id}"] select`)?.focus(); });
$('lista').addEventListener('click', async e => {
  if (e.target.closest('[data-mais]')) {
    const topo = $('lista').scrollTop, antes = limite; limite += POR_VEZ; desenhaLista(); $('lista').scrollTop = topo;
    return $('lista').children[antes].querySelector('[data-a=abrir]').focus({ preventScroll: true });
  }
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
  const o = hist.find(x => x.id === e.target.closest('.reg').dataset.id);
  if (a === 'rec') {
    const recs = o.recibos || [], soma = recs.reduce((s, r) => s + r.valor, 0);
    abrir(o); $('dlgHist').close();
    if (recs.length && totais(o).total - soma < 0.005) { verDoc(recs.at(-1).id); if (celular.matches) vista('doc'); } else novoRecibo();
  }
  if (a === 'abrir') { abrir(o); $('dlgHist').close(); }
  if (a === 'dup') { const c = structuredClone(o); Object.assign(c, { id: uid(), num: String(cfg.prox++).padStart(3, '0'), data: hojeISO(), status: 'Rascunho', recibos: [] });
    hist.unshift(c); abrir(c); $('dlgHist').close(); toast(`Cópia criada: Nº ${c.num}`); }
  if (a === 'del') {
    if (!await modal({ titulo: `Excluir o orçamento Nº ${o.num}?`, texto: `${o.cNome || 'Sem cliente'} · ${brl(totais(o).total)}. Você ainda poderá desfazer logo em seguida.`, sim: 'Excluir', perigo: true })) return;
    const pos = hist.indexOf(o), eraAtual = o === atual;
    hist = hist.filter(x => x !== o);
    if (eraAtual) { if (!hist.length) { hist.push(novoOrc()); cfg.prox++; } abrir(hist[0]); } else salvar();
    desenhaLista();
    toast(`Orçamento Nº ${o.num} excluído`, 'Desfazer', () => { hist.splice(pos, 0, o); if (eraAtual) abrir(o); else salvar(); if ($('dlgHist').open) desenhaLista(); }); }
});

// ---------- Backup ----------
$('exportar').onclick = () => {
  const blob = new Blob([JSON.stringify({ app: 'gerador-orcamento', versao: 2, cfg, hist }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `orcamentos-backup-${hojeISO()}.json`; a.click();
};
document.querySelectorAll('[data-exportar]').forEach(b => b.onclick = () => $('exportar').click());
$('importar').onclick = () => $('arqImport').click();
$('arqImport').onchange = async e => {
  try { const d = JSON.parse(await e.target.files[0].text()); if (!d.cfg || !Array.isArray(d.hist)) throw 0;
    if (!await modal({ titulo: 'Importar backup?', texto: `O arquivo tem ${d.hist.length} orçamento(s). Os dados atuais deste navegador serão substituídos. Se quiser, exporte antes.`, sim: 'Substituir', perigo: true })) return;
    cfg = Object.assign(padraoCfg(), d.cfg); hist = d.hist.length ? d.hist : [novoOrc()]; aplicaTema(); abrir(hist[0]); toast('Backup importado');
  } catch { toast('Arquivo inválido'); } finally { e.target.value = ''; }
};

// ---------- Catálogo ----------
function desenhaCatalogo() {
  const q = $('buscaCat').value.toLowerCase(), cat = cfg.catalogo || [];
  const lista = cat.map((c, i) => ({ c, i })).filter(({ c }) => !q || c.d.toLowerCase().includes(q)).sort((a, b) => a.c.d.localeCompare(b.c.d, 'pt-BR'));
  $('listaCat').innerHTML = lista.map(({ c, i }) => `
    <div class="cat" data-cat="${i}" title="Colocar no orçamento">
      <span>${esc(c.d)}</span><span class="cat-u muted">${esc(c.u || '')}</span>
      <input data-cv="${i}" value="${fmtNum(+c.v)}" inputmode="decimal" aria-label="Preço de ${esc(c.d)}">
      <button class="ico" data-catdel="${i}" aria-label="Excluir ${esc(c.d)} do catálogo" title="Excluir">✕</button>
    </div>`).join('') || `<div class="vazio">${cat.length ? 'Nada encontrado.' : 'Catálogo vazio. Adicione acima ou use "Salvar no catálogo" no menu ⋯ de um item.'}</div>`;
}
function abreCatalogo() { $('buscaCat').value = ''; desenhaCatalogo(); $('dlgCat').showModal(); }
$('btnCatalogo').onclick = abreCatalogo;
$('fechaCat').onclick = () => $('dlgCat').close();
$('buscaCat').oninput = desenhaCatalogo;
$('formCat').onsubmit = e => {
  e.preventDefault(); const d = $('catD').value.trim(); if (!d) return;
  cfg.catalogo = (cfg.catalogo || []).filter(c => c.d.toLowerCase() !== d.toLowerCase());
  cfg.catalogo.push({ d, u: $('catU').value.trim() || 'un', v: num($('catV').value) });
  ['catD', 'catU', 'catV'].forEach(id => $(id).value = ''); $('catD').focus();
  salvar(); listas(); desenhaCatalogo();
};
$('listaCat').addEventListener('change', e => { const i = e.target.dataset.cv; if (i === undefined) return;
  cfg.catalogo[i].v = num(e.target.value); e.target.value = fmtNum(cfg.catalogo[i].v); salvar(); });
$('listaCat').addEventListener('click', e => {
  if (e.target.closest('input')) return;
  const del = e.target.closest('[data-catdel]');
  if (del) { const [rem] = cfg.catalogo.splice(+del.dataset.catdel, 1); salvar(); listas(); desenhaCatalogo();
    return toast(`"${rem.d}" excluído do catálogo`, 'Desfazer', () => { cfg.catalogo.push(rem); salvar(); listas(); if ($('dlgCat').open) desenhaCatalogo(); }); }
  const row = e.target.closest('[data-cat]'); if (!row) return;
  const c = cfg.catalogo[+row.dataset.cat], vazio = atual.itens.findIndex(it => !it.d && !+it.v);
  const novo = { d: c.d, u: c.u || 'un', q: 1, v: +c.v || 0 };
  if (vazio >= 0) atual.itens[vazio] = novo; else atual.itens.push(novo);
  desenhaItens(); atualizar(); toast(`"${c.d}" adicionado`);
});

// ---------- CPF/CNPJ: avisa se os dígitos não conferem ----------
['eDoc', 'cDoc'].forEach(id => {
  const checa = () => { const ok = docValido($(id).value);
    $(id).setAttribute('aria-invalid', ok === false); $(id + 'Aviso').textContent = ok === false ? 'Número inválido, confira os dígitos' : ''; };
  $(id).addEventListener('input', checa); $(id).addEventListener('aviso', checa); checa();
});

// ---------- Itens de exemplo (páginas por profissão) ----------
const PROF = window.PROFISSAO;
if (PROF) {
  const b = $('btnExemplos'); b.hidden = false; b.textContent = `Exemplos de ${PROF.nome}`;
  const usa = () => { const preenchidos = atual.itens.filter(it => it.d || +it.v);
    atual.itens = [...preenchidos, ...PROF.itens.map(it => ({ ...it, q: it.q ?? 1 }))]; desenhaItens(); atualizar(); };
  b.onclick = () => { usa(); toast('Itens de exemplo adicionados. Ajuste os preços.'); };
  if (!atual.itens.some(it => it.d || +it.v)) usa();
}

// ---------- Tutorial de primeira visita ----------
const PASSOS = [
  ['1', 'Preencha sua empresa', 'Nome, contato e logo ficam salvos neste aparelho e entram em todos os orçamentos.'],
  ['2', 'Adicione o cliente e os itens', 'Use o catálogo para os serviços que você sempre faz. Arraste pela alça para reordenar.'],
  ['3', 'Baixe o PDF ou envie', 'Gere o PDF, mande o resumo pelo WhatsApp e cadastre sua chave para o cliente pagar pelo Pix. Quando ele pagar, gere o recibo.']
];
let passo = 0;
function mostraPasso() {
  const [n, t, p] = PASSOS[passo];
  $('tutCorpo').innerHTML = `<div class="num-passo">${n}</div><h3>${t}</h3><p>${p}</p>`;
  $('tutPasso').textContent = `${passo + 1} de ${PASSOS.length}`;
  $('tutVoltar').hidden = passo === 0;
  $('tutProx').textContent = passo === PASSOS.length - 1 ? 'Começar' : 'Próximo';
}
function abreTutorial() { passo = 0; mostraPasso(); $('dlgTut').showModal(); $('tutProx').focus(); }
function fimTutorial() { cfg.tutorialVisto = true; salvar(); $('dlgTut').close(); }
$('tutProx').onclick = () => { if (passo < PASSOS.length - 1) { passo++; mostraPasso(); } else { fimTutorial(); $('eNome').focus(); } };
$('tutVoltar').onclick = () => { passo--; mostraPasso(); };
$('tutPular').onclick = fimTutorial;
$('dlgTut').addEventListener('close', () => { if (!cfg.tutorialVisto) { cfg.tutorialVisto = true; salvar(); } });
$('lnkTutorial').onclick = e => { e.preventDefault(); abreTutorial(); };
$('lnkAtalhos').onclick = e => { e.preventDefault(); $('dlgAtalhos').showModal(); };

// ---------- Ajuda e novidades ----------
// O id da última novidade vista fica numa chave própria, fora do backup: importar dados não muda o aviso.
const NOVIDADE = $('novidades').querySelector('time').dateTime;
function abreAjuda(soNovidades) {
  $('dlgAjuda').classList.toggle('so-novidades', soNovidades);
  $('tAjuda').textContent = soNovidades ? 'Novidades' : 'Ajuda';
  $('dlgAjuda').showModal(); $('ajudaCorpo').scrollTop = 0;
  $(soNovidades ? 'ajudaOk' : 'fechaAjuda').focus();
  novidadeVista();
}
function novidadeVista() { try { localStorage.setItem('orc.novidade', NOVIDADE); } catch {} }
$('ajudaPassos').innerHTML = PASSOS.map(([, t]) => `<li>${t}</li>`).join('');
$('btnAjuda').onclick = () => abreAjuda(false);
$('fechaAjuda').onclick = $('ajudaOk').onclick = () => $('dlgAjuda').close();
$('ajudaTut').onclick = () => { $('dlgAjuda').close(); abreTutorial(); };
$('ajudaAtalhos').onclick = () => { $('dlgAjuda').close(); $('dlgAtalhos').showModal(); };

// Ao abrir: tutorial para quem chega; novidades, uma vez, para quem já usava.
if (!jaUsava) novidadeVista();
if (!location.search.includes('ver')) {
  if (!cfg.tutorialVisto && !cfg.campos.eNome) setTimeout(abreTutorial, 400);
  else if (jaUsava && ler('orc.novidade') !== NOVIDADE) setTimeout(() => { if (!document.querySelector('dialog[open]')) abreAjuda(true); }, 400);
}

// ---------- Atalhos de teclado ----------
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') && e.key !== 'Escape') return;
  const k = e.key.toLowerCase(), campo = e.target.closest?.('input, textarea, select');
  if ((e.ctrlKey || e.metaKey) && k === 'p') { e.preventDefault(); $('btnPdf').click(); return; }
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    const acao = { n: 'btnNovo', i: 'addItem', h: 'btnHist', k: 'btnCatalogo', r: 'btnRecibo', t: 'btnTema' }[e.code.replace('Key', '').toLowerCase()];
    if (acao) { e.preventDefault(); if (acao === 'addItem') { document.querySelector('details[data-sec=itens]').open = true; } $(acao).click(); }
    return;
  }
  if (e.key === '?' && !campo) { e.preventDefault(); $('dlgAtalhos').showModal(); }
});

// ---------- App instalável e offline ----------
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('Há uma versão nova do app', 'Atualizar', () => location.reload()));
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
let pedidoInstalar = null;
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; $('btnInstalar').hidden = false; });
addEventListener('appinstalled', () => { pedidoInstalar = null; $('btnInstalar').hidden = true; toast('App instalado'); });
async function instalar() {
  if (instalado()) return toast('Você já está usando o app instalado');
  if (pedidoInstalar) { pedidoInstalar.prompt(); await pedidoInstalar.userChoice; pedidoInstalar = null; $('btnInstalar').hidden = true; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  modal({ titulo: 'Instalar como app', nao: '', sim: 'Entendi', texto: ios
    ? 'No Safari, toque em Compartilhar (o quadrado com a seta) e depois em "Adicionar à Tela de Início".'
    : 'Abra o menu do navegador (⋮ ou ⋯) e escolha "Instalar app" ou "Adicionar à tela inicial".' });
}
$('btnInstalar').onclick = instalar; $('btnInstalar2').onclick = instalar;
if (instalado()) { $('btnInstalar2').hidden = true; $('dicaApp').textContent = 'Você está usando o app instalado. Ele funciona sem internet.'; }
addEventListener('offline', () => toast('Sem internet. Tudo continua funcionando, menos o envio pelo WhatsApp.'));
addEventListener('online', () => toast('Conexão de volta'));

// ---------- Celular: abas Editar/Visualizar e escala da página ----------
const celular = matchMedia('(max-width: 760px)');
function vista(v) {
  $('wrap').dataset.vista = v;
  document.querySelectorAll('.abas button').forEach(b => b.setAttribute('aria-selected', b.dataset.vista === v));
  ajustaEscala(); scrollTo({ top: 0 });
}
document.querySelector('.abas').onclick = e => { const b = e.target.closest('[data-vista]'); if (b) vista(b.dataset.vista); };
function ajustaEscala() {
  const box = $('docbox'), doc = $('doc');
  if (!celular.matches) { doc.style.transform = ''; box.style.height = ''; return; }
  const s = Math.min(1, box.clientWidth / 640);
  doc.style.transform = `scale(${s})`; box.style.height = doc.offsetHeight * s + 'px';
}
addEventListener('resize', ajustaEscala); celular.addEventListener('change', ajustaEscala);
new ResizeObserver(ajustaEscala).observe($('doc'));

// liga cada rótulo ao seu campo (leitores de tela e toque no rótulo)
document.querySelectorAll('label:not(.chk)').forEach(l => {
  const c = l.nextElementSibling?.matches('input,textarea,select') ? l.nextElementSibling : l.parentElement.querySelector('input,textarea,select');
  if (c?.id && !l.htmlFor) l.htmlFor = c.id;
});

aplicaTema(); preencher(); atualizar();
