import { audit, reais } from '../finance/example.ts';
import type { Guide } from './catalog.ts';

type Inline =
  string | { kind: 'strong' | 'english'; text: string } | { kind: 'link'; text: string; href: string };
type Block =
  | { kind: 'paragraph'; parts: Inline[] }
  | { kind: 'heading'; text: string }
  | { kind: 'table'; caption: string; headers: string[]; rows: string[][] };

const p = (...parts: Inline[]): Block => ({ kind: 'paragraph', parts });
const h2 = (text: string): Block => ({ kind: 'heading', text });
const link = (text: string, href: string): Inline => ({ kind: 'link', text, href });
const strong = (text: string): Inline => ({ kind: 'strong', text });
const english = (text: string): Inline => ({ kind: 'english', text });

const base = audit('base');
const extra = audit('extra');
const missing = audit('missing');

export const articles: Record<Guide['slug'], Block[]> = {
  'custos-de-importacao': [
    p(
      strong(reais(base.flagged) + ' em revisão. R$ 0 em crédito comprovado.'),
      ' Os dois valores descrevem a mesma fatura. Um orienta o trabalho de quem vai conferir os documentos. O outro informa quanto a equipe já pode apontar como recuperado neste exemplo.',
    ),
    p(
      'Para entender a diferença, acompanhe o ',
      link('embarque fictício EX-01', '/exemplo'),
      '. Um contêiner viaja de Xangai a Santos. A fatura reúne cinco linhas, todas apresentadas em reais depois da conversão do frete. Os valores, as regras e os registros foram criados para esta análise.',
    ),
    p(
      'Comece pelos documentos. O contrato C1 define tarifa, moeda e dias livres. A fatura F1 informa o serviço cobrado. O registro E1 reúne os eventos do contêiner. Ligar cada linha aos três documentos ajuda a descobrir qual informação ainda falta.',
    ),
    p(
      'No ',
      link('frete marítimo', '/exemplo#frete'),
      ', a tarifa combinada foi de US$ 2.400. A fatura chegou com US$ 2.520. Para comparar os dois valores, aplicamos a taxa fictícia de R$ 5 por dólar prevista no próprio exemplo.',
    ),
    p(
      'A conta chega a R$ 12 mil previstos e R$ 12.600 cobrados. Antes de questionar os R$ 600, a equipe de compras procura um aditivo que pudesse valer para aquela rota na data do embarque.',
    ),
    p(
      'As duas linhas seguintes chamam a atenção pelo valor idêntico. Cada uma cobra R$ 920 pela ',
      link('movimentação portuária', '/exemplo#movimentacao'),
      '. Há um único registro de serviço no material disponível. É preciso pedir o comprovante da segunda movimentação.',
    ),
    p(
      'A resposta pode mudar a conclusão. Se o terminal demonstrar que executou outro serviço coberto pelo acordo, os R$ 920 entram no custo previsto. O total a conferir cai para ' +
        reais(extra.flagged) +
        ', embora a fatura continue com o mesmo valor.',
    ),
    p(
      'A quarta linha cobra duas diárias de R$ 350. Entre 1º e 4 de abril, o critério de contagem fictício reconhece três dias. Descontados os dois livres, resta uma diária. A segunda acrescenta R$ 350 à revisão.',
    ),
    p(
      'Na última linha, a contagem começa na saída e termina na devolução. São quatro dias, dos quais três são livres. O valor calculado coincide com os R$ 250 cobrados. Os ',
      link('marcos de contagem', '/conteudos/demurrage-e-detention'),
      ' dependem do contrato aplicável.',
    ),
    h2('Quanto dessa diferença pode voltar?'),
    p(
      'Na situação inicial, a soma das cinco linhas chega a ' +
        reais(base.billed) +
        '. A aplicação das regras aos registros disponíveis sustenta ' +
        reais(base.expected) +
        '. A distância entre os dois valores corresponde às três parcelas de R$ 600, R$ 920 e R$ 350.',
    ),
    p(
      'Retire agora o recibo da devolução. Os ' +
        reais(missing.pending) +
        ' da última linha ficam sem base para comparação. Com quatro linhas comparáveis, o total cobrado passa a ' +
        reais(missing.billed) +
        ' e o previsto a ' +
        reais(missing.expected) +
        '. A diferença de ' +
        reais(missing.flagged) +
        ' se mantém, mas a cobertura mudou.',
    ),
    p(
      'Uma revisão completa acompanha a justificativa recebida, a conclusão da equipe e o documento que comprova eventual crédito. Se o fornecedor ajustar a fatura e emitir um comprovante para o mesmo ajuste, registre o benefício uma única vez.',
    ),
    p(
      'Para avaliar o retorno do projeto, considere apenas a despesa que a equipe consegue examinar. Estime a fração desse valor que pode exigir revisão e quanto dela pode virar crédito. Desconte os custos de implantação e operação no mesmo período.',
    ),
    p(
      'O ',
      link('simulador de impacto', '/simulador'),
      ' permite reduzir a parcela recuperada até que o resultado fique negativo. Experimente também reduzir a cobertura. Um único embarque fictício não permite estimar a frequência de diferenças para uma empresa inteira.',
    ),
    p(
      link('Solicitar diagnóstico', '/contato'),
      ' é uma forma de discutir qual rota analisar e quais documentos seriam necessários. Para a primeira conversa, descreva o processo de conferência. Guarde contratos e faturas para um canal de acesso acordado.',
    ),
  ],
  'demurrage-e-detention': [
    h2('O que muda quando falta o recibo de devolução?'),
    p(
      'Sem uma data final comprovada, parte do cálculo fica em aberto. No exemplo abaixo, R$ 250 saem da base de comparação até que a equipe encontre o recibo.',
    ),
    p(
      'No ',
      link('embarque fictício EX-01', '/exemplo'),
      ', o contrato C1 separa o tempo no terminal (',
      english('demurrage'),
      ') do período entre a retirada do contêiner e a devolução (',
      english('detention'),
      '). A contagem inclui o dia inicial e exclui o final. Os intervalos começam à meia-noite local e seguem dias corridos.',
    ),
    {
      kind: 'table',
      caption: 'Linha do tempo do contêiner no exemplo EX-01',
      headers: ['Registro', 'Período', 'Dias livres', 'Custo previsto'],
      rows: [
        ['E1.b · No terminal', '01/04 a 04/04', '2 de 3', '1 × R$ 350'],
        ['E1.c · Após a retirada', '04/04 a 08/04', '3 de 4', '1 × R$ 250'],
      ],
    },
    p(
      'O registro de retirada em 4 de abril cumpre duas funções. Ele encerra a primeira contagem e abre a segunda. Usar esse dia duas vezes mudaria a conta.',
    ),
    h2('Como conferir as duas diárias?'),
    p(
      'Na linha F1.4, a fatura cobra duas diárias de R$ 350. O intervalo no terminal soma três dias e a cláusula C1 §3 concede dois dias livres. Resta um dia cobrável. A equipe precisa explicar os outros R$ 350.',
    ),
    p(
      'Na linha F1.5, a cláusula C1 §4 prevê três dias livres fora do terminal. Com o recibo de 8 de abril, há quatro dias no total e uma diária a pagar. Sem esse recibo, a data final continua incerta.',
    ),
    {
      kind: 'table',
      caption: 'Efeito do comprovante E1.c na comparação da fatura',
      headers: ['Comprovante', 'Cobrado comparável', 'Previsto comparável', 'Em revisão'],
      rows: [
        ['Presente', reais(base.billed), reais(base.expected), reais(base.flagged)],
        ['Ausente', reais(missing.billed), reais(missing.expected), reais(missing.flagged)],
      ],
    },
    p(
      'A diferença permanece em ',
      strong(reais(missing.flagged)),
      '. Os ',
      reais(missing.pending),
      ' continuam faturados e aguardam comprovação. Excluir uma parcela da comparação não gera crédito.',
    ),
    h2('Que registros pedir ao terminal?'),
    p(
      'Procure os comprovantes da retirada e da devolução com o número do contêiner, a data, o horário e o local. Confira se a franquia é separada ou conjunta e quais eventos suspendem o prazo no contrato da sua operação.',
    ),
    p(
      'O cenário usa apenas as cláusulas e os eventos fictícios acima. Ao abrir a simulação, escolha “Simular comprovante ausente” para retirar o recibo e comparar os totais.',
    ),
    p(link('Ver o cálculo com e sem o comprovante', '/exemplo#diarias')),
  ],
  'automacao-documental': [
    p(
      'A fatura do exemplo traz duas cobranças de R$ 920. O terminal registrou uma movimentação. Antes de contestar a segunda, compare o contêiner, o horário, a descrição do serviço e a tarifa em vigor.',
    ),
    h2('Qual cláusula vale para o serviço?'),
    p(
      'No ',
      link('embarque fictício EX-01', '/exemplo'),
      ', a cláusula C1 §2 prevê R$ 920 por movimentação autorizada. A unidade de cobrança é o serviço executado. Assim, o mesmo contêiner pode gerar duas cobranças legítimas.',
    ),
    p(
      'Comece pela versão do contrato que valia na data do evento. Verifique se algum aditivo alterou a tarifa, a unidade ou a necessidade de autorização. Aplique tolerâncias apenas quando houver uma regra expressa.',
    ),
    {
      kind: 'table',
      caption: 'Conferência inicial do exemplo EX-01',
      headers: ['Linha da fatura', 'Valor', 'Evidência do terminal', 'Próximo passo'],
      rows: [
        ['F1.2', 'R$ 920', 'E1.a · Serviço em 01/04', 'Vincular ao registro'],
        ['F1.3', 'R$ 920', 'Falta o segundo registro', 'Pedir comprovante'],
      ],
    },
    h2('E se o terminal enviar outro comprovante?'),
    p(
      'Verifique se o documento descreve um serviço distinto. Uma cópia do registro E1.a com outro nome de arquivo continua comprovando apenas a primeira movimentação.',
    ),
    p(
      'Na alternativa do exemplo, o registro E1.d documenta um segundo serviço autorizado em 2 de abril. As duas linhas passam a ter evidência própria. O previsto sobe de ',
      reais(base.expected),
      ' para ',
      reais(extra.expected),
      ', enquanto o total faturado permanece em ',
      reais(extra.billed),
      '.',
    ),
    p(
      'O valor a conferir cai de ',
      reais(base.flagged),
      ' para ',
      strong(reais(extra.flagged)),
      '. A tarifa de frete e uma diária ainda precisam de explicação. Nenhum crédito foi comprovado.',
    ),
    h2('Como levar a revisão até o desfecho?'),
    p(
      'Uma leitura automatizada pode associar a linha à cláusula e indicar o documento ausente. Dentro das permissões acordadas, a rotina pode solicitar a evidência ao contato autorizado e acompanhar a resposta. Uma decisão fora desses limites segue para o responsável.',
    ),
    p(
      'Guarde a resposta junto às duas linhas e confirme o resultado no sistema financeiro. Se houver ajuste, vincule o comprovante à cobrança original para que o mesmo crédito seja contado uma única vez.',
    ),
    p(
      'Para repetir a comparação, escolha “Simular um segundo serviço” no exemplo e observe qual linha deixa de exigir revisão.',
    ),
    p(link('Ver a segunda movimentação', '/exemplo#movimentacao')),
  ],
};

export function readingTime(blocks: Block[]) {
  const text = blocks
    .map((block) => {
      if (block.kind === 'heading') return block.text;
      if (block.kind === 'table') return [block.caption, ...block.headers, ...block.rows.flat()].join(' ');
      return block.parts.map((item) => (typeof item === 'string' ? item : item.text)).join('');
    })
    .join(' ');
  return Math.ceil(text.trim().split(/\s+/u).length / 200);
}
