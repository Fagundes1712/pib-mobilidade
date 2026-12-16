/** Links permanentes já usados na página inicial, nos artigos e na busca. */
const ids = ['frete', 'primeira', 'movimentacao', 'demurrage', 'detention'];
export function readFragment(hash: string) {
  const id = hash.slice(1);
  const missing = id === 'sem-recibo';
  const line = ids.indexOf(missing || id === 'diarias' ? 'detention' : id);
  const view = ['diagnostico', 'execucao', 'relatorio', 'historico'].indexOf(id);
  return {
    line,
    missing,
    view: id === 'evidencias' ? 2 : Math.max(0, view),
    initialModal: id === 'fontes' ? 'origin' : id === 'simulacao' ? 'scenario' : '',
  };
}
export function linkFragment(view: number, line: number, receipt: boolean) {
  const key = view
    ? ['', 'execucao', 'relatorio', 'historico'][view]
    : line === 4 && !receipt
      ? 'sem-recibo'
      : ids[line];
  if (key) history.replaceState(history.state, '', '#' + key);
}
export function enableSiteSearch() {
  const dialog = document.querySelector<HTMLDialogElement>('#pesquisa')!;
  document.querySelector('.search-open')!.addEventListener('click', (event) => {
    const input = dialog.querySelector<HTMLInputElement>('#busca-desktop');
    if (!input || input.form?.hidden) return;
    event.preventDefault();
    dialog.showModal();
    input.focus();
  });
  document.querySelector('#search-close')!.addEventListener('click', () => dialog.close());
}
