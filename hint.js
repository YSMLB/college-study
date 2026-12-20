const tip = document.createElement('dialog');
tip.className = 'tip';
tip.setAttribute('aria-labelledby', 'tip-title');
tip.setAttribute('aria-describedby', 'tip-body');
tip.innerHTML = `<form method="dialog">
  <div class="tip-head"><strong id="tip-title">Подсказка</strong>
    <button aria-label="Закрыть" class="cross">×</button></div>
  <p id="tip-body"></p>
  <button class="accept">Вернуться к вопросу</button>
</form>`;
document.body.append(tip);
tip.addEventListener('click', event => {
  if (event.target === tip) tip.close();
});
function showHint(message) {
  tip.querySelector('#tip-body').textContent = message;
  tip.showModal();
}
for (const ticket of document.querySelectorAll('details.ticket')) {
  const row = document.createElement('div');
  row.className = 'ticket-row';
  const button = document.createElement('button');
  button.className = 'clue';
  button.textContent = 'Подсказка';
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => showHint(ticket.dataset.hint);
  ticket.before(row);
  row.append(ticket, button);
  if ('#' + ticket.id === location.hash) ticket.scrollIntoView();
}
