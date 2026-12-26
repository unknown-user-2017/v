// node test/stories.test.js — проходит все сценарии всеми возможными путями
const fs = require('fs'), path = require('path'), assert = require('assert');
const E = require('../js/engine.js'), Art = require('../js/art.js');
const dir = path.join(__dirname, '../js/stories');
fs.readdirSync(dir).forEach(f => require(path.join(dir, f)));
for (const s of STORIES) {
  const p = E.parse(s.script), seenOps = new Set(), ends = {}, clues = new Set(), offered = new Set(), open = new Set(), seen = new Set();
  let paths = 0, min = 1e9, max = 0;
  for (const o of p.ops) {
    (o.list || []).forEach(c => assert(p.labels[c.to] != null, `${s.id}: нет метки ${c.to}`));
    if (o.op === 'goto') assert(p.labels[o.a[0]] != null, `нет метки ${o.a[0]}`);
    if (o.op === 'if') assert(p.labels[o.a[1]] != null, `нет метки ${o.a[1]}`);
    if (o.op === 'bg') assert(Art.scenes.includes(o.a[0]), 'нет фона ' + o.a[0]);
    if (o.op === 'show') assert(s.chars[o.a[0]], 'нет героя ' + o.a[0]);
    if (o.op === 'clue') assert(s.clues[o.a[0]], 'нет улики ' + o.a[0]);
    if (o.op === 'end') assert(s.ends[o.a[0]], 'нет финала ' + o.a[0]);
    if (o.op === 'say' && o.who && o.who !== 'me') assert(s.chars[o.who], 'нет героя ' + o.who);
    if (o.mood) assert(Art.moods.includes(o.mood), 'нет эмоции ' + o.mood);
    for (const t of [o.text, ...(o.list || []).map(c => c.text)]) if (t) for (const g of 'mf') assert(!/[{}|]/.test(E.fill(t, { name: 'Х', g })), 'скобки: ' + t);
  }
  const file = f => assert(fs.existsSync(path.join(__dirname, '../img', f)), 'нет файла img/' + f);
  Art.scenes.forEach(n => ['', '-p', '-s'].forEach(x => file(`bg/${n}${x}.jpg`)));
  for (const c of Object.values(s.chars)) { Art.moods.forEach(m => [c.img, 'heroine'].forEach(x => file(Art.hero(x, m).replace('img/', '')))); file(`ava/${c.img}.jpg`); assert(Art.scenes.includes(c.bg)); }
  s.poster.forEach(k => assert(s.chars[k], 'на постере нет героя ' + k));
  const walk = (st, lines) => {
    for (;;) {
      const from = st.pc, r = E.next(p, st, {});
      for (let i = from; i <= st.pc && i < p.ops.length; i++) if (r.stop !== 'choice' || i <= st.pc) seenOps.add(i);
      if (r.stop === 'say') { lines++; continue; }
      if (r.stop === 'end') { paths++; ends[st.end] = 1; st.clues.forEach(c => clues.add(c)); min = Math.min(min, lines); max = Math.max(max, lines); return; }
      const key = JSON.stringify([st.pc, st.flags, st.rel, st.clues]); if (seen.has(key)) return; seen.add(key);
      let free = 0;
      r.list.forEach((c, i) => { offered.add(c); if (!c.cond) free++; if (!E.test(c.cond, st)) return; open.add(c);
        const n = JSON.parse(JSON.stringify({ ...st, picks: [], log: [] })); E.pick(p, n, i); walk(n, lines); });
      assert(free, 'выбор без свободного варианта');
      return;
    }
  };
  walk(E.fresh(), 0);
  assert.deepEqual(Object.keys(ends).sort(), Object.keys(s.ends).sort(), 'не все финалы достижимы');
  assert.equal(clues.size, Object.keys(s.clues).length, 'не все улики достижимы');
  offered.forEach(c => assert(open.has(c), 'без чата недоступно: ' + c.text));
  for (const [id, c] of Object.entries(s.chars)) for (const k in c.knows) assert(new RegExp('\\b' + k + '\\b').test(s.script), `${id} помнит несуществующий флаг ${k}`);
  // переигрывание возвращает ровно то состояние, что было перед выбором
  const st = E.fresh(); while (E.next(p, st, {}).stop === 'say'); const pc = st.pc; E.pick(p, st, 0); const back = E.rewind(st, 0);
  assert.equal(back.pc, pc); assert.equal(back.picks.length, 0);
  console.log(`✓ ${s.title}: реплик ${p.ops.filter(o => o.op === 'say').length}, уникальных развязок пути ${paths}, за прохождение ${min}–${max} реплик, финалов ${Object.keys(ends).length}`);
}
