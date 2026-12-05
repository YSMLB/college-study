const sources = {
  oaip: { url: "oaip.html", selector: "#oa-bank > details", size: 60 },
  mdk: { url: "mdk.html", selector: "#mdk-bank > details", size: 30 },
};

const form = document.querySelector("form");
const subject = document.querySelector("#subject");
const draw = document.querySelector("#draw");
const status = document.querySelector("#status");
const card = document.querySelector("#card");
const question = document.querySelector("#question");
const reveal = document.querySelector("#reveal");
const answer = document.querySelector("#answer");
const answerTitle = document.querySelector("#answer-title");
const answerBody = document.querySelector("#answer-body");
const banks = new Map();
let current;

async function loadBank(key) {
  if (banks.has(key)) return banks.get(key);
  const { url, selector, size } = sources[key];
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load question bank");
  const source = new DOMParser().parseFromString(await response.text(), "text/html");
  const entries = Array.from(source.querySelectorAll(selector), (item) => ({
    question: item.querySelector("summary")?.textContent.trim(),
    answer: Array.from(item.querySelectorAll(":scope > p"), (paragraph) => ({
      text: paragraph.textContent.trim(),
      link: paragraph.querySelector('a[href^="#"]')?.getAttribute("href"),
    })),
  }));
  if (entries.length !== size || entries.some((entry) => !entry.question || !entry.answer[0]?.text)) {
    throw new Error("Incomplete question bank");
  }
  const bank = { entries, remaining: [], last: null };
  banks.set(key, bank);
  return bank;
}

function resetCard() {
  current = undefined;
  card.hidden = true;
  answer.hidden = true;
  answerBody.replaceChildren();
  reveal.hidden = false;
  reveal.setAttribute("aria-expanded", "false");
}

subject.addEventListener("change", () => {
  resetCard();
  status.textContent = "";
  draw.textContent = "Получить вопрос";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (draw.disabled) return;
  const key = subject.value;
  resetCard();
  subject.disabled = draw.disabled = true;
  status.textContent = "Загружаю вопросы…";
  try {
    const bank = await loadBank(key);
    if (!bank.remaining.length) bank.remaining = bank.entries.slice();
    const choices = bank.remaining.length === bank.entries.length && bank.last
      ? bank.remaining.filter((entry) => entry !== bank.last)
      : bank.remaining;
    current = choices[Math.floor(Math.random() * choices.length)];
    bank.remaining.splice(bank.remaining.indexOf(current), 1);
    bank.last = current;
    question.textContent = current.question;
    card.hidden = false;
    status.textContent = "";
    draw.textContent = "Следующий вопрос";
    question.focus();
  } catch {
    status.textContent = "Не удалось загрузить вопросы. Попробуй ещё раз.";
    draw.textContent = "Повторить";
  } finally {
    subject.disabled = draw.disabled = false;
  }
});

reveal.addEventListener("click", () => {
  if (!current) return;
  for (const { text, link } of current.answer) {
    const paragraph = document.createElement("p");
    if (link) {
      const target = document.createElement("a");
      target.href = sources[subject.value].url + link;
      target.textContent = text;
      paragraph.append(target);
    } else {
      paragraph.textContent = text;
    }
    answerBody.append(paragraph);
  }
  answer.hidden = false;
  reveal.setAttribute("aria-expanded", "true");
  answerTitle.focus();
  reveal.hidden = true;
});
