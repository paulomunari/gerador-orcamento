<img src="logo.svg" alt="" width="64" height="64">

# Gerador de Orçamento

Crie orçamentos profissionais em PDF, com QR Code Pix, direto no navegador. Grátis e sem cadastro.

**Acesse:** https://paulomunari.com.br/gerador-orcamento/

![Gerador de Orçamento no computador](docs/screenshot.png)

<p align="center">
  <img src="docs/screenshot-celular.png" alt="Edição no celular" width="260">
  <img src="docs/screenshot-celular-doc.png" alt="Visualização no celular" width="260">
  <img src="docs/screenshot-celular-recibo.png" alt="Recibo no celular" width="260">
</p>

![Histórico com resumo do mês e filtro por situação](docs/screenshot-historico.png)

## Recursos

- Orçamento em PDF com logo, itens, desconto (R$ ou %), frete e total por extenso
- QR Code Pix e Pix copia e cola com o valor do orçamento
- Envio do resumo pelo WhatsApp
- Recibo em PDF a partir do orçamento, do valor total ou de uma parte, com cálculo do saldo
- Situação com cores (rascunho, enviado, vencido, aprovado, pago, recusado)
- Histórico com busca, filtro por situação e resumo do mês (orçado, recebido, a receber e taxa de aprovação)
- Sugestão de clientes e itens já usados, com o último preço
- Catálogo de itens, detalhe por item e reordenação arrastando
- Validação de CPF/CNPJ, atalhos de teclado e tutorial de primeira visita
- Modelos por profissão: [eletricista](https://paulomunari.com.br/gerador-orcamento/eletricista/), [encanador](https://paulomunari.com.br/gerador-orcamento/encanador/), [pintor](https://paulomunari.com.br/gerador-orcamento/pintor/), [pedreiro](https://paulomunari.com.br/gerador-orcamento/pedreiro/), [marceneiro](https://paulomunari.com.br/gerador-orcamento/marceneiro/) e [diarista](https://paulomunari.com.br/gerador-orcamento/diarista/)
- Máscaras de CPF/CNPJ e telefone, valores no padrão brasileiro
- Tema claro e escuro, cor do documento personalizável
- Funciona no celular, com abas de edição e visualização
- Instalável como app e funciona sem internet
- Dados salvos só no navegador, com backup em arquivo
- Ajuda no botão "?", com novidades, onde ficam os dados e como relatar um problema

## Desenvolvimento

Site estático, sem etapa de build. Para rodar localmente, sirva a pasta (por exemplo `python -m http.server`).

- `npm test`: testes das máscaras, cálculos, recebimentos, valor por extenso e código Pix
- `npm run paginas`: regenera as páginas por profissão e o `sitemap.xml` a partir do `index.html`
- Ao publicar mudanças, aumente a versão em `sw.js` para os aparelhos baixarem a nova

## Licença

[PolyForm Internal Use 1.0.0](LICENSE): qualquer pessoa ou empresa pode usar e modificar, inclusive no trabalho. Não é permitido vender nem redistribuir cópias, originais ou modificadas. Sem garantia: o autor não responde por danos causados pelo uso. Resumo nos [termos de uso](https://paulomunari.com.br/termos/).

## Créditos

QR Code gerado com [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), de Kazuhiko Arase.
