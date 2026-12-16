// Funções puras (sem DOM): formatação, máscaras, cálculos, valor por extenso e Pix.
// São testadas em tests/util.test.mjs.

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const so = s => String(s ?? '').replace(/\D/g, '');
/** CPF/CNPJ sem pontuação. O CNPJ novo aceita letras nas 12 primeiras posições; os 2 dígitos finais são sempre números. */
export function soDoc(s) {
  const d = String(s ?? '').toUpperCase().replace(/^\s*((CPF|CNPJ)[\s:/]+)+/, '').replace(/[^0-9A-Z]/g, '');
  return d.slice(0, 12) + so(d.slice(12));
}
export const ehCNPJ = s => { const d = soDoc(s); return d.length > 11 || /[A-Z]/.test(d); };
export const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim();

/** Lê número no padrão brasileiro: "1.234,56", "1234.56", "1.000" (mil), "R$ 10". */
export function num(s) {
  s = String(s ?? '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}
export const fmtNum = n => n ? n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
export const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dataBR = iso => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
export function somaDias(iso, dias) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + (+dias || 0)); return isoLocal(d); }

// ---------- Máscaras ----------
export const MASK = {
  doc: v => {
    const d = soDoc(v).slice(0, 14);
    return !ehCNPJ(d)
      ? d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
      : d.replace(/^(.{2})(.)/, '$1.$2').replace(/^(.{6})(.)/, '$1.$2').replace(/^(.{10})(.)/, '$1/$2').replace(/^(.{15})(.)/, '$1-$2');
  },
  tel: v => {
    const d = so(v).slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
};

/** Confere os dígitos verificadores. Retorna null se ainda incompleto, true/false se completo. */
export function docValido(v) {
  const d = soDoc(v);
  if (d.length !== 14 && (d.length !== 11 || ehCNPJ(d))) return null;
  if (/^(\d)\1+$/.test(d)) return false;
  // Cada letra vale o código ASCII menos 48 (A = 17, B = 18...); para os números, dá o próprio número.
  const dv = (base, pesos) => { const r = base.split('').reduce((s, n, i) => s + (n.charCodeAt(0) - 48) * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
  if (d.length === 11) {
    const p1 = [10, 9, 8, 7, 6, 5, 4, 3, 2], p2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
    // CPF usa a mesma regra de resto, com 0 quando o resto é menor que 2
    return dv(d.slice(0, 9), p1) === +d[9] && dv(d.slice(0, 10), p2) === +d[10];
  }
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return dv(d.slice(0, 12), p1) === +d[12] && dv(d.slice(0, 13), p2) === +d[13];
}

// ---------- Cálculos ----------
export function totais(o) {
  const sub = o.itens.reduce((s, it) => s + (+it.q || 0) * (+it.v || 0), 0);
  const desc = o.descTipo === '%' ? sub * (+o.desc || 0) / 100 : (+o.desc || 0);
  return { sub, desc, total: Math.max(0, sub - desc + (+o.extra || 0)) };
}

// ---------- Situação, recebimentos e resumo ----------
export const STATUS = ['Rascunho', 'Enviado', 'Aprovado', 'Pago', 'Recusado'];
const cents = v => Math.round(v * 100) / 100;
const somaRecibos = o => cents((o.recibos || []).reduce((s, r) => s + (+r.valor || 0), 0));
/** Quanto já entrou. Marcado como Pago sem recibo conta como recebido por inteiro. */
export const recebido = o => o.status === 'Pago' ? cents(totais(o).total) : somaRecibos(o);
export const saldo = o => Math.max(0, cents(totais(o).total - recebido(o)));
/** Situação mostrada: igual à escolhida, menos o enviado que passou da validade, que vira "Vencido". */
export function situacao(o, hoje) {
  return o.status === 'Enviado' && +o.validade && somaDias(o.data || hoje, o.validade) < hoje ? 'Vencido' : o.status;
}
export function resumo(lista, hoje) {
  const mes = hoje.slice(0, 7), noMes = d => (d || hoje).slice(0, 7) === mes;
  const r = { orcado: 0, recebido: 0, aReceber: 0, taxa: null };
  let sim = 0, nao = 0;
  for (const o of lista) {
    if (noMes(o.data)) r.orcado += totais(o).total;
    for (const x of o.recibos || []) if (noMes(x.data)) r.recebido += +x.valor || 0;
    if (o.status === 'Pago' && noMes(o.data)) r.recebido += Math.max(0, totais(o).total - somaRecibos(o));
    if (o.status === 'Aprovado') r.aReceber += saldo(o);
    if (o.status === 'Aprovado' || o.status === 'Pago') sim++;
    if (o.status === 'Recusado') nao++;
  }
  if (sim + nao) r.taxa = Math.round(sim / (sim + nao) * 100);
  return { ...r, orcado: cents(r.orcado), recebido: cents(r.recebido), aReceber: cents(r.aReceber) };
}

export function extenso(v) {
  const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const ate999 = n => {
    if (n === 100) return 'cem';
    const p = [];
    if (n >= 100) { p.push(c[Math.floor(n / 100)]); n %= 100; }
    if (n >= 20) p.push(d[Math.floor(n / 10)] + (n % 10 ? ' e ' + u[n % 10] : '')); else if (n) p.push(u[n]);
    return p.join(' e ');
  };
  const grupo = n => {
    const partes = [], mi = Math.floor(n / 1e6), mil = Math.floor(n / 1000) % 1000, r = n % 1000;
    if (mi) partes.push(ate999(mi) + (mi > 1 ? ' milhões' : ' milhão'));
    if (mil) partes.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
    if (r) partes.push(ate999(r));
    const ult = partes.pop(), resto = partes.join(', ');
    return resto ? resto + ((r && (r < 100 || r % 100 === 0)) ? ' e ' : ', ') + ult : ult;
  };
  const centavosTotais = Math.round(v * 100), reais = Math.floor(centavosTotais / 100), cent = centavosTotais % 100;
  const p = [];
  if (reais) p.push(grupo(reais) + (reais === 1 ? ' real' : (reais % 1e6 === 0 ? ' de reais' : ' reais')));
  if (cent) p.push(ate999(cent) + (cent === 1 ? ' centavo' : ' centavos'));
  const s = p.join(' e ') || 'zero reais';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Pix (BR Code estático, padrão do Banco Central) ----------
export const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
export function crc16(s) {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
export function chavePix(chave, tipo) {
  const k = String(chave ?? '').trim();
  if (!k) return '';
  if (tipo === 'doc') return soDoc(k);
  if (tipo === 'tel') { const d = so(k); return '+' + (d.length > 11 ? d : '55' + d); }
  if (tipo === 'email') return k.toLowerCase();
  return k;
}
export function pixPayload({ chave, nome, cidade, valor, txid }) {
  if (!chave) return '';
  const p = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', chave)) + tlv('52', '0000') + tlv('53', '986') +
    (valor > 0 ? tlv('54', valor.toFixed(2)) : '') + tlv('58', 'BR') +
    tlv('59', semAcento(nome).slice(0, 25) || 'RECEBEDOR') +
    tlv('60', semAcento(cidade).slice(0, 15) || 'BRASIL') +
    tlv('62', tlv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) + '6304';
  return p + crc16(p);
}
