{
const $ = (q, r = document) => r.querySelector(q), app = $('#app'), sheet = $('#sheet');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rich = t => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const KEY = 'polnoch-v1';
let S = { me: null, runs: {}, ends: {}, met: {}, chats: {}, bonus: {}, own: [], draft: null, timer: true };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let saveFailed = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (!saveFailed) toast('Браузер не даёт сохранять прогресс. После закрытия страницы он пропадёт.'); saveFailed = true; } };
const PARSED = Object.fromEntries(STORIES.map(s => [s.id, Engine.parse(s.script)]));
let view = { n: 'home' }, clock, toastT;

const I = (d, l) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${l || ''}`;
const IC = { back: 'M15 5l-7 7 7 7', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14', chat: 'M4 5h16v11H10l-5 4v-4H4z', plus: 'M12 5v14M5 12h14', fork: 'M12 21v-7M12 14C12 9 6 10 6 4M12 14c0-5 6-4 6-10M3 7l3-3 3 3M15 7l3-3 3 3', log: 'M5 6h14M5 12h14M5 18h9', clue: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6', send: 'M4 12l16-8-6 16-3-7z' };

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3400); }
let before;
function openSheet(html) { if (sheet.hidden) before = document.activeElement; sheet.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; sheet.hidden = false; sheet.firstChild.focus(); }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; before?.isConnected && before.focus(); if (view.n === 'read') step(true); }
sheet.onclick = e => { if (e.target === sheet && S.me) closeSheet(); };

// ---------- Герои ----------
const story = id => STORIES.find(s => s.id === id);
function hero(key) {
  const [a, b] = key.split(':');
  if (a === 'own') { const c = S.own.find(o => o.id === b); return c && { ...c, key, own: 1, role: c.role }; }
  const s = story(a); return { ...s.chars[b], key, s, id: b };
}
const pic = c => c.img || (c.look?.build === 'f' ? 'mia' : 'agent'); // look — персонажи из первой версии
const heroes = () => STORIES.flatMap(s => Object.keys(s.chars).map(id => s.id + ':' + id));
const bonusOf = sid => Object.fromEntries(Object.keys(story(sid).chars).map(id => [id, S.bonus[sid + ':' + id] || 0]));
const relOf = c => (c.own ? 0 : S.runs[c.s.id]?.rel[c.id] || 0) + (S.bonus[c.key] || 0);
const relWord = n => n >= 6 ? 'Очень близки' : n >= 3 ? 'Тепло' : n >= 1 ? 'Есть интерес' : n < 0 ? 'Обида' : 'Едва знакомы';

// ---------- Экраны ----------
const nav = n => `<nav>${[['home', 'book', 'Истории'], ['cast', 'chat', 'Герои'], ['make', 'plus', 'Создать']].map(x => `<button data-go="${x[0]}" ${x[0] === n ? 'aria-current="page"' : ''}>${I(IC[x[1]], `<span>${x[2]}</span>`)}</button>`).join('')}</nav>`;
function go(v) { clearTimeout(clock); $('#toast').classList.remove('on'); view = v; ({ home, cast, make, read, chat })[v.n](v); if (!/read|chat/.test(v.n)) scrollTo(0, 0); }

function home() {
  app.innerHTML = `<div class="page">${STORIES.map((s, i) => {
    const r = S.runs[s.id], h = i ? 'h2' : 'h1', ends = Object.keys(S.ends[s.id] || {}).length;
    return `<section class="poster">${i ? '' : `<div class="brand"><span style="flex:1">Полночь</span><claude-share></claude-share><button class="ico" data-act="settings" aria-label="Настройки">${I(IC.gear)}</button></div>`}
    ${Art.scene(s.cover)}<div class="cast">${s.poster.map(k => Art.face(s.chars[k].img)).join('')}</div>
    <div class="info"><${h}>${s.title}</${h}><div class="g">${s.genre}, ${s.age}</div><p>${s.tagline}</p>
    <div class="row"><button class="btn" data-play="${s.id}">${r ? r.end ? 'К финалу' : 'Продолжить' : 'Начать серию 1'}</button>${r ? `<button class="btn alt" data-again="${s.id}">Сначала</button>` : ''}<span class="g">Финалов открыто: ${ends} из ${Object.keys(s.ends).length}</span></div></div></section>`;
  }).join('')}</div>${nav('home')}`;
}
const card = (c, lock) => { const r = relOf(c); return `<button class="hero ${lock ? 'lock' : ''}" ${lock ? `data-lock="${esc(c.s.title)}"` : `data-chat="${c.key}"`}>${Art.small(c.bg || 'street')}${Art.face(pic(c))}<span class="cap"><b>${lock ? 'Ещё не знакомы' : esc(c.name)}</b><small>${lock ? 'История «' + c.s.title + '»' : esc(c.role)}</small>${lock || c.own ? '' : `<small class="rel">${relWord(r)}</small>`}</span></button>`; };
function cast() {
  app.innerHTML = `<div class="page"><section class="sec"><h1>Поговорить с героями</h1><p>Они помнят, как ты поступал${S.me?.g === 'm' ? '' : 'а'} в истории. Доверие из чата открывает закрытые реплики в сериях.</p>
  <div class="heroes">${heroes().map(k => card(hero(k), !S.met[k])).join('')}</div></section>
  <section class="sec"><h2>Твои персонажи</h2>${S.own.length ? `<div class="heroes">${S.own.map(o => card(hero('own:' + o.id))).join('')}</div>` : '<p>Пока никого. Выбери портрет или загрузи свой, придумай характер и первую реплику, и он ответит.</p>'}<div class="row"><button class="btn" data-go="make">Создать персонажа</button></div></section></div>${nav('cast')}`;
}

// ---------- Создание персонажа ----------
const FACES = ['heroine', 'kai', 'silver', 'adrian', 'teo', 'rowena', 'isabel', 'nora', 'emma', 'mia', 'vera', 'rita', 'ilya', 'mark', 'agent', 'kostya', 'yar'];
const BLANK = { name: '', role: '', persona: '', hello: '', img: 'adrian' };
// Уменьшает загруженную картинку, чтобы она поместилась в хранилище браузера
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 560 / im.width, 900 / im.height), c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .82);
}
function make({ edit } = {}) {
  const d = edit ? S.own.find(o => o.id === edit) : { ...BLANK, ...S.draft }; let img = pic(d);
  app.innerHTML = `<div class="page"><section class="sec"><h1>${edit ? 'Изменить персонажа' : 'Свой персонаж'}</h1><div class="make"><div class="pv"></div>
  <form id="mk"><fieldset class="pick"><legend>Портрет</legend><div class="faces">${FACES.map((k, i) => `<label><input type="radio" name="img" value="${k}" ${img === k ? 'checked' : ''} aria-label="Портрет ${i + 1}">${Art.ava(k)}</label>`).join('')}</div>
  <label class="btn alt up">Загрузить свою картинку<input type="file" id="mk-file" accept="image/*"></label><small>Лучше всего вертикальный портрет на тёмном фоне. Картинка остаётся в твоём браузере.</small></fieldset>
  <label class="f">Имя<input id="mk-name" name="name" maxlength="40" required value="${esc(d.name)}" placeholder="Например, Лев Аркадьев"></label>
  <label class="f">Кто это<input id="mk-role" name="role" maxlength="80" required value="${esc(d.role)}" placeholder="Например, капитан ночного трамвая, 29 лет"><small>Все персонажи здесь совершеннолетние.</small></label>
  <label class="f">Характер и тайна<textarea id="mk-persona" name="persona" rows="5" maxlength="1500" required placeholder="Как говорит, чего хочет, чего боится, что скрывает. Чем конкретнее, тем живее ответы.">${esc(d.persona)}</textarea></label>
  <label class="f">Первая реплика<textarea id="mk-hello" name="hello" rows="3" maxlength="600" required placeholder="*протирает стекло рукавом* Вы сели не в тот трамвай.">${esc(d.hello)}</textarea><small>Действия пиши в *звёздочках*.</small></label>
  <div class="row"><button class="btn">${edit ? 'Сохранить' : 'Создать и поговорить'}</button></div></form></div></section></div>${nav('make')}`;
  const f = $('#mk'), draw = () => $('.pv').innerHTML = Art.small('street') + Art.face(img); draw();
  const read = () => { const o = Object.fromEntries(new FormData(f)); return { name: o.name.trim(), role: o.role.trim(), persona: o.persona.trim(), hello: o.hello.trim(), img }; };
  f.oninput = e => { if (e.target.type === 'file') return; if (e.target.name === 'img') { img = e.target.value; draw(); } if (!edit) { S.draft = read(); save(); } };
  $('#mk-file').onchange = async e => { const file = e.target.files[0]; if (!file) return; try { img = await shrink(file); f.querySelectorAll('input[name=img]').forEach(x => x.checked = false); draw(); if (!edit) { S.draft = read(); save(); } } catch { toast('Эту картинку не удалось открыть. Попробуй JPG или PNG.'); } };
  f.onsubmit = e => { e.preventDefault(); const c = read();
    if ([c.name, c.role, c.persona, c.hello].some(x => !x)) return toast('Заполни все четыре поля.');
    if (/(?:^|\D)(\d|1[0-7])\s*(?:лет|год)/i.test(c.role)) return toast('Персонажу должно быть не меньше 18 лет.');
    if (edit) { Object.assign(d, c); delete d.look; } else { c.id = Date.now().toString(36); S.own.push(c); S.draft = null; }
    save(); go({ n: 'chat', key: 'own:' + (edit || c.id) }); };
}

// ---------- Чтение ----------
let run, lastBg;
function start(id, again) {
  if (!S.me) return askMe(() => start(id, again));
  if (again || !S.runs[id]) S.runs[id] = Engine.fresh();
  go({ n: 'read', id, fresh: again || !S.runs[id].line });
}
function read(v) {
  const s = story(v.id); run = S.runs[v.id]; lastBg = '';
  app.innerHTML = `<div class="stage" style="--a:${s.accent}"><div class="bgs"></div><div class="who off"></div><div class="shade"></div>
  <div class="top"><button class="ico" data-go="home" aria-label="К историям">${I(IC.back)}</button><span class="sp"></span><button class="ico" data-act="clues" aria-label="Улики">${I(IC.clue)}</button><button class="ico" data-act="forks" aria-label="Развилки">${I(IC.fork)}</button><button class="ico" data-act="log" aria-label="Что было раньше">${I(IC.log)}</button></div><div class="box"></div></div>`;
  if (v.fresh) { v.fresh = false; step(); } else step(true);
}
// again — перерисовать текущее место, не двигаясь дальше
function step(again) {
  clearTimeout(clock);
  const s = story(view.id), p = PARSED[view.id], b = bonusOf(view.id), atChoice = p.ops[run.pc]?.op === 'choice';
  let r;
  if (again && run.shown === 'say') r = { stop: 'say', ev: [] };
  else if (again && !atChoice && !run.end) r = run.line ? { stop: 'say', ev: [] } : Engine.next(p, run, b);
  else r = Engine.next(p, run, b);
  run.shown = r.stop;
  for (const k in run.flags) if (k.startsWith('met_')) S.met[view.id + ':' + k.slice(4)] = 1;
  if (r.stop === 'end') (S.ends[view.id] ||= {})[run.end] = 1;
  save();
  if (run.bg !== lastBg) { $('.bgs').innerHTML = `<div>${Art.scene(run.bg)}</div>`; lastBg = run.bg; }
  const mine = run.line?.who === 'me' && S.me.g === 'f' && r.stop === 'say', who = mine ? 'me' : run.who, mood = mine ? run.line.mood || 'calm' : run.mood, w = $('.who'), sig = who + mood;
  if (who && w.dataset.s !== sig) enter(w, who, who === 'me' ? 'heroine' : s.chars[who].img, mood);
  w.dataset.s = sig; w.classList.toggle('off', !who); w.classList.toggle('dim', r.stop === 'say' && !run.line.who);
  r.ev.forEach(e => { if (e.clue) toast('Улика: ' + s.clues[e.clue][0]); if (e.shake) { const g = $('.stage'); g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); } });
  const box = $('.box'), f = t => rich(Engine.fill(t, S.me));
  if (r.stop === 'say') {
    const l = run.line, nm = l.who === 'me' ? S.me.name : l.who && s.chars[l.who].name;
    box.innerHTML = `<button class="say ${!l.who ? 'nar' : l.who === 'me' ? 'mine' : ''}" data-act="next">${nm ? `<h3>${esc(nm)}</h3>` : ''}<p>${f(l.text)}</p><span class="go">Дальше</span></button>`;
    $('.say').focus({ preventScroll: true });
  } else if (r.stop === 'choice') {
    const l = run.line, timed = r.timer && S.timer;
    box.innerHTML = `${timed ? `<div class="time" role="timer" aria-label="На выбор ${r.timer} секунд"><i style="animation-duration:${r.timer}s"></i></div>` : ''}<div class="opt">${r.list.map((c, i) => {
      const ok = Engine.test(c.cond, run, b), m = c.cond?.match(/(\w+)>=(\d+)/), nm = m && s.chars[m[1]].name;
      return ok ? `<button data-pick="${i}" class="${c.cond ? 'key' : ''}" style="animation-delay:${i * 60}ms">${f(c.text)}</button>` : `<button class="no" data-need="${m[1]}">${f(c.text)}<small>${esc(nm)}: не хватает доверия (${(run.rel[m[1]] || 0) + b[m[1]]} из ${m[2]}). Нажми, чтобы поговорить</small></button>`; }).join('')}</div>`;
    if (timed) clock = setTimeout(() => { const free = r.list.map((c, i) => c.cond ? -1 : i).filter(i => i >= 0); toast('Время вышло. Всё решилось без тебя.'); choose(free[free.length - 1]); }, r.timer * 1000);
  } else fin(s);
}
// Новый герой выходит сбоку, у того же героя плавно меняется лицо
function enter(w, who, pic, mood) {
  const old = w.lastElementChild, same = old?.dataset.who === who;
  w.insertAdjacentHTML('beforeend', Art.face(pic, mood)); const el = w.lastElementChild; el.dataset.who = who;
  el.classList.add(same ? 'turn' : who === 'me' ? 'left' : 'right');
  const prev = [...w.children].slice(0, -1); if (!same) prev.forEach(x => x.classList.add('gone'));
  const clean = () => prev.forEach(x => x.remove());
  (el.decode ? el.decode().catch(() => {}) : Promise.resolve()).then(() => { el.classList.add('ok'); setTimeout(clean, 420); });
  if (!same) Art.load(...Art.moods.map(m => Art.hero(pic, m)));
}
function choose(i) {
  clearTimeout(clock);
  const b4 = { ...run.rel }; Engine.pick(PARSED[view.id], run, i);
  const up = Object.keys(run.rel).filter(k => run.rel[k] > (b4[k] || 0)).map(k => story(view.id).chars[k].name.split(' ')[0]);
  step(); if (up.length) toast(up.join(', ') + ': доверие растёт');
}
function fin(s) {
  const [t, d] = s.ends[run.end], open = S.ends[s.id], left = Object.keys(s.ends).length - Object.keys(open).length;
  const best = Object.keys(s.chars).filter(k => S.met[s.id + ':' + k]).sort((a, b) => relOf(hero(s.id + ':' + b)) - relOf(hero(s.id + ':' + a)));
  $('.box').innerHTML = ''; $('.fin')?.remove();
  $('.stage').insertAdjacentHTML('beforeend', `<div class="fin"><div><h1>${t}</h1><p>${d}</p>
  <ul class="list">${best.map(k => { const c = hero(s.id + ':' + k); return `<li><span class="ava">${Art.ava(c.img)}</span><div>${c.name}<small>${relWord(relOf(c))}, доверие ${relOf(c)}</small></div><button class="btn" data-chat="${c.key}">Поговорить</button></li>`; }).join('')}</ul>
  <p>Улик найдено: ${run.clues.length} из ${Object.keys(s.clues).length}. ${left ? 'Закрытых финалов осталось: ' + left + '.' : 'Все финалы первой серии открыты.'}</p>
  <div class="row"><button class="btn alt" data-act="forks">Вернуться к развилке</button><button class="btn alt" data-go="home">К историям</button></div></div></div>`);
}
const SHEETS = {
  clues() { const s = story(view.id); openSheet(`<h2>Улики</h2><ul class="list">${Object.entries(s.clues).map(([k, c]) => run.clues.includes(k) ? `<li><div>${c[0]}<small>${esc(Engine.fill(c[1], S.me))}</small></div></li>` : '<li><small>Ещё не найдено</small></li>').join('')}</ul><button class="btn alt" data-act="close">Закрыть</button>`); },
  forks() { openSheet(`<h2>Развилки</h2><p>Вернись к любому решению и выбери иначе. Всё, что было после него, начнётся заново.</p><ul class="list">${run.picks.map((p, i) => `<li><div>${rich(Engine.fill(p.text, S.me))}</div><button class="btn" data-rewind="${i}">Переиграть</button></li>`).join('') || '<li><small>Ты ещё ничего не решал' + (S.me.g === 'm' ? '' : 'а') + '.</small></li>'}</ul><button class="btn alt" data-act="close">Закрыть</button>`); },
  log() { const s = story(view.id); openSheet(`<h2>Что было раньше</h2><div class="log">${run.log.slice(-80).map(l => `<p class="${l.pick ? 'pick' : ''}">${l.who ? `<b>${esc(l.who === 'me' ? S.me.name : s.chars[l.who].name)}:</b> ` : ''}${rich(Engine.fill(l.text, S.me))}</p>`).join('')}</div><button class="btn alt" data-act="close">Закрыть</button>`); const d = sheet.firstChild; d.scrollTop = d.scrollHeight; },
  settings() { askMe(null, true); },
};
function askMe(then, edit) {
  const m = S.me || { name: '', g: 'f' };
  openSheet(`<h2>${edit ? 'Настройки' : 'Как тебя зовут?'}</h2><form id="me"><label class="f">Имя в историях<input id="me-name" name="name" maxlength="24" required value="${esc(m.name)}" autocomplete="off"></label>
  <fieldset class="seg"><legend>Герои обращаются</legend><label><input type="radio" name="g" value="f" ${m.g === 'f' ? 'checked' : ''}><span>«ты пришла»</span></label><label><input type="radio" name="g" value="m" ${m.g === 'm' ? 'checked' : ''}><span>«ты пришёл»</span></label></fieldset>
  <fieldset class="seg"><legend>Выборы на время</legend><label><input type="radio" name="timer" value="1" ${S.timer ? 'checked' : ''}><span>С таймером</span></label><label><input type="radio" name="timer" value="" ${S.timer ? '' : 'checked'}><span>Без спешки</span></label></fieldset>
  <div class="row"><button class="btn">${edit ? 'Сохранить' : 'Начать'}</button></div></form>`);
  $('#me').onsubmit = e => { e.preventDefault(); const o = Object.fromEntries(new FormData(e.target)), n = o.name.replace(/[{}|*]/g, '').trim(); if (!n) return toast('Впиши имя.'); S.me = { name: n, g: o.g }; S.timer = !!o.timer; save(); sheet.hidden = true; sheet.innerHTML = ''; then ? then() : go(view); };
}

// ---------- Чат ----------
const CAP = 3; // столько доверия можно заработать разговором
let busy;
function chat(v) {
  if (!S.me) return askMe(() => chat(v));
  const c = hero(v.key); if (!c) return go({ n: 'cast' });
  const ms = S.chats[v.key] ||= [{ t: c.hello, mood: 'calm' }];
  app.innerHTML = `<div class="chat"><header><button class="ico" data-act="leave" aria-label="Назад">${I(IC.back)}</button><div class="n"><b>${esc(c.name)}</b><small class="st"></small></div>${c.own ? `<button class="ico" data-edit="${c.id}" aria-label="Изменить персонажа">${I(IC.gear)}</button>` : ''}</header>
  <div class="msgs" aria-live="polite"></div><form class="send"><textarea id="msg" aria-label="Сообщение" placeholder="Напиши: ${esc(c.name.split(' ')[0])} ждёт" maxlength="1500">${esc(v.text || '')}</textarea><button class="ico btn" style="padding:0" aria-label="Отправить">${I(IC.send)}</button></form></div>`;
  const form = $('.send'), inp = $('#msg');
  form.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t || busy) return; ms.push({ me: 1, t }); inp.value = ''; v.text = ''; save(); reply(v.key); };
  inp.oninput = () => v.text = inp.value;
  inp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit(); } };
  paint(v.key);
  Chat.ready.then(a => { if (!a && view === v && !v.err) { v.err = Chat.why({ code: 'off' }); paint(v.key); } });
}
function paint(key) {
  if (view.n !== 'chat' || view.key !== key) return;
  const c = hero(key), ms = S.chats[key], last = ms[ms.length - 1], mood = [...ms].reverse().find(m => !m.me)?.mood, ava = `<span class="ava">${Art.ava(pic(c))}</span>`, bg = c.bg || 'street';
  $('.st').textContent = c.own ? c.role : relWord(relOf(c)) + ', доверие ' + relOf(c);
  $('.msgs').innerHTML = `<div class="portrait">${Art.small(bg)}${Art.face(pic(c), mood)}</div>` + ms.map(m => `<div class="m ${m.me ? 'me' : ''}">${m.me ? '' : ava}<p>${rich(m.t)}</p></div>`).join('') +
    (busy === key ? `<div class="m">${ava}<p class="dots" aria-label="Пишет"><i></i><i></i><i></i></p></div>` : view.err ? `<p class="note">${esc(view.err)}</p>` : '') +
    (busy ? '' : `<div class="tools">${last.me ? '<button data-act="retry">Отправить ещё раз</button>' : ms.length > 1 ? '<button data-act="swipe">Другой ответ</button>' : ''}${ms.length > 1 ? `<button data-act="wipe">${view.sure ? 'Точно стереть?' : 'Начать разговор заново'}</button>` : ''}${c.own ? `<button data-act="drop">${view.sureDrop ? 'Точно удалить?' : 'Удалить персонажа'}</button>` : ''}</div>`);
  const box = $('.msgs'); box.scrollTop = box.scrollHeight;
}
async function reply(key) {
  if (busy) return; const c = hero(key), ms = S.chats[key], st = c.own ? null : S.runs[c.s.id];
  busy = key; view.err = ''; view.sure = 0; paint(key);
  try {
    const mem = c.own ? [] : Object.entries(c.knows).filter(([k]) => st?.flags[k]).map(x => x[1]);
    const a = await Chat.ask(c, S.me, ms, relOf(c), mem, c.own ? '' : `${c.s.title}. ${c.s.tagline} ${c.s.world || ''}`);
    if (S.chats[key] !== ms) return;
    const old = S.bonus[key] || 0, now = Math.max(-2, Math.min(CAP, old + a.d)); a.d = c.own ? 0 : now - old;
    if (!c.own && now !== old) { S.bonus[key] = now; toast(c.name.split(' ')[0] + (now > old ? ': доверие растёт' : ': доверие падает')); }
    ms.push(a); if (ms.length > 80) ms.splice(1, ms.length - 80);
    save();
  } catch (e) { if (view.key === key) view.err = Chat.why(e); }
  finally { busy = null; paint(key); }
}

// ---------- Действия ----------
const ACT = {
  next: () => step(), close: closeSheet,
  leave: () => view.from ? go({ n: 'read', id: view.from }) : go({ n: 'cast' }),
  retry: () => reply(view.key),
  swipe() { const ms = S.chats[view.key], m = ms.pop(); if (m.d) S.bonus[view.key] -= m.d; save(); reply(view.key); },
  wipe() { if (!view.sure) { view.sure = 1; return paint(view.key); } delete S.chats[view.key]; save(); go({ n: 'chat', key: view.key, from: view.from }); },
  drop() { if (!view.sureDrop) { view.sureDrop = 1; return paint(view.key); } const id = view.key.slice(4); S.own = S.own.filter(o => o.id !== id); delete S.chats[view.key]; save(); go({ n: 'cast' }); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) go({ n: d.go }); else if (d.play) start(d.play); else if (d.again) start(d.again, 1);
  else if (d.pick) choose(+d.pick); else if (d.lock) toast('Познакомитесь в истории «' + d.lock + '».');
  else if (d.need) go({ n: 'chat', key: view.id + ':' + d.need, from: view.id });
  else if (d.chat) go({ n: 'chat', key: d.chat, from: view.n === 'read' ? view.id : '' });
  else if (d.edit) go({ n: 'make', edit: d.edit });
  else if (d.rewind) { S.runs[view.id] = Engine.rewind(run, +d.rewind); S.runs[view.id].shown = 'choice'; save(); sheet.hidden = true; sheet.innerHTML = ''; go({ n: 'read', id: view.id }); }
  else if (SHEETS[d.act]) { clearTimeout(clock); SHEETS[d.act](); } else if (ACT[d.act]) ACT[d.act]();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden && S.me) return closeSheet();
  if (view.n !== 'read' || !sheet.hidden) return;
  if (/^[1-9]$/.test(e.key)) $(`[data-pick="${e.key - 1}"]`)?.click();
  if (e.key === ' ' && document.activeElement === document.body) { e.preventDefault(); $('.say')?.click(); }
});
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && view.n === 'read') { const t = $('.stage').style; t.setProperty('--x', e.clientX / innerWidth - .5); t.setProperty('--y', e.clientY / innerHeight - .5); } });
const hot = globalThis.claude?.hot; hot?.snapshot?.(() => ({ view }));
const boot = d => { const v = d?.view; try { v?.n ? go({ ...v, err: '' }) : go({ n: 'home' }); } catch { go({ n: 'home' }); } };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
