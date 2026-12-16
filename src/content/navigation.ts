import {
  Ship,
  Container,
  CalendarClock,
  Receipt,
  Calculator,
  ScanText,
  Sigma,
  UserCheck,
  MessagesSquare,
  ClipboardCheck,
  Cable,
  ChartColumn,
  Truck,
  ShoppingBag,
  Route,
  Newspaper,
  BookOpen,
  FileSearch,
  CircleQuestionMark,
  Building,
  LockKeyhole,
  Eye,
  Mail,
} from '@lucide/astro';

const icons = [
  Ship,
  Container,
  CalendarClock,
  Receipt,
  Calculator,
  ScanText,
  Sigma,
  UserCheck,
  MessagesSquare,
  ClipboardCheck,
  Cable,
  ChartColumn,
  Truck,
  ShoppingBag,
  Route,
  Newspaper,
  BookOpen,
  FileSearch,
  CircleQuestionMark,
  Building,
  LockKeyhole,
  Eye,
  Mail,
];

let iconIndex = 0;
export const families = [
  {
    name: 'Auditoria',
    items: [
      ['Frete internacional', 'Refaça a conta da tarifa negociada.', '/solucoes/auditoria-de-fretes'],
      ['Movimentação', 'Confira se o segundo serviço ocorreu.', '/exemplo#movimentacao'],
      ['Sobre-estadia', 'Reconstrua os dias cobráveis.', '/conteudos/demurrage-e-detention'],
      ['Custos de importação', 'Separe custo e diferença em aberto.', '/conteudos/custos-de-importacao'],
      ['Simular impacto', 'Calcule quanto teria de voltar.', '/simulador'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
  {
    name: 'Dados e IA',
    items: [
      ['Leitura documental', 'Localize a cláusula de origem.', '/metodo#fontes'],
      ['Conferência de valores', 'Aplique moeda, tarifa e quantidade.', '/metodo#regras'],
      ['Revisão humana', 'Decida o que ainda precisa de prova.', '/metodo#revisao'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
  {
    name: 'Serviços',
    items: [
      ['Diagnóstico', 'Veja como descrever a operação.', '/contato'],
      ['Piloto', 'Veja escopo e critérios de avaliação.', '/metodo#piloto'],
      ['Integrações', 'Entenda as condições de acesso.', '/metodo#integracoes'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
  {
    name: 'Equipes',
    items: [
      ['Finanças', 'Separe valor em análise de crédito.', '/solucoes/auditoria-de-fretes#financas'],
      ['Logística', 'Confira eventos e datas.', '/solucoes/auditoria-de-fretes#logistica'],
      ['Compras', 'Verifique vigências e adicionais.', '/solucoes/auditoria-de-fretes#compras'],
      ['Direção', 'Compare custo, cobertura e retorno.', '/solucoes/auditoria-de-fretes#direcao'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
  {
    name: 'Recursos',
    items: [
      ['Artigos', 'Leia análises sobre frete e tecnologia.', '/conteudos#tipo=artigo'],
      ['Guias', 'Confira cálculos passo a passo.', '/conteudos#tipo=guia'],
      ['Exemplo de auditoria', 'Explore cinco linhas de uma fatura.', '/exemplo'],
      ['Dúvidas frequentes', 'Prepare a primeira conversa.', '/metodo#duvidas'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
  {
    name: 'Empresa',
    items: [
      ['Sobre a empresa', 'Conheça o escopo do trabalho.', '/empresa'],
      ['Segurança e dados', 'Entenda o acesso a documentos.', '/seguranca'],
      ['Acessibilidade', 'Saiba como comunicar uma barreira.', '/acessibilidade'],
      ['Diagnóstico de fretes', 'Defina o escopo da análise.', '/contato'],
    ].map(([title, description, href]) => ({ title, description, href, icon: icons[iconIndex++] })),
  },
];
export const groups = [
  { name: 'Soluções', lists: families.slice(0, 2) },
  ...families.slice(2).map((list) => ({ name: list.name, lists: [list] })),
];
