# Bordak

Site em português do Brasil para apresentar a conferência de fretes de importação. O embarque EX-01 é fictício. A conta separa valores faturados, valores previstos, diferenças a conferir e crédito comprovado.

## Acesso local

[Abrir a Bordak](http://localhost:4321/) · [Explorar o exemplo](http://localhost:4321/exemplo)

Esses links funcionam no computador em que o serviço Node.js está ativo. No iPhone, localhost aponta para o próprio telefone. Para compartilhar a página com avaliadores, use o endereço HTTPS da publicação ou o QR Code correspondente. Mantenha o serviço pessoal restrito ao Mac. O agente do macOS inicia o serviço ao entrar na sessão do usuário.

## Site público

A versão pública usa hospedagem estática HTTPS independente deste computador. Não exige login. O diagnóstico gera um roteiro em TXT no navegador. Formulários locais, coleta de eventos, recibos, inscrições e arquivos de dados ficam fora da publicação.

Com as dependências instaladas, execute `npm run build:web`. O Node.js compila o Astro, remove destinos exclusivos do Mac e valida o HTML, o CSS, os recursos e as referências internas de `dist-web/`. Por padrão, o pacote usa caminhos relativos à origem, sem domínio fixo e sem indexação. Para uma publicação indexável, defina `PUBLIC_SITE_URL` com a origem HTTPS autorizada, sem caminho nem barra final, ao executar o build. Isso configura os links canônicos, o compartilhamento e o sitemap. O build pessoal continua em `dist/`.

Para atualizar, revise as alterações, execute os testes, confira o conteúdo de `dist-web/` e publique apenas o conteúdo dessa pasta na raiz do mesmo site pelo Sites. O envio ao GitHub não troca a versão hospedada. Para reverter, publique a versão salva anterior. Verifique a página inicial, os filtros, o exemplo, o download do roteiro e a busca em sessão sem autenticação.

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
npm run test:avaliacao
npm audit
```

- A suíte de navegador requer a porta local 4687 livre. Abrange os três motores, navegação e busca, teclado, ampliação do texto, envio com e sem JavaScript, versão do aviso, consentimento, acessibilidade automatizada e integridade dos links.
- O ensaio de avaliação coleta os arquivos da página inicial e do caso EX-01 em WebKit móvel e Chromium desktop. Depois reproduz essas leituras com 100 clientes HTTP simultâneos, 70 com a sequência móvel e 30 com a de desktop. Cada cliente usa cache próprio e uma conexão por vez. O ensaio compara os conteúdos recebidos com o build. Ele mede o servidor Node isolado no Mac. A medição do site público é separada.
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

## Serviço pessoal no macOS

Use Node.js 24.14 ou superior. Com a sessão gráfica aberta, execute os comandos abaixo no repositório para instalar ou atualizar o site local. A porta 4321 deve estar livre ou pertencer à instalação anterior da Bordak.

```sh
npm ci
npm run check
npm run build
npm run test:markup
npm test
npm run test:e2e
npm run test:budgets
npm run local:install
npm run local:status
```

O instalador copia o build, o servidor e o catálogo de formulários para uma versão privada em `.local-releases/`. O serviço usa Node.js diretamente, em `127.0.0.1:4321`. Compilar ou editar o site não troca a versão ativa. A instalação usa o LaunchAgent pessoal `com.bordak.local`, inicia no login e reinicia após o processo terminar. O Mac precisa estar ligado, acordado e com a sessão iniciada. Uma reinicialização do processo pode interromper o acesso por alguns segundos.

O comando de status verifica o registro, o processo, a prontidão e a correspondência do HTML inicial com a versão instalada. Consulte também [prontidão](http://localhost:4321/health/ready). Se necessário, consulte o estado local com `launchctl print gui/$(id -u)/com.bordak.local`. A instalação restaura a configuração anterior se a nova versão não responder à verificação de conteúdo. Para recuar a uma versão compatível, recompile a revisão desejada e reinstale. Use `npm run local:remove` para descarregar o agente e remover o início automático. Os dados privados e as cópias instaladas ficam preservados. Para usar um servidor manual simultâneo, escolha outra porta e um diretório de dados isolado.

## Preço e demonstração

A proposta comercial é em dólares americanos, sob consulta. Ela combina plataforma e volume, sem percentual sobre economias. Nenhum preço foi predefinido. A ferramenta opcional de câmbio do simulador preserva a unidade e a data informadas pelo visitante e calcula o equivalente em reais somente para o estudo de retorno. A fatura fictícia EX-01, a taxa de câmbio contratual daquele exemplo e os cenários do simulador são independentes da proposta.

A biblioteca inclui filtros de artigos e guias, busca local e leituras relacionadas. O exemplo oferece três cenários, explicação por cobrança, minuta e exportação. Os testes percorrem os caminhos diretos, os controles ampliados, a integridade de rotas, o acesso pelo teclado e os cálculos. A validação de marcação cobre as páginas geradas e os estilos em CSS e Astro.
