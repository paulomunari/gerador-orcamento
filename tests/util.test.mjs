// Rodar com: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { num, fmtNum, MASK, docValido, ehCNPJ, totais, recebido, saldo, situacao, resumo, extenso, crc16, chavePix, pixPayload, somaDias, dataBR, semAcento } from '../js/util.js';

test('num lê valores no padrão brasileiro', () => {
  assert.equal(num('1.234,56'), 1234.56);
  assert.equal(num('1.000'), 1000);
  assert.equal(num('12.5'), 12.5);
  assert.equal(num('R$ 10,00'), 10);
  assert.equal(num(''), 0);
  assert.equal(num('abc'), 0);
});

test('fmtNum formata com duas casas', () => {
  assert.equal(fmtNum(1234.5), '1.234,50');
  assert.equal(fmtNum(0), '');
});

test('máscara de CPF e CNPJ', () => {
  assert.equal(MASK.doc('12345678909'), '123.456.789-09');
  assert.equal(MASK.doc('12345678000195'), '12.345.678/0001-95');
  assert.equal(MASK.doc('1234'), '123.4');
});

test('máscara de telefone', () => {
  assert.equal(MASK.tel('11987654321'), '(11) 98765-4321');
  assert.equal(MASK.tel('1133334444'), '(11) 3333-4444');
  assert.equal(MASK.tel('11'), '(11');
});

test('validação de CPF e CNPJ', () => {
  assert.equal(docValido('529.982.247-25'), true);
  assert.equal(docValido('529.982.247-24'), false);
  assert.equal(docValido('111.111.111-11'), false);
  assert.equal(docValido('11.222.333/0001-81'), true);
  assert.equal(docValido('11.222.333/0001-80'), false);
  assert.equal(docValido('123'), null);
});

test('CNPJ novo, com letras', () => {
  // 12.ABC.345/01DE-35 é o exemplo divulgado pela Receita Federal
  assert.equal(docValido('12.ABC.345/01DE-35'), true);
  assert.equal(docValido('12abc34501de35'), true);
  assert.equal(docValido('12.ABC.345/01DE-36'), false);
  assert.equal(docValido('12.ABD.345/01DE-35'), false);
  assert.equal(docValido('12.ABC.345/01D'), null);
  assert.equal(MASK.doc('12abc34501de35'), '12.ABC.345/01DE-35');
  assert.equal(MASK.doc('CNPJ: 12.abc.345/01de-35'), '12.ABC.345/01DE-35');
  assert.equal(MASK.doc('12.3A'), '12.3A');
  assert.equal(MASK.doc('12ABC34501DEX3Y59'), '12.ABC.345/01DE-35');
  assert.equal(ehCNPJ('12.ABC'), true);
  assert.equal(ehCNPJ('123.456.789-09'), false);
  assert.equal(chavePix('12.abc.345/01de-35', 'doc'), '12ABC34501DE35');
  // digitando tecla por tecla, como no campo
  const digita = t => [...t].reduce((v, c) => MASK.doc(v + c), '');
  for (const t of ['12ABC34501DE35', 'CNPJ3450AB0135', 'CPFAB345000135']) assert.equal(digita(t).replace(/[./-]/g, ''), t);
  assert.equal(digita('12345678909'), '123.456.789-09');
  assert.equal(digita('11222333000181'), '11.222.333/0001-81');
});

test('totais com desconto em R$ e em %', () => {
  const itens = [{ q: 2, v: 50 }, { q: 1, v: 100 }];
  assert.deepEqual(totais({ itens, desc: 10, descTipo: 'R$', extra: 5 }), { sub: 200, desc: 10, total: 195 });
  assert.deepEqual(totais({ itens, desc: 10, descTipo: '%', extra: 0 }), { sub: 200, desc: 20, total: 180 });
  assert.equal(totais({ itens, desc: 500, descTipo: 'R$', extra: 0 }).total, 0);
});

test('valor por extenso', () => {
  assert.equal(extenso(0), 'Zero reais');
  assert.equal(extenso(1), 'Um real');
  assert.equal(extenso(100), 'Cem reais');
  assert.equal(extenso(101), 'Cento e um reais');
  assert.equal(extenso(205), 'Duzentos e cinco reais');
  assert.equal(extenso(1001.5), 'Mil e um reais e cinquenta centavos');
  assert.equal(extenso(1380.16), 'Mil, trezentos e oitenta reais e dezesseis centavos');
  assert.equal(extenso(2000000), 'Dois milhões de reais');
  assert.equal(extenso(0.01), 'Um centavo');
  assert.equal(extenso(19.99), 'Dezenove reais e noventa e nove centavos');
});

test('datas', () => {
  assert.equal(somaDias('2026-12-20', 15), '2027-01-04');
  assert.equal(dataBR('2026-12-13'), '13/12/2026');
});

test('CRC16 do exemplo oficial do Banco Central', () => {
  const semCrc = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
  assert.equal(crc16(semCrc), '1D3D');
});

test('normalização da chave Pix', () => {
  assert.equal(chavePix('123.456.789-09', 'doc'), '12345678909');
  assert.equal(chavePix('(11) 98765-4321', 'tel'), '+5511987654321');
  assert.equal(chavePix('Pix@Empresa.com', 'email'), 'pix@empresa.com');
  assert.equal(chavePix('', 'doc'), '');
});

test('payload Pix completo e válido', () => {
  const p = pixPayload({ chave: 'pix@empresa.com', nome: 'João da Silva', cidade: 'São Paulo', valor: 1380.16, txid: 'ORC001' });
  assert.ok(p.startsWith('000201'));
  assert.ok(p.includes('0014br.gov.bcb.pix0115pix@empresa.com'));
  assert.ok(p.includes('54071380.16'));
  assert.ok(p.includes('5913Joao da Silva'));
  assert.ok(p.includes('6009Sao Paulo'));
  assert.equal(p.slice(-4), crc16(p.slice(0, -4)));
  assert.equal(pixPayload({ chave: '' }), '');
});

test('semAcento remove acentos e símbolos', () => {
  assert.equal(semAcento('Ação & Cia.'), 'Acao  Cia');
});

const orc = (status, total, extra = {}) => ({ status, data: '2026-12-01', validade: 10, itens: [{ q: 1, v: total }], ...extra });

test('enviado fora da validade aparece como vencido', () => {
  assert.equal(situacao(orc('Enviado', 1), '2026-12-11'), 'Enviado');
  assert.equal(situacao(orc('Enviado', 1), '2026-12-12'), 'Vencido');
  assert.equal(situacao(orc('Aprovado', 1), '2026-12-31'), 'Aprovado');
  assert.equal(situacao(orc('Enviado', 1, { validade: 0 }), '2027-12-31'), 'Enviado');
});

test('saldo desconta os recibos e zera quando está pago', () => {
  const o = orc('Aprovado', 0.3, { recibos: [{ valor: 0.1 }] });
  assert.equal(recebido(o), 0.1);
  assert.equal(saldo(o), 0.2);
  assert.equal(saldo(orc('Pago', 100)), 0);
  assert.equal(saldo(orc('Enviado', 100)), 100);
});

test('resumo do mês soma orçado, recebido, a receber e aprovação', () => {
  const r = resumo([
    orc('Aprovado', 100, { recibos: [{ valor: 40, data: '2026-12-05' }] }),
    orc('Pago', 50), orc('Recusado', 10), orc('Rascunho', 5),
    orc('Pago', 70, { data: '2026-11-20', recibos: [{ valor: 70, data: '2026-12-02' }] })
  ], '2026-12-14');
  assert.deepEqual(r, { orcado: 165, recebido: 160, aReceber: 60, taxa: 75 });
  assert.equal(resumo([], '2026-12-14').taxa, null);
});
