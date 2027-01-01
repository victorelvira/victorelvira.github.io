// Português C1: the pages, the exercise session and what the reader's browser remembers.
// Content lives in data/*.json, the rules in core.mjs. Every screen is an address after the #.
import './tips.js?v=0.3.0';
import { judge, grade, due, layers, words, shuffle } from './core.mjs?v=0.3.0';

const DATA_V = '0.3.0';
const BUILD_AT = '2027-01-01 21:55';
const KEY = 'portugues_c1';
const page = document.querySelector('#page');
const $ = (sel, root = document) => root.querySelector(sel);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// --- what the browser remembers ---------------------------------------------
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return { ex: s?.ex || {}, text: s?.text || {} }; }
  catch { return { ex: {}, text: {} }; }
}
let memory = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(memory)); return true; } catch { return false; } }
addEventListener('storage', e => { if (e.key === KEY) memory = load(); });

// --- content ------------------------------------------------------------------
const DATA = {};
const BANK = new Map();                         // exercise id -> exercise, with the unit it belongs to
async function fetchAll() {
  await Promise.all(['curso', 'gramatica', 'escrita', 'cultura', 'exames'].map(async name => {
    const r = await fetch(`portugues_c1/data/${name}.json?v=${DATA_V}`);
    if (!r.ok) throw new Error(name);
    DATA[name] = await r.json();
  }));
  DATA.plan = DATA.curso; DATA.curso = DATA.plan.units;   // the index of the course apart, its written units like any other list
  for (const section of ['curso', 'gramatica', 'cultura'])
    for (const unit of DATA[section])
      unit.ex = unit.ex.map((ex, i) => { const full = { ...ex, id: `${section}/${unit.id}/${i + 1}`, unit, section }; BANK.set(full.id, full); return full; });
}
const rightIn = unit => unit.ex.filter(x => memory.ex[x.id]?.b > 0).length;
const draftKey = (w, i) => `${w.id}/${i + 1}`;
const writtenIn = w => w.tasks.filter((_, i) => words(memory.text[draftKey(w, i)] || '') >= w.min).length;
const dueNow = () => due(memory.ex).filter(id => BANK.has(id));

// --- the tiles: each unit is an azulejo, painted layer by layer as it is learnt ---------
const MOTIFS = [
  ['M0 0H26A26 26 0 0 1 0 26Z', 'M50 46C34 38 34 20 50 8C66 20 66 38 50 46Z', 'M26 26L42 32L32 42Z', 'M8 8H16V16H8Z'],
  ['M0 0L30 0L0 30Z', 'M50 44L40 24L50 6L60 24Z', 'M22 22C36 22 42 30 44 44C30 42 22 36 22 22Z', 'M0 0H12L0 12Z'],
  ['M0 0H20V8A12 12 0 0 1 8 20H0Z', 'M50 46C40 40 28 30 34 16C42 18 48 24 50 30C52 24 58 18 66 16C72 30 60 40 50 46Z', 'M24 24H34V34H24Z', 'M46 4H54V12H46Z'],
  ['M0 0C18 0 30 12 30 30C12 30 0 18 0 0Z', 'M50 46L38 30A12 12 0 1 1 62 30Z', 'M30 30L44 36L36 44Z', 'M50 16A5 5 0 1 1 49.9 16Z'],
];
function tile(level, seed) {
  const motif = MOTIFS[seed % MOTIFS.length];
  const quarter = motif.map((d, i) => `<path d="${d}" class="l${i + 1}${level > i ? ' on' : ''}"/>`).join('');
  return `<svg viewBox="0 0 100 100" class="tile" aria-hidden="true">${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 50 50)">${quarter}</g>`).join('')}</svg>`;
}
const LISTS = [
  { name: 'gramatica', title: 'Gramática e léxico', lead: 'Quinze temas. Cada um traz uma explicação curta e oito exercícios.', done: rightIn, total: u => u.ex.length, unit: 'certas' },
  { name: 'escrita', title: 'Escrita', lead: 'Cartas e textos do exame: estrutura, frases úteis, um modelo comentado e propostas para escreveres aqui mesmo.', done: writtenIn, total: u => u.tasks.length, unit: 'textos' },
  { name: 'cultura', title: 'Cultura', lead: 'Leituras breves, vocabulário, um tema para falar em voz alta e três perguntas.', done: rightIn, total: u => u.ex.length, unit: 'certas' },
];
const listOf = name => LISTS.find(l => l.name === name);
const panel = (list, offset = 0) => `<ul class="panel">${DATA[list.name].map((u, i) => {
  const done = list.done(u), total = list.total(u);
  return `<li><a href="#/${list.name}/${u.id}">${tile(layers(done, total), i + offset)}<span><b>${esc(u.title)}</b><small>${done} de ${total} ${list.unit}</small></span></a></li>`;
}).join('')}</ul>`;

// --- pages ----------------------------------------------------------------------
function home() {
  const n = dueNow().length, started = Object.keys(memory.ex).length;
  const next = DATA.gramatica.find(u => rightIn(u) < u.ex.length) || DATA.gramatica[0];
  const main = n
    ? `<a class="go" href="#/revisao">Rever ${n === 1 ? '1 pergunta' : `${n} perguntas`}</a> <a class="ghost" href="#/gramatica/${next.id}">Estudar: ${esc(next.title)}</a>`
    : `<a class="go" href="#/gramatica/${next.id}">${started ? 'Continuar' : 'Começar'}: ${esc(next.title)}</a>`;
  page.innerHTML = `<section class="hero"><h1>${started ? 'Bom trabalho. Mais um azulejo?' : 'Um painel por pintar'}</h1>
    <p>Cada azulejo é um tema. Ganha cor à medida que acertas nos exercícios ou escreves os textos.</p><p class="acts">${main}</p></section>
    <section><h2><a href="#/curso">Curso de aprofundamento, B2 a C2</a></h2><p>Para quem ensina, ou quer saber o porquê de cada regra. Primeiro o diagnóstico, depois a explicação.</p>
      <p class="acts"><a class="ghost" href="#/curso">Ver o índice</a> <a class="ghost" href="#/curso/${DATA.curso[0].id}">Abrir a unidade 1</a></p></section>
    ${LISTS.map((l, i) => `<section><h2><a href="#/${l.name}">${l.title}</a></h2>${panel(l, i)}</section>`).join('')}`;
}

function index(list) {
  page.innerHTML = `<h1>${list.title}</h1><p class="lead">${list.lead}</p>${panel(list, LISTS.indexOf(list))}`;
}

const table = rows => `<div class="scroll"><table><thead><tr>${rows[0].map(c => `<th scope="col">${rich(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const block = b => (b.h ? `<h2>${esc(b.h)}</h2>` : '') + (b.p ? `<p>${rich(b.p)}</p>` : '') + (b.tab ? table(b.tab) : '') + (b.ex ? `<ul class="examples">${b.ex.map(x => `<li>${rich(x)}</li>`).join('')}</ul>` : '') + (b.ol ? `<ol>${b.ol.map(x => `<li>${rich(x)}</li>`).join('')}</ol>` : '');
const back = (name, title) => `<p class="back"><a href="#/${name}">← ${title}</a></p>`;
function neighbour(name, id) {
  const all = DATA[name], n = all[all.findIndex(u => u.id === id) + 1];
  return n ? `<a class="ghost" href="#/${name}/${n.id}">Tema seguinte: ${esc(n.title)}</a>` : '';
}

function grammar(u) {
  page.innerHTML = `${back('gramatica', 'Gramática')}<h1>${esc(u.title)}</h1><p class="lead">${esc(u.sub)}</p>
    <article>${u.theory.map(block).join('')}</article>
    <p class="acts"><a class="go" href="#/gramatica/${u.id}/treino">Praticar: ${u.ex.length} exercícios</a> ${neighbour('gramatica', u.id)}</p>
    <p class="aside">Ponto do programa: ${esc(u.ref)}</p>`;
}

function culture(u) {
  page.innerHTML = `${back('cultura', 'Cultura')}<h1>${esc(u.title)}</h1><p class="lead">${esc(u.sub)}</p>
    <article>${u.text.map(p => `<p>${rich(p)}</p>`).join('')}
    <h2>Palavras</h2><dl>${u.words.map(([w, m]) => `<dt>${esc(w)}</dt><dd>${esc(m)}</dd>`).join('')}</dl>
    <h2>Para falar</h2><p>${esc(u.talk)}</p></article>
    <p class="acts"><a class="go" href="#/cultura/${u.id}/treino">Responder a ${u.ex.length} perguntas</a> ${neighbour('cultura', u.id)}</p>
    <p class="aside">Para ler mais: ${u.wiki.map(t => `<a href="https://pt.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}">${esc(t)}</a>`).join(', ')} (Wikipédia)</p>`;
}

const CHECKS = ['Cumpri tudo o que a proposta pede', 'O registo é o mesmo do princípio ao fim', 'Cada parágrafo tem uma ideia', 'Os conectores dizem a relação certa', 'Usei pelo menos duas estruturas de C1', 'Revi acentos, hífenes e concordâncias'];
const request = (w, task, text) => `Corrige este texto de português europeu (nível C1, Acordo Ortográfico de 1990).
Género: ${w.title}. Registo: ${w.reg}. Extensão pedida: ${w.min} a ${w.max} palavras; tem ${words(text)}.
Proposta: ${task}
${w.source ? `\n${w.source.join('\n')}\n` : ''}
Avalia estes quatro critérios: adequação, organização e coesão, gramática, léxico. Indica cada erro, a correção e a regra, numa tabela. Assinala interferências do espanhol ou do galego. No fim, sugere duas estruturas mais avançadas que eu podia ter usado. Não reescrevas o texto inteiro.

Texto:
${text}`;

const AI = 'https://www.google.com/ai';   // free and, in most countries, with no account: nothing is sent from here

function deskHtml(w, chosen = 0) {
  return `<section class="desk" id="desk"><h2>Agora tu</h2>
      <fieldset><legend>Escolhe uma proposta</legend>${w.tasks.map((t, i) => `<label class="task"><input type="radio" name="task" value="${i}"${i === chosen ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</fieldset>
      <label for="draft" class="sr">O teu texto</label>
      <textarea id="draft" lang="pt-PT" rows="14" spellcheck="false" autocomplete="off" placeholder="Escreve aqui. O texto guarda-se sozinho neste navegador."></textarea>
      <p class="count"><output id="count"></output></p>
      <fieldset class="checks"><legend>Antes de o dares por terminado</legend>${CHECKS.map(c => `<label><input type="checkbox"> ${c}</label>`).join('')}</fieldset>
      <p class="acts"><button type="button" class="go" id="ask-ai">Corrigir com IA</button> <button type="button" class="ghost" id="copy-ask">Copiar com pedido de correção</button> <button type="button" class="ghost" id="copy">Copiar só o texto</button> <span role="status" id="copied"></span></p>
      <p class="aside">«Corrigir com IA» copia o teu texto com a proposta e os critérios, e abre a IA da Google noutro separador: só tens de colar e enviar. Se preferires outro assistente ou um professor, usa o segundo botão. Não incluas dados pessoais.</p>
      <p class="aside">A IA pode enganar-se, inventar regras ou dar por boa uma forma brasileira. Confirma o que te surpreender.</p>
    </section>`;
}
function wireDesk(w, chosen = 0) {
  const draft = i => memory.text[draftKey(w, i)] || '';
  const area = $('#draft'), count = $('#count'), said = $('#copied');
  let now = chosen;
  const tally = stored => {
    const n = words(area.value);
    count.className = n > w.max ? 'over' : n >= w.min ? 'good' : '';
    count.textContent = `${n} ${n === 1 ? 'palavra' : 'palavras'}. ${n > w.max ? `Passa ${n - w.max} do limite.` : n >= w.min ? 'Dentro da extensão pedida.' : `Faltam ${w.min - n} para o mínimo.`}${stored ? '' : ' Este navegador não deixa guardar: copia o texto antes de sair.'}`;
  };
  const open = i => { now = i; area.value = draft(i); tally(true); said.textContent = ''; page.querySelectorAll('.checks input').forEach(c => { c.checked = false; }); };
  area.addEventListener('input', () => {
    if (area.value.trim()) memory.text[draftKey(w, now)] = area.value; else delete memory.text[draftKey(w, now)];
    tally(save());
  });
  page.querySelectorAll('[name=task]').forEach(r => r.addEventListener('change', () => open(+r.value)));
  const copy = async text => {
    if (!area.value.trim()) { said.textContent = 'Ainda não há texto.'; area.focus(); return false; }
    try { await navigator.clipboard.writeText(text); said.textContent = 'Copiado.'; return true; }
    catch { area.focus(); area.select(); said.textContent = 'Não foi possível copiar. O teu texto ficou selecionado.'; return false; }
  };
  $('#copy').onclick = () => copy(area.value);
  // Copy first and open after: a tab that loses the focus may not write to the clipboard. The link stays
  // in the message in case the browser blocks the new tab.
  $('#ask-ai').onclick = async () => {
    if (!await copy(request(w, w.tasks[now], area.value))) return;
    said.innerHTML = `Copiado. Cola o texto na IA e envia. <a href="${AI}" target="_blank" rel="noopener">Abrir a IA</a>`;
    window.open(AI, '_blank', 'noopener');
  };
  $('#copy-ask').onclick = () => copy(request(w, w.tasks[now], area.value));
  open(chosen);
}

function writing(w, chosen = 0) {
  page.innerHTML = `${back('escrita', 'Escrita')}<h1>${esc(w.title)}</h1><p class="lead">Registo ${esc(w.reg)}, ${w.min} a ${w.max} palavras. ${esc(w.exam)}.</p>
    <article><p>${esc(w.intro)}</p>
    <h2>Estrutura</h2><ol>${w.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    <h2>Frases úteis</h2>${table([['Para…', 'Podes escrever'], ...w.phrases])}
    ${w.source ? `<h2>${esc(w.source[0])}</h2><blockquote>${w.source.slice(1).map(p => `<p>${esc(p)}</p>`).join('')}</blockquote>` : ''}
    <h2>Um modelo</h2><div class="letter">${w.model.map(p => `<p>${esc(p)}</p>`).join('')}</div><p class="aside">${words(w.model.filter(p => !p.startsWith('Assunto:')).join(' '))} palavras, sem contar o assunto.</p>
    <h3>Repara</h3><ul>${w.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></article>
    ${deskHtml(w, chosen)}`;
  wireDesk(w, chosen);
}

// --- the course for teachers: an index, and units in five parts -----------------------------
function courseIndex() {
  const d = DATA.plan;
  let n = 0;
  page.innerHTML = `<h1>Curso de aprofundamento, B2 a C2</h1>
    <p class="lead">Para quem ensina português e quer voltar a ser aluno: primeiro tropeçar, depois perceber porquê, e por fim saber explicá-lo.</p>
    <article><p>Cada unidade tem cinco partes: diagnóstico, explicação, prática de B2 a C2, tarefa de mediação ou produção, e rincão do docente. Só a unidade 1 está desenvolvida. As outras são uma proposta, e as que já têm um tema resumido na Gramática levam lá.</p></article>
    ${d.modules.map((m, i) => `<section class="module"><h2>${i + 1}. ${esc(m.title)}</h2><p class="aside">Nível ${esc(m.level)}. Tema dos textos: ${esc(m.theme)}.</p>
      <ol start="${n + 1}">${m.units.map(u => { n++; return `<li><b>${u.open ? `<a href="#/curso/${u.open}">${esc(u.title)}</a>` : esc(u.title)}</b> <small>${esc(u.level)}</small><p>${esc(u.trap)}${u.see ? ` <a href="#/gramatica/${u.see}">Resumo na Gramática</a>` : ''}</p></li>`; }).join('')}</ol></section>`).join('')}
    <article><h2>Em que se apoia</h2><ul>${d.sources.map(([t, u, w]) => `<li><a href="${esc(u)}">${esc(t)}</a>: ${esc(w)}.</li>`).join('')}</ul>
      <p>Não foram consultadas diretamente as gramáticas impressas (Gulbenkian, Mira Mateus, Cunha e Cintra, Peres e Móia), nem os programas de Coimbra e do ICLP de Lisboa. Convém conferir com elas antes de levar uma regra para a aula.</p></article>`;
}
function courseUnit(u) {
  const practice = u.ex.length - u.diagnosis, tried = u.ex.slice(0, u.diagnosis).some(x => memory.ex[x.id]);
  page.innerHTML = `${back('curso', 'Curso')}<h1>${esc(u.title)}</h1><p class="lead">${esc(u.sub)}</p>
    <section><h2>1. Diagnóstico</h2><p>${u.diagnosis} perguntas com armadilha. Responde por intuição, antes de ler a explicação, e repara em qual das tuas línguas te puxou.</p>
      <p class="acts"><a class="go" href="#/curso/${u.id}/diagnostico">${tried ? 'Repetir o diagnóstico' : 'Começar o diagnóstico'}</a></p></section>
    <details class="part" id="porque"${tried ? ' open' : ''}><summary><h2>2. O porquê</h2></summary><article>${u.theory.map(block).join('').replaceAll('<h2>', '<h3>').replaceAll('</h2>', '</h3>')}</article></details>
    <section><h2>3. Prática, de B2 a C2</h2><p>${practice} exercícios, do mais fácil ao mais difícil: completar, transformar, detetar o desvio e escolher o matiz. A reescrita de frases segue o tipo de tarefa dos exames do CAPLE.</p>
      <p class="acts"><a class="go" href="#/curso/${u.id}/treino">Praticar: ${practice} exercícios</a></p></section>
    <section><h2>4. Mediação</h2><p>Nível C1, ${u.task.min} a ${u.task.max} palavras e 20 minutos, como no guia das EOI da Galiza de 2024-2025.</p>
      <h3>${esc(u.task.source[0])}</h3><blockquote>${u.task.source.slice(1).map(p => `<p>${esc(p)}</p>`).join('')}</blockquote>
      ${table(u.criteria)}${deskHtml(u.task)}
      <details class="part"><summary><h3>Uma resposta possível</h3></summary><div class="letter">${u.task.model.map(p => `<p>${esc(p)}</p>`).join('')}</div><p class="aside">${words(u.task.model.join(' '))} palavras.</p><ul>${u.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
      <h3>Variante oral</h3><p>${esc(u.oral)}</p></section>
    <section><h2>5. Rincão do docente</h2><article>${u.teacher.map(block).join('').replaceAll('<h2>', '<h3>').replaceAll('</h2>', '</h3>')}</article></section>
    <p class="acts"><a class="ghost" href="#/curso">Voltar ao índice</a></p><p class="aside">Ponto do programa: ${esc(u.ref)}.</p>`;
  wireDesk(u.task);
}

function exams() {
  const d = DATA.exames;
  page.innerHTML = `<h1>Exames</h1><p class="lead">Os dois exames de C1 mais acessíveis para quem vive na Galiza, e o que pede cada um.</p>
    ${d.exams.map(x => `<article><h2>${esc(x.title)}</h2><p class="aside">${esc(x.who)}</p>${table(x.table)}${x.notes.map(n => `<p>${esc(n)}</p>`).join('')}
      <p>Treinar aqui: ${x.train.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join(', ')}.</p><p>Fonte: ${x.links.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join(', ')}.</p></article>`).join('')}
    <article><h2>Para continuar fora daqui</h2><p>Esta página não tem áudio. Para a compreensão oral, ouve rádio e televisão portuguesas todos os dias, mesmo que seja pouco.</p>
      <ul>${d.more.map(([t, n, u]) => `<li><a href="${u}">${esc(t)}</a>. ${esc(n)}</li>`).join('')}</ul></article>
    <p class="aside">Informação lida a 1 de janeiro de 2027. As condições mudam de ano para ano: confirma sempre na convocatória.</p>`;
}

// --- a session: one question at a time ---------------------------------------------
const LETTERS = ['á', 'à', 'â', 'ã', 'ç', 'é', 'ê', 'í', 'ó', 'ô', 'õ', 'ú'];
function session(items, title, exit, again) {
  let at = 0, hits = 0;
  const missed = [];
  const ask = () => {
    const x = items[at], typed = x.t !== 'c';
    const prompt = x.t === 'r' ? `<p class="quote">${esc(x.q)}</p><p class="order">${esc(x.s)}</p>` : `<p class="quote">${esc(x.q).replace('___', '<span class="blank" role="img" aria-label="espaço em branco"></span>')}</p>`;
    page.innerHTML = `<p class="back"><a href="${exit}">← ${esc(title)}</a></p>
      <div class="steps" role="img" aria-label="Pergunta ${at + 1} de ${items.length}">${items.map((_, i) => `<i class="${i < at ? 'past' : i === at ? 'now' : ''}"></i>`).join('')}</div>
      <form class="ask"><h1>${x.t === 'r' ? 'Reescreve a frase' : x.t === 'g' ? 'Completa' : 'Escolhe'}${x.n ? ` · ${esc(x.n)}` : ''}</h1>${prompt}
      ${typed ? `<label class="sr" for="answer">A tua resposta</label><input id="answer" name="resposta" type="text" lang="pt-PT" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-form-type="other" data-lpignore="true" data-1p-ignore>
        <div class="letters" role="group" aria-label="Letras com acento">${LETTERS.map(l => `<button type="button" tabindex="-1">${l}</button>`).join('')}</div>
        <p class="acts"><button class="go" id="check">Verificar</button> <button type="button" class="ghost" id="skip">Não sei</button></p>`
      : `<div class="options">${shuffle(x.o).map(o => `<button type="button" class="option" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`}
      <div id="verdict" aria-live="polite"></div></form>`;
    const form = $('form.ask'), input = $('#answer');
    form.onsubmit = e => { e.preventDefault(); if (typed) check(input.value); };
    if (typed) {
      input.focus({ preventScroll: true });
      $('#skip').onclick = () => settle('wrong', '');
      page.querySelectorAll('.letters button').forEach(b => {
        b.onmousedown = e => e.preventDefault();       // the field keeps the focus, and the phone its keyboard
        b.onclick = () => { input.setRangeText(b.textContent, input.selectionStart, input.selectionEnd, 'end'); input.focus(); };
      });
    } else page.querySelectorAll('.option').forEach(b => { b.onclick = () => settle(b.dataset.o === x.o[0] ? 'right' : 'wrong', b.dataset.o); });
  };
  const check = value => {
    const v = judge(value, items[at].a);
    if (v === 'empty') { $('#verdict').innerHTML = '<p>Escreve uma resposta, ou escolhe «Não sei».</p>'; return; }
    settle(v, value);
  };
  const settle = (verdict, given) => {
    const x = items[at], ok = verdict === 'right', before = memory.ex[x.id];
    memory.ex[x.id] = grade(before, ok); save();
    if (ok) hits++; else missed.push(x);
    page.querySelectorAll('.ask input, .ask .option, .letters button').forEach(el => { el.disabled = true; });
    $('#check')?.parentElement.remove(); $('.letters')?.remove();
    page.querySelectorAll('.option').forEach(b => { if (b.dataset.o === x.o[0]) b.classList.add('right'); else if (b.dataset.o === given) b.classList.add('wrong'); });
    const answer = x.t === 'c' ? x.o[0] : x.a[0];
    const said = { right: 'Certo.', accents: 'Quase: repara nos acentos.', marks: 'Quase: repara no hífen ou na vírgula.', wrong: 'Ainda não.' }[verdict];
    const last = at === items.length - 1;
    $('#verdict').innerHTML = `<div class="said ${ok ? 'ok' : 'no'}"><p><b>${said}</b>${ok && x.t !== 'r' ? '' : ` Resposta: <em>${esc(answer)}</em>`}</p><p>${esc(x.e)}</p></div>
      <p class="acts"><button type="button" class="go" id="next">${last ? 'Ver o resultado' : 'Seguinte'}</button>${x.t === 'r' && verdict === 'wrong' && given ? ' <button type="button" class="ghost" id="mine">A minha também está certa</button>' : ''}</p>`;
    $('#next').onclick = () => { at++; if (at < items.length) ask(); else end(); };
    $('#next').focus({ preventScroll: true });
    $('#next').scrollIntoView({ block: 'nearest' });
    const mine = $('#mine');
    if (mine) mine.onclick = () => { memory.ex[x.id] = grade(before, true); save(); hits++; missed.pop(); mine.replaceWith(' Contada como certa.'); $('#next').focus(); };
  };
  const end = () => {
    page.innerHTML = `<h1>${hits} de ${items.length} certas</h1>
      <p class="lead">${missed.length ? 'O que falhou volta a aparecer na revisão.' : 'Tudo certo. Volta a aparecer daqui a uns dias, para não esquecer.'}</p>
      ${missed.length ? `<h2>A rever</h2><ul class="missed">${missed.map(x => `<li><p>${esc(x.q).replace('___', '…')}${x.s ? ` <small>(${esc(x.s)})</small>` : ''}</p><p><em>${esc(x.t === 'c' ? x.o[0] : x.a[0])}</em></p></li>`).join('')}</ul>` : ''}
      <p class="acts">${missed.length ? '<button type="button" class="go" id="retry">Repetir as que falharam</button> ' : ''}<a class="${missed.length ? 'ghost' : 'go'}" href="#/">Voltar ao painel</a> ${again}</p>`;
    const retry = $('#retry');
    if (retry) retry.onclick = () => session(shuffle(missed), title, exit, again);
    page.focus({ preventScroll: true }); scrollTo(0, 0);
  };
  ask();
}

function review() {
  const ids = dueNow().slice(0, 15);
  if (ids.length) return session(ids.map(id => BANK.get(id)), 'Painel', '#/', '');
  const any = Object.keys(memory.ex).length;
  page.innerHTML = `<h1>Nada para rever hoje</h1><p class="lead">${any ? 'As perguntas voltam ao fim de 1, 3, 7 e 21 dias, conforme as fores acertando.' : 'Faz primeiro os exercícios de um tema. Os que falharem aparecem aqui.'}</p><p class="acts"><a class="go" href="#/gramatica">Escolher um tema</a></p>`;
}

// --- the address decides the page ---------------------------------------------------
function route() {
  const [section = '', id = '', mode = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  document.querySelectorAll('#tabs a').forEach(a => { if (a.hash === `#/${section}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const list = listOf(section), unit = id && list && DATA[section].find(u => u.id === id);
  if (section === 'revisao') review();
  else if (section === 'exames') exams();
  else if (section === 'curso') {
    const u = DATA.curso.find(x => x.id === id), home = `#/curso/${id}`;
    if (!u) courseIndex();
    else if (mode === 'diagnostico') session(u.ex.slice(0, u.diagnosis), u.title, home, `<a class="go" href="${home}">Ler o porquê</a>`);
    else if (mode === 'treino') session(u.ex.slice(u.diagnosis), u.title, home, `<a class="ghost" href="${home}">Voltar à unidade</a>`);
    else courseUnit(u);
  }
  else if (unit && section === 'escrita') writing(unit);
  else if (unit && mode === 'treino') session(unit.ex, unit.title, `#/${section}/${id}`, neighbour(section, id));
  else if (unit) (section === 'gramatica' ? grammar : culture)(unit);
  else if (list) index(list);
  else home();
  const name = unit?.title || list?.title || (section === 'curso' && DATA.curso.find(u => u.id === id)?.title) || { curso: 'Curso B2 a C2', exames: 'Exames', revisao: 'Revisão' }[section];
  document.title = name ? `${name} · Português C1` : 'Português C1';
  scrollTo(0, 0);
}

$('#build').textContent = `v${DATA_V} · ${BUILD_AT}`;
$('#about-version').textContent = `Versão ${DATA_V}, ${BUILD_AT}`;
$('#about-open').onclick = () => $('#about').showModal();
$('#about').addEventListener('click', e => { if (e.target.id === 'about' || e.target.id === 'about-close' || e.target.matches('a[href^="#"]')) $('#about').close(); });
$('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });

fetchAll().then(() => { addEventListener('hashchange', () => { route(); page.focus({ preventScroll: true }); if ($('#answer')) $('#answer').focus({ preventScroll: true }); }); route(); })
  .catch(() => { page.innerHTML = '<h1>Não foi possível abrir o curso</h1><p>Verifica a ligação à internet e volta a carregar a página.</p>'; });
