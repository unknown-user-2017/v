// Движок историй: разбирает текст сценария и ведёт по нему игрока. Формат описан в README.
const Engine = (() => {
  function parse(src) {
    const ops = [], labels = {}, err = m => { throw new Error('Сценарий: ' + m); };
    src.split('\n').forEach((raw, n) => {
      const l = raw.trim(); let m;
      if (!l || l.startsWith('//')) return;
      if (m = l.match(/^== (\S+)$/)) { if (labels[m[1]] != null) err('метка ' + m[1] + ' повторяется'); labels[m[1]] = ops.length; return; }
      if (m = l.match(/^\*(?:\[(.+?)\])? (.+?) \|(.*?)-> (\S+)$/)) {
        const c = { cond: m[1], text: m[2], fx: m[3].trim().split(/\s+/).filter(Boolean), to: m[4] }, last = ops[ops.length - 1];
        last && last.op === 'choice' && labels.__end !== ops.length && !Object.values(labels).includes(ops.length) ? last.list.push(c) : ops.push({ op: 'choice', list: [c] });
        return;
      }
      if (l[0] === '@') { const [op, ...a] = l.slice(1).split(/\s+/); ops.push({ op, a }); return; }
      if (l[0] === '*') err(`строка ${n + 1}: выбор записан неверно`);
      if (m = l.match(/^([a-z]+)(?:\((\w+)\))?: (.+)$/)) { ops.push({ op: 'say', who: m[1], mood: m[2], text: m[3] }); return; }
      ops.push({ op: 'say', text: l });
    });
    return { ops, labels };
  }
  const fresh = () => ({ pc: 0, flags: {}, rel: {}, clues: [], bg: '', who: '', mood: '', line: null, log: [], picks: [], end: '' });
  // bonus — доверие, заработанное в чате: оно не сбрасывается при переигрывании
  function test(cond, st, bonus = {}) {
    return !cond || cond.split('&').every(c => {
      const m = c.match(/^(\w+)>=(\d+)$/);
      return m ? (st.rel[m[1]] || 0) + (bonus[m[1]] || 0) >= +m[2] : c[0] === '!' ? !st.flags[c.slice(1)] : !!st.flags[c];
    });
  }
  function fx(list, st) {
    list.forEach(f => { const m = f.match(/^([+-])(\w+?)(\d*)$/);
      if (m) st.rel[m[2]] = (st.rel[m[2]] || 0) + (m[1] + (m[3] || 1)) * 1; else st.flags[f] = 1; });
  }
  // Идёт до следующей остановки: реплика, выбор или конец серии
  function next(p, st, bonus) {
    const ev = [];
    for (;;) {
      const o = p.ops[st.pc]; if (!o) throw new Error('Сценарий кончился без @end');
      if (o.op === 'choice') return { stop: 'choice', ev, list: o.list, timer: st.timer };
      st.pc++;
      if (o.op === 'say') {
        if (o.who && o.who !== 'me') { st.who = o.who; if (o.mood) st.mood = o.mood; st.flags['met_' + o.who] = 1; }
        st.line = { who: o.who, text: o.text, ...(o.who === 'me' && o.mood && { mood: o.mood }) }; st.log.push(st.line);
        return { stop: 'say', ev };
      }
      if (o.op === 'bg') { st.bg = o.a[0]; st.who = ''; }
      else if (o.op === 'show') { st.who = o.a[0]; st.mood = o.a[1] || 'calm'; st.flags['met_' + st.who] = 1; }
      else if (o.op === 'hide') st.who = '';
      else if (o.op === 'fx') fx(o.a, st);
      else if (o.op === 'timer') st.timer = +o.a[0];
      else if (o.op === 'clue') { if (!st.clues.includes(o.a[0])) { st.clues.push(o.a[0]); ev.push({ clue: o.a[0] }); } }
      else if (o.op === 'goto') st.pc = p.labels[o.a[0]];
      else if (o.op === 'if') { if (test(o.a[0], st, bonus)) st.pc = p.labels[o.a[1]]; }
      else if (o.op === 'end') { st.end = o.a[0]; st.pc--; return { stop: 'end', ev }; }
      else if (o.op === 'shake') ev.push({ shake: 1 });
      else throw new Error('Неизвестная команда @' + o.op);
    }
  }
  function pick(p, st, i) {
    const c = p.ops[st.pc].list[i], { picks, ...rest } = st;
    const snap = JSON.stringify({ ...rest, log: rest.log.slice(-60) });
    st.picks.push({ text: c.text, snap });
    st.log.push({ who: 'me', text: c.text, pick: 1 });
    if (st.log.length > 400) st.log.splice(0, 100);
    fx(c.fx, st); delete st.timer; st.pc = p.labels[c.to];
  }
  const rewind = (st, i) => ({ ...JSON.parse(st.picks[i].snap), picks: st.picks.slice(0, i) });
  // {он|она} по роду игрока, {name} — имя
  const fill = (t, me) => t.replace(/\{name\}/g, () => me.name).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, a, b) => me.g === 'm' ? a : b);
  return { parse, fresh, test, next, pick, rewind, fill };
})();
if (typeof module !== 'undefined') module.exports = Engine;
