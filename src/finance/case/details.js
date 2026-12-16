import { archiveData, months, shortDay } from './route.js';
import { cash, btn, icon, documentTable } from './state.js';

function historyDetail(id) {
  const x = archiveData.find((v) => v.id === id);
  return `<div class="dochead"><span>${x.id} &nbsp;·&nbsp; ${x.invoiceId} &nbsp;·&nbsp; ${x.bl} &nbsp;·&nbsp; ${x.container}</span><span>${months[x.month]} de 2026</span></div>
 <h3>${x.applied ? cash(x.applied) + ' em abatimentos' : 'Fatura conforme'}</h3><p>Entrada em ${shortDay(x.start)}, retirada em ${shortDay(x.exit)} e devolução em ${shortDay(x.returned)}. Pagamento em ${shortDay(x.paid)}.</p>
 <div class="mathmini">${cash(x.invoice)} pagos − ${cash(x.applied)} abatidos = ${cash(x.expected)} devidos</div>
 <div class="pastitems">${x.rows.map((y) => `<div><div class="between"><b>${y.ref} · ${y.label}</b><b>${cash(y.delta)}</b></div><span>${y.formula}</span><small>${y.source}</small></div>`).join('')}</div>
 <div class="resolution">${icon('badge-check', 19)}<p>${x.applied ? 'A nota ' + x.creditId + ' reduziu uma fatura posterior em ' + cash(x.applied) + '. Registro de baixa ' + x.offsetId + ' em ' + shortDay(x.closed) + '.' : 'Caso encerrado em ' + shortDay(x.closed) + '. As cobranças conferem com as condições do contrato C1 e os eventos registrados.'}</p></div>
 <div class="modalactions"><small>Dados fictícios · Dias corridos · 40’ HC</small>${btn('close', 'Voltar ao histórico', 'black')}</div>`;
}
function methodDialog() {
  return `<h3>Doze faturas encerradas</h3><p>A amostra fictícia cobre o primeiro trimestre de 2026. Cada embarque tem um contêiner de 40’ HC, o mesmo trajeto, a mesma tabela C1 e câmbio contratual de R$ 5 por dólar. Abril fica fora dos totais.</p>
 ${documentTable({
   columns: ['Causa', 'Faturas', 'Abatido'],
   rows: [
     ['Tarifa de frete', '4', 'R$ 2.200'],
     ['Diária no terminal', '3', 'R$ 1.050'],
     ['Faturas distintas', '6', 'R$ 3.250'],
   ],
 })}
 <p>H-09 teve dois ajustes, mas conta uma vez entre as seis faturas. As 60 rubricas verificadas incluem 45 cobranças e 15 registros com valor zero.</p>
 <div class="resolution">${icon('scale', 19)}<p>O percentual mensal divide os abatimentos pelos pagamentos do mês de origem. A participação do frete divide R$ 2.200 por R$ 3.250. Os resultados desta amostra não estimam a economia de outras operações.</p></div>`;
}

export { historyDetail, methodDialog };
