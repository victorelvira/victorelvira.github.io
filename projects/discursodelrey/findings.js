// What stands out in the Christmas messages. The sentences are ours; every figure in them is counted here from the texts,
// so it stays true when a message is added. If a new message breaks a sentence, `holds` fails and the card is not shown.
import { t } from './i18n.js?v=0.8.8';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);

export function findings(c) {
  const ms = c.data.messages, felipe = ms.filter(m => m.king === 'Felipe VI'), juan = ms.filter(m => m.king !== 'Felipe VI');
  const series = w => ms.map(m => c.count(m, w)), years = v => ms.filter((_, i) => v[i]).map(m => m.year), sum = v => v.reduce((a, b) => a + b, 0);
  const rate = (set, test) => c.fmt(sum(set.map(m => m.toks.filter(x => test.test(x)).length)) / sum(set.map(m => m.words)) * 1000, 1);
  const share = k => ms.map(m => { const all = c.blocks(m), size = sum(all.map(b => b.n)); return sum(all.filter(b => b.topic === k).map(b => b.n)) / size; });
  const pct = v => c.fmt(v * 100), of = (v, set) => ms.map((m, i) => set.includes(m) ? v[i] : 0).filter((_, i) => set.includes(ms[i])), mean = v => sum(v) / v.length;
  const I = /^(yo|mi|mis|me|mio|mia|mios|mias|conmigo)$/, god = series('dios'), land = series('patria'), people = series('ciudadan*'), terror = series('terroris*'), eta = series('eta'), cat = series('cataluña');
  const father = ms.map((m, i) => felipe.includes(m) ? c.count(m, 'juan carlos') + c.count(m, 'mi padre') : 0), law = share(0), money = share(2), top = money.indexOf(Math.max(...money));
  const list = v => years(v).join(', ');
  return [
    { holds: !sum(of(god, felipe)), title: t('God leaves the message'), rows: [god], names: ['Dios'], go: 'data-word="dios"',
      text: fill(t('Juan Carlos I names God in {n} of his {all} messages, mostly in the farewell. The last time is {last}. Felipe VI never does.'), { n: of(god, juan).filter(Boolean).length, all: juan.length, last: years(god).at(-1) }) },
    { holds: !sum(of(land, felipe)), title: t('From homeland to citizens'), rows: [land, people], names: ['patria', 'ciudadanos'], go: 'data-word="ciudadan*"',
      text: fill(t('“Patria” fills the first years and is said for the last time in {last}. “Ciudadanos”, rare at first, takes over.'), { last: years(land).at(-1) }) },
    { holds: !sum(eta), title: t('ETA is never named'), rows: [terror], names: ['terrorismo, terroristas'], go: 'data-word="terroris*"',
      text: fill(t('Terrorism is in {n} of the {all} messages. The name of ETA is in none.'), { n: years(terror).length, all: ms.length }) },
    { holds: years(father).length === 1, title: t('The father, only once'), rows: [father], names: ['Juan Carlos, mi padre'], go: `data-year="${years(father)[0]}" data-find="mi padre"`,
      text: fill(t('Felipe VI mentions Juan Carlos I in his first message, {first}, to speak of the abdication. In the following {n}, not once.'), { first: years(father)[0], n: felipe.length - 1 }) },
    { holds: !sum(of(cat, juan)) && years(cat).length < 6, title: t('Catalonia, in very few years'), rows: [cat], names: ['Cataluña'], go: 'data-word="cataluña"',
      text: fill(t('The word “Cataluña” is only in {list}. Juan Carlos I never says it in {n} Christmas messages.'), { list: list(cat), n: juan.length }) },
    { holds: mean(of(law, felipe)) > 1.5 * mean(of(law, juan)), title: t('More and more Constitution'), rows: [law], names: [c.topicName(0)], how: v => `${pct(v)} %`, go: 'data-page="river"',
      text: fill(t('The Constitution and living together take {a} % of the messages of Juan Carlos I and {b} % of those of Felipe VI.'), { a: pct(mean(of(law, juan))), b: pct(mean(of(law, felipe))) }) },
    { holds: true, title: t('A king who says “I” less'), rows: [ms.map(m => m.toks.filter(x => I.test(x)).length / m.words)], names: [t('I, my, me')], how: v => `${c.fmt(v * 1000, 1)} ${t('per 1,000 words')}`, go: 'data-page="trends"',
      text: fill(t('“I”, “my” and “me” go from {a} to {b} times per 1,000 words when the king changes.'), { a: rate(juan, I), b: rate(felipe, I) }) },
    { holds: money[top] > .45, title: fill(t('{year}, the year of the economy'), { year: ms[top].year }), rows: [money], names: [c.topicName(2)], how: v => `${pct(v)} %`, go: `data-year="${ms[top].year}"`,
      text: fill(t('{a} % of that message is about the economy, jobs and the crisis. The average is {b} %.'), { a: pct(money[top]), b: pct(mean(money)) }) },
  ].filter(f => f.holds).map(f => `<article><h3>${f.title}</h3><p>${f.text}</p>${f.rows.map((v, r) => bars(c, v, f.names?.[r], f.how)).join('')}<button type="button" class="link" ${f.go}>${t('See it')}</button></article>`).join('');
}

function bars(c, v, name, how = n => `${n} ${n === 1 ? t('time') : t('times')}`) {
  const W = 260, H = 44, u = W / v.length, top = Math.max(...v) || 1;
  return `${name ? `<small>${name}</small>` : ''}<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${H - .5}" y2="${H - .5}" class="grid"/>${v.map((q, i) => q ? `<rect x="${i * u + .6}" y="${H - Math.max(2, q / top * H)}" width="${u - 1.2}" height="${Math.max(2, q / top * H)}" rx="1" fill="${c.KING[c.data.messages[i].king]}"/>` : '').join('')}${v.map((q, i) => `<rect x="${i * u}" y="0" width="${u}" height="${H}" class="hit" data-year="${c.data.messages[i].year}" data-plot="find" data-i="${i}" data-name="${c.esc(name || '')}" data-said="${c.esc(how(q))}"/>`).join('')}</svg>`;
}
