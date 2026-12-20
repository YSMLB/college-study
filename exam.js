const $ = selector => document.querySelector(selector);
const subjects = {oaip: 60, mdk: 30};
const tabs = document.querySelectorAll('.tabs button');
const exclude = $('#exclude');
const banks = new Map();
const storageKey = 'oral-exam-v2';
let saved;
try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
let key = Object.hasOwn(subjects, saved?.key) ? saved.key : 'oaip';
exclude.checked = saved?.exclude !== false;
const answered = Object.fromEntries(Object.keys(subjects).map(k =>
  [k, new Set((saved?.[k] || []).filter(i => Number.isInteger(i) && i >= 0 && i < subjects[k]))]));
let current, request = 0;

// The controls use inclusive ticket numbers. Bank entries and saved answers use zero-based indices.
function validRange(from, to, max) {
  return Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= to && to <= max;
}
const ranges = Object.fromEntries(Object.entries(subjects).map(([subject, max]) => {
  const range = saved?.ranges?.[subject];
  return [subject, validRange(range?.from, range?.to, max) ? range : {from: 1, to: max}];
}));

function inRange(index) {
  const { from, to } = ranges[key];
  return index >= from - 1 && index < to;
}

function progress() {
  const { from, to } = ranges[key];
  const count = [...answered[key]].filter(inRange).length;
  const total = to - from + 1;
  $('#bounds').textContent = from === to ? '№ ' + from : from + '–' + to;
  $('#count').textContent = 'Пройдено ' + count + ' из ' + total;
  $('#left').textContent = 'Осталось ' + (total - count);
  $('#fill').style.width = 100 * count / total + '%';
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      key, ranges, exclude: exclude.checked, mdk: [...answered.mdk], oaip: [...answered.oaip]
    }));
  } catch {
    $('footer').textContent = 'Хранилище вкладки недоступно. Прогресс сохранится только до обновления страницы.';
  }
}

async function loadBank(subject) {
  if (banks.has(subject)) return;
  const url = subject + '.html';
  const response = await fetch(url, {cache:'no-cache'});
  if (!response.ok) throw Error();
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const bank = Array.from(doc.querySelectorAll('details.ticket'), (item, index) => ({
    index,
    title: item.querySelector('summary').textContent.replace(/^(Вопрос )?\d+\.\s*/, ''),
    hint: item.dataset.hint,
    answer: Array.from(item.querySelectorAll('.oral > p'), p => ({
      example: p.classList.contains('worked'),
      text: p.classList.contains('worked') ? p.textContent.replace(/^Пример /, '').trim() : p.textContent.trim()
    })),
    lesson: url + item.querySelector('a').getAttribute('href')
  }));
  if (bank.length !== subjects[subject] || bank.some(q => !q.hint || !q.title || !q.answer.length || q.answer.some(part => !part.text))) throw Error();
  banks.set(subject, bank);
}

function animate(el) {
  el.classList.remove('appear');
  void el.offsetWidth;
  el.classList.add('appear');
}

function pool() {
  return banks.get(key).filter(q => inRange(q.index) && (!exclude.checked || !answered[key].has(q.index)));
}

function actions() {
  $('#skip').hidden = pool().length <= 1;
  $('#next').textContent = pool().length ? 'Следующий вопрос →' : 'Завершить круг →';
}

function draw(focus = true) {
  const options = pool();
  $('#done').hidden = !!options.length;
  $('#card').hidden = !options.length;
  if (!options.length) {
    current = null;
    animate($('#done'));
    if (focus) $('#done h2').focus();
    return;
  }
  const choices = options.length > 1 ? options.filter(q => q !== current) : options;
  current = choices[Math.floor(Math.random() * choices.length)];
  $('#number').textContent = 'Билет № ' + (current.index + 1);
  $('#question').textContent = current.title;
  $('#hint').hidden = $('#prompt').hidden = false;
  $('#answer').hidden = true;
  $('#text').textContent = '';
  actions();
  animate($('#card'));
  if (focus) $('#question').focus();
}

async function select(subject) {
  const id = ++request;
  key = subject;
  current = null;
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.key === key);
  progress();
  $('#card').hidden = $('#done').hidden = $('#retry').hidden = true;
  $('#status').textContent = 'Загружаю вопросы…';
  try {
    await loadBank(subject);
    if (request !== id) return;
    $('#status').textContent = '';
    draw(false);
  } catch {
    if (request !== id) return;
    $('#status').textContent = 'Не удалось загрузить учебник. Проверь подключение.';
    $('#retry').hidden = false;
  }
}

for (const tab of tabs) tab.onclick = () => {
  if (tab.dataset.key !== key) select(tab.dataset.key);
};
$('#retry').onclick = () => select(key);
$('#hint').onclick = () => showHint(current.hint);
$('#skip').onclick = $('#next').onclick = () => draw();
$('#reveal').onclick = () => {
  answered[key].add(current.index);
  progress();
  actions();
  $('#hint').hidden = $('#prompt').hidden = true;
  $('#text').replaceChildren(...current.answer.map(part => {
    const paragraph = document.createElement('p');
    if (part.example) {
      paragraph.className = 'worked';
      const label = document.createElement('b');
      label.textContent = 'Пример';
      paragraph.append(label);
    }
    paragraph.append(part.text);
    return paragraph;
  }));
  $('#lesson').href = current.lesson;
  $('#answer').hidden = false;
  animate($('#answer'));
  $('#answer h3').focus();
};
exclude.onchange = () => {
  progress();
  if (!banks.has(key)) return;
  if (!current || ($('#answer').hidden && exclude.checked && answered[key].has(current.index))) draw(false);
  else actions();
};

function restart() {
  for (const index of answered[key]) if (inRange(index)) answered[key].delete(index);
  progress();
  if (banks.has(key)) draw();
  else select(key);
}
$('#again').onclick = restart;
$('#reset').onclick = () => {
  if (![...answered[key]].some(inRange)) return restart();
  const subject = $('.tabs [aria-pressed=true]').textContent;
  $('#warning').textContent = subject + ' · ' + $('#bounds').textContent +
    '. Прогресс сбросится только для выбранных вопросов.';
  $('#confirm').returnValue = '';
  $('#confirm').showModal();
};
$('#confirm').onclose = () => {
  if ($('#confirm').returnValue === 'ok') restart();
};

const rangeDialog = $('#range-dialog');
const rangeFields = ['from', 'to'].map(id => ({
  number: $('#' + id), slider: $('#' + id + '-slider')
}));

function previewRange() {
  const [from, to] = rangeFields.map(field => field.number.valueAsNumber);
  const max = subjects[key];
  const valid = validRange(from, to, max);
  $('#apply-range').disabled = !valid;
  $('#quantity').classList.toggle('error', !valid);
  $('#quantity').textContent = valid ? 'Выбрано ' + (to - from + 1) + ' из ' + max :
    validRange(to, from, max) ? '«От» больше «До»' : 'Введи целые числа от 1 до ' + max;
}

function setFields(from, to) {
  rangeFields.forEach(({number, slider}, i) => {
    number.max = slider.max = subjects[key];
    number.value = slider.value = i === 0 ? from : to;
  });
  previewRange();
}

for (const { number, slider } of rangeFields) {
  number.oninput = () => {
    if (number.validity.valid) slider.value = number.value;
    previewRange();
  };
  slider.oninput = () => {
    number.value = slider.value;
    previewRange();
  };
}
$('#choose').onclick = () => {
  const {from, to} = ranges[key];
  setFields(from, to);
  $('#limits').textContent = $('.tabs [aria-pressed=true]').textContent +
    ' · от 1 до ' + subjects[key] + ' включительно';
  rangeDialog.showModal();
};
$('#all').onclick = () => setFields(1, subjects[key]);
$('#cancel-range').onclick = () => rangeDialog.close();
$('#range-form').onsubmit = event => {
  event.preventDefault();
  const [from, to] = rangeFields.map(field => field.number.valueAsNumber);
  if (!validRange(from, to, subjects[key])) return;
  rangeDialog.close();
  if (from === ranges[key].from && to === ranges[key].to) return;
  ranges[key] = {from, to};
  progress();
  if (banks.has(key)) draw(false);
};
select(key);
