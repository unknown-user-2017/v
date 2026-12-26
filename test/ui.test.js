// node test/ui.test.js [папка для снимков] — проходит приложение в браузере, ответы модели подменены
const { chromium } = require('playwright'), assert = require('assert'), path = require('path');
const url = 'file://' + path.join(__dirname, '../index.html'), out = process.argv[2];

const mock = () => {
  window.asked = [];
  const json = async q => {
    asked.push(q);
    if (window.failNext) { window.failNext = 0; throw { code: 'rate_limited' }; }
    return { reply: '*смотрит на трос* Садись. <b>Чай</b> остыл.', mood: 'warm', trust: 1 };
  };
  window.claude = { use: async n => (n === 'sample' ? { json } : null) };
};

(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (viewport, withModel) => {
    const p = await (await b.newContext({ viewport, reducedMotion: 'reduce' })).newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(e.message));
    p.on('requestfailed', q => q.url().startsWith('file:') && errs.push('нет файла ' + q.url()));
    await p.route('https://**', r => r.abort());
    if (withModel) await p.addInitScript(mock);
    await p.goto(url);
    return p;
  };
  const shot = async (p, n) => { if (out) { await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${n}.png` }); } };
  const wide = async (p, n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'горизонтальная прокрутка: ' + n);

  const phone = async () => {
  const p = await open({ width: 390, height: 844 }, true);
  // читает до выбора с нужным текстом (или до финала), по пути берёт первый вариант
  const until = async want => {
    for (let i = 0; i < 250; i++) {
      if (await p.$('.fin')) return false;
      if (await p.$('[data-pick]')) {
        if (want && await p.$(`[data-pick]:has-text("${want}")`)) return true;
        await p.click('[data-pick="0"]');
      } else await p.click('.say');
    }
    throw Error('не дошли до: ' + want);
  };
  const say = async t => {
    const n = await p.locator('.m').count();
    await p.fill('#msg', t); await p.click('.send button');
    await p.waitForFunction(k => document.querySelectorAll('.m').length >= k + 2 && document.querySelector('[data-act=swipe]'), n);
  };
  const saved = () => p.evaluate(() => JSON.parse(localStorage['polnoch-v1']));

  await shot(p, 'home'); await wide(p, 'home');
  await p.click('[data-play=voda]'); await p.fill('#me-name', 'Аня'); await shot(p, 'name'); await p.click('#me .btn');
  await until('У вас дрожат'); await shot(p, 'choice');
  await until('Замереть'); await shot(p, 'timer');
  await p.click('[data-pick="1"]');
  const line = await p.textContent('.say');
  await p.click('[data-act=clues]'); await p.click('#sheet [data-act=close]');
  assert.equal(await p.textContent('.say'), line, 'лист не должен сдвигать сюжет');
  await until(null); await shot(p, 'fin'); await wide(p, 'fin');

  await p.click('.fin [data-chat="voda:mark"]');
  await say('Как ты?');
  assert.equal(await p.locator('.m b').count(), 0, 'разметка из ответа не должна срабатывать');
  assert((await p.evaluate(() => asked[0])).includes('вместе поднимались на колокольню'), 'герой помнит решения');
  await shot(p, 'chat1');
  await p.click('[data-act=swipe]'); await p.waitForSelector('[data-act=swipe]');
  assert.equal((await saved()).bonus['voda:mark'], 1, 'другой ответ не накручивает доверие');
  await p.evaluate(() => { window.failNext = 1; });
  await p.fill('#msg', 'Ещё'); await p.click('.send button');
  await p.click('[data-act=retry]'); await p.waitForSelector('[data-act=swipe]');

  await p.click('[data-act=leave]');
  assert.equal(await p.locator('.fin').count(), 1);
  await p.click('.fin [data-act=forks]'); await shot(p, 'forks');
  await p.click('[data-rewind="0"]');
  assert.equal(await p.locator('[data-pick]').count(), 3, 'развилка открылась');

  // закрытый вариант ведёт в чат и открывается после разговора
  await p.reload(); await p.click('[data-go=home]').catch(() => {});
  await p.click('[data-play=smena]');
  await until('А как у вас'); await p.click('[data-pick="1"]');
  await until('Без ордера'); await p.click('[data-pick="1"]');
  await until('Подойти к Константину'); await p.click('[data-pick="0"]');
  while (await p.$('.say')) await p.click('.say');
  await shot(p, 'locked');
  await p.click('[data-need=kostya]');
  await say('Правда?'); await say('А почему?');
  await p.click('[data-act=leave]');
  assert(await p.$('.opt .key'), 'вариант открылся'); await shot(p, 'unlocked');

  // свой персонаж
  await p.click('[data-go=home]'); await p.click('nav [data-go=make]'); await shot(p, 'make'); await wide(p, 'make');
  await p.fill('#mk-name', 'Лев'); await p.fill('#mk-role', 'школьник, 16 лет');
  await p.fill('#mk-persona', 'Тихий'); await p.fill('#mk-hello', '*кивает* Привет.');
  await p.click('#mk button.btn'); assert(await p.$('#mk'), 'младше 18 нельзя');
  await p.setInputFiles('#mk-file', path.join(__dirname, '../img/bg/cafe.jpg'));
  await p.waitForSelector('.pv .face.raw');
  await p.fill('#mk-role', 'капитан трамвая, 29 лет'); await p.click('#mk button.btn');
  await p.waitForSelector('.chat'); await shot(p, 'own');
  assert((await saved()).own[0].img.startsWith('data:image/jpeg'), 'своя картинка сохранилась');
  await p.click('[data-act=leave]'); await shot(p, 'cast'); await wide(p, 'cast');

  };

  // компьютер, модели нет
  const desktop = async () => {
  const d = await open({ width: 1280, height: 800 });
  await shot(d, 'd-home');
  await d.click('[data-play=smena]'); await d.fill('#me-name', 'Лев'); await d.check('#me input[value=m]'); await d.click('#me .btn');
  for (let i = 0; i < 6; i++) await d.click('.say');
  await shot(d, 'd-read');
  await d.click('[data-go=home]'); await d.click('[data-play=eho]');
  while (!await d.$('[data-pick]')) await d.click('.say');
  await d.click('[data-pick="0"]'); while (!await d.$('[data-pick]')) await d.click('.say');
  await shot(d, 'd-eho');
  await d.click('[data-go=home]'); await d.click('nav [data-go=make]'); await shot(d, 'd-make');
  await d.click('nav [data-go=cast]'); await d.click('[data-chat]'); await d.waitForSelector('.note'); await shot(d, 'd-chat');

  };

  // новая история на телефоне: героиня сама появляется в кадре, когда говорит
  const lead = async () => {
    const p = await open({ width: 390, height: 844 });
    await p.click('[data-play=eho]'); await p.fill('#me-name', 'Райли'); await p.click('#me .btn');
    let saw = false;
    for (let i = 0; i < 60 && !await p.$('.fin'); i++) {
      if (await p.$('[data-pick]')) { await p.click('[data-pick="0"]'); continue; }
      if (await p.$('.say.mine')) { saw = true; assert((await p.getAttribute('.who img:last-child', 'src')).includes('heroine')); await shot(p, 'e-me'); }
      if (await p.$('.say h3:has-text("Нора")') ) await shot(p, 'e-nora');
      if (await p.$('.say h3:has-text("Эмма")') ) await shot(p, 'e-emma');
      if (await p.$('.say h3:has-text("Кай")') ) await shot(p, 'e-kai');
      await p.click('.say');
    }
    assert(saw);
  };

  await Promise.all([phone(), desktop(), lead()]);
  assert.deepEqual(errs, []);
  console.log('✓ интерфейс');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
