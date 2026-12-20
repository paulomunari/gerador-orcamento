// Gera as páginas por profissão a partir do index.html, o sitemap.xml e os links entre elas.
// Rodar com: npm run paginas  (sempre que o index.html mudar)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const BASE = 'https://paulomunari.com.br/gerador-orcamento/';
const PROFISSOES = [
  { slug: 'eletricista', nome: 'eletricista', titulo: 'Eletricista',
    intro: 'Monte o orçamento de serviços elétricos com mão de obra e material separados: instalação de tomadas, troca de disjuntores, chuveiros e quadros de distribuição.',
    dicas: ['Separe mão de obra e material, para o cliente entender o valor.', 'Use "detalhe" no item para informar a bitola do cabo ou a marca do disjuntor.', 'Coloque uma visita técnica quando precisar avaliar antes.'],
    itens: [['Visita técnica', 'serv.', 80], ['Instalação de tomada', 'un', 45], ['Troca de disjuntor', 'un', 60], ['Instalação de chuveiro', 'un', 90], ['Instalação de luminária', 'un', 50]] },
  { slug: 'encanador', nome: 'encanador', titulo: 'Encanador',
    intro: 'Faça o orçamento de serviços hidráulicos em minutos: desentupimentos, reparos de vazamento, troca de torneiras e instalação de caixa d\'água.',
    dicas: ['Informe se o valor inclui as peças ou só a mão de obra.', 'Para vazamentos, deixe claro que o valor pode mudar após abrir a parede.', 'Use a validade curta quando o preço das peças variar muito.'],
    itens: [['Visita técnica', 'serv.', 80], ['Desentupimento de pia', 'serv.', 150], ['Troca de torneira', 'un', 60], ['Reparo de vazamento', 'serv.', 120], ['Instalação de caixa d\'água', 'serv.', 350]] },
  { slug: 'pintor', nome: 'pintor', titulo: 'Pintor',
    intro: 'Calcule o orçamento de pintura por metro quadrado, com preparação, massa corrida e material, e envie o PDF ao cliente.',
    dicas: ['Cobre por m² e informe quantas demãos estão incluídas.', 'Separe a preparação (massa e lixa) da pintura.', 'Coloque a tinta como item à parte, com a marca no detalhe.'],
    itens: [['Pintura de parede (2 demãos)', 'm²', 18], ['Massa corrida', 'm²', 15], ['Pintura de teto', 'm²', 20], ['Pintura de porta', 'un', 120], ['Tinta acrílica 18 L', 'un', 380]] },
  { slug: 'pedreiro', nome: 'pedreiro', titulo: 'Pedreiro',
    intro: 'Crie orçamentos de obra e reforma com valores por metro quadrado: assentamento de piso, reboco, contrapiso e levantamento de paredes.',
    dicas: ['Use m² para piso e reboco, e diária para ajudante.', 'Informe no detalhe se o material é por conta do cliente.', 'Combine o pagamento por etapas nas condições.'],
    itens: [['Assentamento de piso', 'm²', 45], ['Reboco', 'm²', 35], ['Contrapiso', 'm²', 30], ['Levantamento de parede', 'm²', 60], ['Diária de ajudante', 'dia', 150]] },
  { slug: 'marceneiro', nome: 'marceneiro', titulo: 'Marceneiro',
    intro: 'Orçamento de móveis planejados e sob medida, montagem e pequenos reparos, com prazo e forma de pagamento.',
    dicas: ['Descreva o material (MDF, cor, ferragens) no detalhe do item.', 'Informe o prazo de entrega nas condições.', 'Peça entrada na aprovação para comprar o material.'],
    itens: [['Armário sob medida', 'm²', 1200], ['Montagem de móveis', 'un', 150], ['Prateleira', 'un', 180], ['Porta de armário', 'un', 250]] },
  { slug: 'diarista', nome: 'diarista', titulo: 'Diarista',
    intro: 'Monte o orçamento de faxina, limpeza pós-obra e serviços avulsos, por diária, hora ou metro quadrado.',
    dicas: ['Deixe claro se os produtos de limpeza estão incluídos.', 'Use valor por m² para limpeza pós-obra.', 'Informe o horário de início e término nas condições.'],
    itens: [['Faxina completa', 'dia', 200], ['Limpeza pós-obra', 'm²', 8], ['Passar roupa', 'h', 35], ['Limpeza de vidros', 'serv.', 80]] }
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const links = atual => (atual ? '<li><a href="../">Gerador geral</a></li>' : '') + PROFISSOES.map(p => `<li><a href="${atual === '' ? '' : '../'}${p.slug}/"${atual === p.slug ? ' aria-current="page"' : ''}>Orçamento para ${p.nome}</a></li>`).join('');
const jsonLd = (url, nome, desc) => `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'WebApplication', name: nome, url, description: desc,
  applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'pt-BR', isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
  author: { '@type': 'Person', name: 'Paulo Munari', url: 'https://paulomunari.com.br/' }
})}</script>`;
const trocaLd = (html, ld) => html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '').replace('</head>', ld + '\n</head>');

// 1) Página principal: links e dados estruturados
let base = readFileSync('index.html', 'utf8');
base = base.replace(/<ul class="prof">[\s\S]*?<\/ul>/, `<ul class="prof">${links('')}</ul>`);
base = trocaLd(base, jsonLd(BASE, 'Gerador de Orçamento', 'Gere orçamento grátis em PDF, com seu logo e QR Code Pix, e envie pelo WhatsApp. Online, sem cadastro, no celular ou no computador. Com modelos por profissão.'));
writeFileSync('index.html', base);

// 2) Uma página por profissão
for (const p of PROFISSOES) {
  const url = `${BASE}${p.slug}/`;
  const nome = `Orçamento para ${p.titulo} grátis com Pix`, titulo = `${nome} | Paulo Munari`;
  const desc = `Modelo de orçamento para ${p.nome}: ${p.intro.charAt(0).toLowerCase() + p.intro.slice(1)}`.slice(0, 158);
  let h = base
    .replace(/(href|src)="(?!https?:|#|data:|\/|mailto:)([^"]+)"/g, (m, attr, v) => `${attr}="../${v}"`)
    .replace('<span class="g1">Gerador de&nbsp;</span><span>Orçamento</span>', `<span>Orçamento</span><span class="g1">&nbsp;para ${esc(p.nome)}</span>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(titulo)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/<ul class="prof">[\s\S]*?<\/ul>/, `<ul class="prof">${links(p.slug)}</ul>`)
    .replace(/<!--seo-->[\s\S]*?<h3>/, `<!--seo-->
<section class="seo noprint" id="seo">
  <h2>Como fazer um orçamento de ${esc(p.nome)}</h2>
  <p>${esc(p.intro)} Os itens de exemplo já aparecem no orçamento: ajuste os preços para a sua região e baixe o PDF ou envie pelo WhatsApp.</p>
  <ul>${p.dicas.map(d => `<li>${esc(d)}</li>`).join('')}</ul>
  <p>Seus dados ficam salvos só neste aparelho, sem cadastro, e o app funciona até sem internet.</p>
  <h3>`)
    .replace('<h3>Modelos prontos por profissão</h3>', '<h3>Outras profissões</h3>')
    .replace('<script type="module"', `<script>window.PROFISSAO = ${JSON.stringify({ nome: p.nome, itens: p.itens.map(([d, u, v]) => ({ d, u, q: 1, v })) })};</script>\n<script type="module"`);
  h = trocaLd(h, jsonLd(url, nome, desc));
  mkdirSync(p.slug, { recursive: true });
  writeFileSync(`${p.slug}/index.html`, h);
}

// 3) Sitemap
const hoje = new Date().toISOString().slice(0, 10);
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[BASE, ...PROFISSOES.map(p => `${BASE}${p.slug}/`)].map(u => `  <url><loc>${u}</loc><lastmod>${hoje}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`ok: index + ${PROFISSOES.length} páginas + sitemap`);
