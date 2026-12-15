# Bordak

Site em português do Brasil para apresentar a conferência de fretes de importação. O embarque EX-01 é fictício. A conta separa valores faturados, valores previstos, diferenças a conferir e crédito comprovado.

## Executar no computador

Use uma versão compatível de Node.js a partir de 24.14 e npm. A instalação foi verificada com Node.js 26.0.0. Na raiz do projeto, execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm start
```

Abra [a página inicial](http://localhost:4321), [o exemplo](http://localhost:4321/exemplo) ou [o simulador](http://localhost:4321/simulador). A variável `PORT` altera a porta do servidor. Use `Ctrl+C` para encerrá-lo. A opção `npm run dev` serve para editar as páginas Astro. Para testar o registro de pedidos e as preferências, use o build com `npm start`.

**Use somente dados fictícios.** O servidor escuta em 127.0.0.1 e recebe formulários nesta máquina. Credenciais, envio de e-mails, CRM, agenda e provedores de métricas externos ficam fora dessa instalação. A inscrição editorial não é oferecida ao público enquanto não houver entrega de mensagens. O rodapé leva diretamente à biblioteca.

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| `src/pages` e `src/layouts` | Documentos HTML, rotas, metadados e páginas de erro |
| `src/components`, `src/content` e `src/styles` | Navegação, fluxograma, carrossel, responsividade, movimentos e impressão |
| `src/finance` | Cenários do EX-01, cálculo de retorno e apresentação em reais |
| `src/editorial` | Biblioteca, filtros, artigo, busca e índice local sob demanda |
| `src/commercial` | Formulários, consentimento e eventos com campos permitidos |
| `server` | HTTP, contratos, persistência, fila e interfaces de integração |
| `public` e `scripts` | Ilustrações, fotos, fontes, ícones e ferramentas de medição |
| `tests` | Testes de lógica, HTTP, persistência e experiência no navegador |

O build estático gera `dist/`. Os módulos TypeScript aprimoram o HTML. A busca mantém o texto digitado no navegador. O simulador trabalha com inteiros e razões até a exibição. Ele não transmite valores. O exemplo tem leitura imprimível e ligações diretas para cada rubrica.

## Conferência reproduzível

Depois de gerar o build, instale uma vez os navegadores compatíveis na máquina de testes. Os testes usam bases isoladas.

```sh
npx playwright install chromium firefox webkit
npm test
npm run test:e2e
npm run test:budgets
npm audit
```

- A suíte de navegador requer a porta local 4687 livre. Abrange os três motores, navegação e busca, teclado, ampliação do texto, envio com e sem JavaScript, versão do aviso, consentimento, acessibilidade automatizada e integridade dos links.
- O controle de tamanho testa 390 e 1440 px. Agrupa corpos de resposta sem cabeçalhos em bytes. Registra Brotli, gzip e o corpo sem compressão. O teste falha se um limite de transferência comprimida for excedido. A jornada inclui as imagens restantes e a busca na barra em tela larga.
- Com o servidor local ativo, execute `npm run test:lighthouse` em outro terminal. São cinco navegações frias por combinação de página e dispositivo. O resultado fica em `.lighthouseci/`. O site local solicita que mecanismos de busca não o indexem.
- `npm run art:build` recompõe os desenhos isométricos. Preserve os avisos de licença de [Inter](public/fonts/inter-OFL.txt), [Plus Jakarta Sans](public/fonts/plus-jakarta-sans-OFL.txt) e [Lucide](public/lucide-LICENSE.txt).
- `node server/openapi.mjs` imprime o contrato da API. Os endpoints de saúde são `/health/live` e `/health/ready`.

## Dados e operação

A base SQLite e sua chave local ficam em `.local/`, separadas dos arquivos públicos. O processo valida a origem, limita o volume e a frequência das solicitações e recusa campos desconhecidos. O registro do pedido, o recibo e as intenções de entrega são gravados em uma transação. Uma confirmação local não comprova que houve contato, análise ou reserva.

A medição opcional exige aceite. As preferências podem ser alteradas pelo rodapé. Consulte `/privacidade` para os prazos e a finalidade dos registros. Não publique a base, as chaves, respostas de formulários ou saídas de diagnóstico. A proteção local não impede que alguém com acesso ao mesmo usuário do sistema leia os arquivos privados.

Para preservar uma instalação, encerre o servidor antes de fazer uma cópia protegida do diretório de dados. Guarde a chave separada do banco e controle o acesso a ambos. Para recuperar, restaure uma cópia em ambiente isolado, valide a compatibilidade do esquema e confira a prontidão e os registros autorizados antes de retomar o uso. A perda da chave impede a leitura dos campos cifrados. Uma reversão do frontend deve partir do commit anterior compatível, com instalação limpa, build e testes. Preserve a base original durante a conferência.

## Publicação

A configuração padrão é local. Somente defina `PUBLIC_SITE_URL` durante o build com uma origem HTTPS institucional autorizada. O valor habilita as referências canônicas e o mapa de páginas indexáveis. Isso não torna o serviço local apto a receber tráfego externo.

O recebimento de dados reais depende da identificação do controlador, de um canal de atendimento, de regras de retenção e de aprovação institucional. A distribuição pública também requer TLS, validação da origem de produção, cookies seguros, armazenamento e chaves gerenciados, permissões separadas, monitoramento e recuperação verificada. Os adaptadores de entrega precisam ser homologados com os respectivos provedores antes de ativar a fila.
