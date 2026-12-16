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
      ' Os dois valores descrevem a mesma fatura. O primeiro valor corresponde às cobranças que merecem uma investigação. O segundo mostra quanto dinheiro já voltou ao caixa da empresa. A distinção importa já na primeira reunião de fechamento. Se o financeiro registrar como economia toda cobrança em revisão, um simples comprovante de serviço pode alterar a projeção de resultado. O que muda se o terminal comprovar que houve dois serviços?',
    ),
    p(
      'Para entender a diferença, acompanhe o ',
      link('embarque fictício EX-01', '/exemplo'),
      '. Um contêiner viaja de Xangai a Santos. A fatura reúne cinco linhas, todas apresentadas em reais depois da conversão do frete. Os valores, as regras e os registros foram criados para esta análise. O número do contêiner, CX-01, acompanha a carga. Ele permite procurar quais cobranças pertencem a essa viagem mesmo quando o prestador usa outro número para identificar o embarque.',
    ),
    p(
      'Comece pelos documentos. O contrato C1 define tarifa, moeda e dias livres. A fatura F1 informa o serviço cobrado. O registro E1 reúne os eventos do contêiner. Ligar cada linha aos três documentos ajuda a descobrir qual informação ainda falta. A referência da fatura sozinha diz pouco sobre a prestação do serviço. Ao localizar uma linha, anote também o trecho do contrato e o evento que sustentam o cálculo. Assim, outra pessoa pode repetir a conta.',
    ),
    p(
      'No ',
      link('frete marítimo', '/exemplo#frete'),
      ', a tarifa combinada foi de US$ 2.400. A fatura chegou com US$ 2.520. Para comparar os dois valores, aplicamos a taxa fictícia de R$ 5 por dólar prevista no próprio exemplo. Manter os dois valores em dólares até esse ponto deixa claro onde surge a diferença. São US$ 120 a mais na tarifa, mesmo antes de converter a cobrança para reais. A taxa não muda.',
    ),
    p(
      'A conta chega a R$ 12 mil previstos e R$ 12.600 cobrados. Antes de questionar os R$ 600, a equipe de compras procura um aditivo que pudesse valer para aquela rota na data do embarque. Se encontrar uma nova tabela, precisa verificar a vigência e a unidade de cobrança. Uma tarifa por viagem e outra por contêiner só produzem o mesmo total quando a viagem leva um único contêiner. É o caso desta viagem.',
    ),
    p(
      'As duas linhas seguintes chamam a atenção pelo valor idêntico. Cada uma cobra R$ 920 pela ',
      link('movimentação portuária', '/exemplo#movimentacao'),
      '. Há um único registro de serviço no material disponível. É preciso pedir o comprovante da segunda movimentação. O primeiro registro traz o código M01 e o horário de 9h20 do dia 1º de abril. Receber o mesmo arquivo com outro nome deixaria a segunda linha em aberto.',
    ),
    p(
      'A resposta pode mudar a conclusão. Se o terminal demonstrar que executou outro serviço coberto pelo acordo, os R$ 920 entram no custo previsto. O total a conferir cai para ' +
        reais(extra.flagged) +
        ', embora a fatura continue com o mesmo valor. É o que ocorre quando a equipe encontra a ordem OS-02 e a execução da movimentação M02 em 2 de abril. A documentação resolve a dúvida sem gerar um centavo de crédito.',
    ),
    p(
      'A quarta linha cobra duas diárias de R$ 350. Entre 1º e 4 de abril, o critério de contagem fictício reconhece três dias. Descontados os dois livres, resta uma diária. A segunda acrescenta R$ 350 à revisão. Para reproduzir a conta, marque no calendário os dias 1, 2 e 3. O dia 4 fica de fora porque a retirada encerra o período dentro do terminal. O dia cobrável é 3 de abril.',
    ),
    p(
      'Na última linha, a contagem começa na saída e termina na devolução. São quatro dias, dos quais três são livres. O valor calculado coincide com os R$ 250 cobrados. Os ',
      link('marcos de contagem', '/conteudos/demurrage-e-detention'),
      ' dependem do contrato aplicável. Nesta simulação, 4 de abril conta uma só vez. Ele abre o segundo período, que termina em 8 de abril, data que o recibo de devolução confirma.',
    ),
    p(
      'De volta à situação inicial, sem a ordem OS-02, a soma das cinco linhas chega a ' +
        reais(base.billed) +
        '. A aplicação das regras aos registros disponíveis sustenta ' +
        reais(base.expected) +
        '. A distância entre os dois valores corresponde às três parcelas de R$ 600, R$ 920 e R$ 350. Cada parcela tem um motivo diferente.',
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
        ' se mantém, mas a cobertura mudou. A fatura ainda soma R$ 15.390.',
    ),
    p(
      'Uma revisão completa acompanha a justificativa recebida, a conclusão da equipe e o documento que comprova eventual crédito. Se o fornecedor ajustar a fatura e emitir um comprovante para o mesmo ajuste, registre o benefício uma única vez.',
    ),
    p(
      'Para avaliar o retorno do projeto, considere apenas a despesa que a equipe consegue examinar. Estime a fração desse valor que pode exigir revisão e quanto dela pode virar crédito. Desconte os custos de implantação e operação no mesmo período. Repita a conta por fornecedor.',
    ),
    h2('Próximos passos'),
    p(link('Simular o impacto', '/simulador')),
    p(link('Solicitar diagnóstico', '/contato')),
  ],
  'do-alerta-ao-credito': [
    p(
      'A transportadora respondeu que vai rever a cobrança. O contas a pagar já pode encerrar a divergência? Antes de dar baixa, vale separar três fatos. O fornecedor recebeu a contestação, concordou com o ajuste ou já aplicou o crédito?',
    ),
    h2('Identifique a linha em discussão'),
    p(
      'No ', link('exemplo fictício EX-01', '/exemplo#movimentacao'),
      ', duas linhas cobram R$ 920 cada. A movimentação M01, de 1º de abril, explica a primeira. A segunda, F1.3, precisa de outro registro. Se a equipe pedir uma revisão da fatura inteira, quem recebe o pedido terá de descobrir qual lançamento está em dúvida.',
    ),
    p(
      'Um pedido mais preciso seria “Na fatura F1, a linha F1.3 cobra R$ 920 pelo contêiner CX-01. Já associamos o registro M01 à linha F1.2. Qual ordem autorizou a segunda movimentação e quando ocorreu o serviço?”',
    ),
    h2('O que muda com a resposta?'),
    {
      kind: 'table',
      caption: 'Desfechos alternativos para a mesma cobrança fictícia',
      headers: ['Resposta', 'Evidência a conferir', 'Resultado'],
      rows: [
        ['Outro serviço', 'Ordem OS-02 e execução M02', 'Custo justificado'],
        ['Correção antes do pagamento', 'Nova fatura sem a linha', 'Cobrança evitada'],
        ['Crédito após o pagamento', 'Abatimento aplicado em outra fatura', 'Valor recuperado'],
      ],
    },
    p(
      'No primeiro caminho, a equipe confere a ordem e a execução. O total da fatura continua em ', reais(base.billed),
      ' e a parcela em revisão cai para ', strong(reais(extra.flagged)),
      '. Esse é o cenário com o comprovante E1.d disponível no exemplo interativo. O crédito comprovado segue em ', reais(extra.confirmed), '.',
    ),
    p(
      'Os outros caminhos são hipóteses adicionais. Se a cobrança cair antes do pagamento, guarde a versão anterior e a corrigida. Se já houve pagamento, localize o crédito no extrato ou na fatura em que foi aplicado e vincule o lançamento à linha original.',
    ),
    h2('Conte o ajuste uma só vez'),
    p(
      'Imagine que o fornecedor aceite devolver R$ 920 e aplique R$ 600 em uma fatura e R$ 320 na seguinte. A promessa abre um saldo. O primeiro abatimento deixa R$ 320 em aberto. O segundo zera o saldo. Somar a promessa aos dois abatimentos duplicaria o resultado.',
    ),
    p(
      'Para reconstruir a decisão, guarde a linha contestada, o motivo, o responsável, as datas de cada resposta e os documentos de baixa. Veja também ',
      link('como separar custo e crédito no fechamento', '/conteudos/custos-de-importacao'), '.',
    ),
  ],
  'rateio-de-frete-por-produto': [
    p(
      'Duas mercadorias dividem o mesmo contêiner. A primeira pesa mais, a segunda ocupa mais espaço por quilo. Quanto do frete entra no custo de cada unidade? A resposta muda conforme o critério de rateio, mesmo quando a tarifa do transporte fica igual.',
    ),
    h2('Escolha a parcela a distribuir'),
    p(
      'O contrato fictício do ', link('embarque EX-01', '/exemplo#frete'),
      ' prevê US$ 2.400 de frete a R$ 5 por dólar. Vamos distribuir apenas os R$ 12.000 previstos. Os R$ 600 adicionais da fatura ficam em revisão. As movimentações e diárias também ficam de fora desta conta.',
    ),
    p(
      'Para explorar o rateio, suponha que a carga contenha 300 unidades do produto A e 200 do B. A lista de embalagem indica 6 m³ e 3.000 kg para A, contra 4 m³ e 1.000 kg para B. São números inventados para comparar os dois critérios.',
    ),
    {
      kind: 'table',
      caption: 'Distribuição dos mesmos R$ 12.000 entre dois produtos',
      headers: ['Critério', 'Produto A', 'Produto B', 'Total'],
      rows: [
        ['Volume', '60% · R$ 7.200', '40% · R$ 4.800', 'R$ 12.000'],
        ['Peso', '75% · R$ 9.000', '25% · R$ 3.000', 'R$ 12.000'],
      ],
    },
    h2('Compare o efeito por unidade'),
    p(
      'Pelo volume, A ocupa 6 dos 10 m³. Multiplicar R$ 12.000 por 60% resulta em R$ 7.200. Divida por 300 e o frete de A fica em R$ 24 por unidade. O de B também chega a R$ 24, pois os R$ 4.800 restantes se distribuem entre 200 unidades.',
    ),
    p(
      'Pelo peso, A responde por três quartos da carga. O custo unitário sobe para R$ 30 em A e cai para R$ 15 em B. O rateio desloca R$ 1.800 de B para A. A conta do transportador permanece idêntica.',
    ),
    h2('Como repetir o cálculo no fechamento'),
    p(
      'Confira com a controladoria qual base usar para cada serviço e guarde a versão da regra junto à lista de embalagem. Se o volume de um item faltar, sinalize a lacuna antes de dividir o total. Tratar uma medida ausente como zero repassaria a parcela daquele produto aos demais.',
    ),
    p(
      'Ao final, multiplique os custos unitários pelas quantidades e reconcilie a soma com o frete distribuído. Se a equipe confirmar os R$ 600 em revisão, registre a diferença separadamente e refaça o rateio com a mesma regra.',
    ),
  ],
  'ia-na-auditoria-de-fretes': [
    p(
      'Um operador recebe um comprovante de movimentação. No dia seguinte, chega um arquivo com outro nome e a mesma descrição. Há dois serviços ou duas cópias? Uma leitura automática pode reconhecer todos os campos e ainda atribuir o documento à linha errada.',
    ),
    h2('Do texto à evidência'),
    p(
      'Use como referência o ', link('embarque fictício EX-01', '/exemplo#movimentacao'),
      '. O terminal registrou o serviço M01, do contêiner CX-01, às 9h20 de 1º de abril. A linha F1.2 já usa esse registro. O nome do arquivo pode variar, mas o evento continua sendo o mesmo.',
    ),
    {
      kind: 'table',
      caption: 'Três perguntas para avaliar uma sugestão de vínculo',
      headers: ['Verificação', 'Dado observado', 'O que conferir'],
      rows: [
        ['Identidade', 'CX-01 e M01', 'O evento já explica outra cobrança?'],
        ['Condições', 'R$ 920 por movimentação', 'A cláusula C1 §2 estava em vigor?'],
        ['Autorização', 'Ordem de serviço', 'A ordem corresponde ao evento executado?'],
      ],
    },
    p(
      'Uma boa sugestão indica em que documento e trecho encontrou cada campo. Se o código estiver ilegível, a equipe precisa conseguir conferir o original. Preencher o código por semelhança com a linha anterior esconderia justamente a dúvida que exige revisão.',
    ),
    h2('Quando pedir intervenção humana'),
    p(
      'Se o segundo arquivo repetir M01, mantenha F1.3 em revisão. Se mostrar M02, procure a autorização OS-02 e a data de execução. Se o código apontar para outro contêiner, encaminhe o conflito a quem conhece a operação antes de propor qualquer ajuste.',
    ),
    p(
      'A permissão para ler documentos pode ser diferente da permissão para falar com o fornecedor ou alterar um pagamento. Num fluxo com aprovação humana, a IA prepara a comparação e um responsável decide se deve enviar o pedido de esclarecimento.',
    ),
    h2('Avalie a decisão completa'),
    p(
      'Monte uma amostra revisada com cópias, serviços legítimos de mesmo valor e documentos incompletos. Para cada caso, compare o vínculo sugerido, a evidência citada e a ação recomendada com a decisão da equipe. Conte em separado quantas cobranças válidas seriam contestadas e quantas duplicidades passariam despercebidas.',
    ),
    p(
      'Depois, altere apenas uma evidência por vez. No ', link('guia de conferência documental', '/conteudos/automacao-documental'),
      ', a chegada de E1.d muda a conclusão sem alterar a tarifa. Essa é uma forma de verificar se a recomendação acompanha o documento certo.',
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
