// What stands out in the Christmas messages: each finding lights its sentences on the front page (story.js).
// The sentences are ours; every figure in them is counted here from the texts, so it stays true when a message is added.
// If a new message breaks a sentence, `holds` fails and the finding is not shown.
import { t } from './i18n.js?v=0.16.0';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);

export function findings(c) {
  const ms = c.data.messages, felipe = ms.filter(m => m.king === 'Felipe VI'), juan = ms.filter(m => m.king !== 'Felipe VI');
  const series = w => ms.map(m => c.count(m, w)), years = v => ms.filter((_, i) => v[i]).map(m => m.year), sum = v => v.reduce((a, b) => a + b, 0);
  const share = k => ms.map(m => { const all = c.blocks(m), size = sum(all.map(b => b.n)); return sum(all.filter(b => b.topic === k).map(b => b.n)) / size; });
  const pct = v => c.fmt(v * 100), of = (v, set) => ms.map((m, i) => set.includes(m) ? v[i] : 0).filter((_, i) => set.includes(ms[i])), mean = v => sum(v) / v.length;
  const I = /^(yo|mi|mis|me|mio|mia|mios|mias|conmigo)$/, god = series('dios'), land = series('patria'), people = series('ciudadan*'), terror = series('terroris*'), eta = series('eta'), cat = series('cataluña');
  const father = ms.map((m, i) => felipe.includes(m) ? c.count(m, 'juan carlos') + c.count(m, 'mi padre') : 0), law = share(0), money = share(2), top = money.indexOf(Math.max(...money));
  const list = v => years(v).join(', ');
  const i = m => mean(m.map(x => x.toks.filter(w => I.test(w)).length / x.words * 1000));
  const said = id => { const at = c.data.subjects.find(x => x.id === id).at; return ms.map((_, i) => at.filter(([k]) => k === i).length); };
  const peace = said('v-paz'), rule = said('v-democracia'), rate = (v, set) => mean(of(v.map((n, i) => n / ms[i].segs.length * 100), set));
  // housing: the years since it came back for good, and the last time before them
  const home = said('housing'); let back = ms.length; while (back && home[back - 1]) back--;
  const before = home.slice(0, back).findLastIndex(Boolean), first = home.findIndex(Boolean);
  return [
    { id: 'god', holds: !sum(of(god, felipe)), title: t('God'), word: 'dios', go: 'data-word="dios"',
      text: fill(t('Juan Carlos I names God in {n} of his {all} messages, mostly in the farewell. The last time is {last}. Felipe VI never does.'), { n: of(god, juan).filter(Boolean).length, all: juan.length, last: years(god).at(-1) }) },
    { id: 'patria', holds: !sum(of(land, felipe)), title: t('The homeland'), word: 'patria', go: 'data-word="patria"',
      text: fill(t('“Patria” fills the first years and is said for the last time in {last}. “Ciudadanos”, rare at first, takes over.'), { last: years(land).at(-1) }) },
    { id: 'law', holds: mean(of(law, felipe)) > 1.5 * mean(of(law, juan)), title: t('The Constitution'), topic: 0, go: 'data-page="river"',
      text: fill(t('The Constitution and living together take {a} % of the messages of Juan Carlos I and {b} % of those of Felipe VI.'), { a: pct(mean(of(law, juan))), b: pct(mean(of(law, felipe))) }) },
    { id: 'eta', holds: !sum(eta), title: t('Terrorism'), word: 'terroris*', go: 'data-word="terroris*"',
      text: fill(t('Terrorism is in {n} of the {all} messages. The name of ETA is in none.'), { n: years(terror).length, all: ms.length }) },
    { id: 'father', holds: years(father).length === 1, title: t('The father'), words: ['juan carlos', 'mi padre'], king: 'Felipe VI', go: `data-year="${years(father)[0]}" data-find="mi padre"`,
      text: fill(t('Felipe VI mentions Juan Carlos I in his first message, {first}, to speak of the abdication. In the following {n}, not once.'), { first: years(father)[0], n: felipe.length - 1 }) },
    { id: 'catalonia', holds: !sum(of(cat, juan)) && years(cat).length < 6, title: t('Catalonia'), word: 'cataluña', go: 'data-word="cataluña"',
      text: fill(t('The word “Cataluña” is only in {list}. Juan Carlos I never says it in {n} Christmas messages.'), { list: list(cat), n: juan.length }) },
    { id: 'self', holds: i(juan) > i(felipe), title: t('Speaking of himself'), test: I, go: 'data-page="trends"',
      text: fill(t('“I”, “my” and “me” go from {a} to {b} times per 1,000 words when the king changes.'), { a: c.fmt(i(juan), 1), b: c.fmt(i(felipe), 1) }) },
    { id: 'money', holds: money[top] > .45, title: t('The economy'), topic: 2, go: `data-year="${ms[top].year}"`,
      text: fill(t('{a} % of the message of {year} is about the economy, jobs and the crisis. The average is {b} %.'), { year: ms[top].year, a: pct(money[top]), b: pct(mean(money)) }) },
    { id: 'housing', holds: ms.length - back > 2 && before >= 0 && back - before > 4, title: t('Housing'), about: 'housing', go: 'data-thing="housing"',
      text: fill(t('Housing is first named in {first}. After {before} it is not named again until {back}, and since then it is in every message.'), { first: ms[first]?.year, before: ms[before]?.year, back: ms[back]?.year }) },
    { id: 'peace', holds: rate(peace, juan) > 2 * rate(peace, felipe), title: t('Peace'), about: 'v-paz', go: 'data-thing="v-paz"',
      text: fill(t('Peace is in {a} of the {n} messages of Juan Carlos I and in {b} of the {m} of Felipe VI. The last time is {last}.'), { a: of(peace, juan).filter(Boolean).length, n: juan.length, b: of(peace, felipe).filter(Boolean).length, m: felipe.length, last: years(peace).at(-1) }) },
    { id: 'democracy', holds: rate(rule, felipe) > 1.4 * rate(rule, juan), title: t('Democracy'), about: 'v-democracia', go: 'data-thing="v-democracia"',
      text: fill(t('Democracy is in {a} of every 100 sentences of Juan Carlos I and in {b} of every 100 of Felipe VI, who names it in {n} of his {m} messages.'), { a: c.fmt(rate(rule, juan), 1), b: c.fmt(rate(rule, felipe), 1), n: of(rule, felipe).filter(Boolean).length, m: felipe.length }) },
  ].filter(f => f.holds);
}
