// Картинки: img/hero/<имя>[-эмоция].webp — герой по пояс без фона, холст 13:19,
// img/ava/<имя>.jpg — лицо, img/bg/<имя>.jpg — сцена для широкого экрана, img/bg/<имя>-p.jpg — для телефона.
// Вместо имени можно передать data:-адрес картинки, загруженной игроком.
const Art = (() => {
  const own = i => /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(i);
  const MOODS = ['calm', 'smile', 'warm', 'tense', 'sad', 'angry'];
  const FULL = ['heroine', 'kai']; // шесть поз и эмоций, у остальных пока один портрет
  const img = (src, cls) => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
  const hero = (i, mood) => own(i) ? i : `img/hero/${i}${FULL.includes(i) && mood && mood !== 'calm' ? '-' + mood : ''}.webp`;
  return {
    hero,
    face: (i, mood = 'calm') => img(hero(i, mood), own(i) ? 'face raw' : FULL.includes(i) ? 'face' : 'face old ' + mood),
    ava: i => img(own(i) ? i : `img/ava/${i}.jpg`, 'avi'),
    scene: (n = 'station') => `<picture><source media="(max-aspect-ratio:1/1)" srcset="img/bg/${n}-p.jpg"><img class="scene" src="img/bg/${n}.jpg" alt="" draggable="false"></picture>`,
    small: (n = 'station') => img(`img/bg/${n}-s.jpg`, 'scene'),
    load: (...src) => src.forEach(s => { new Image().src = s; }),
    scenes: ['station', 'archive', 'yard', 'cell', 'street', 'cafe', 'lake', 'shore', 'room', 'under', 'dam', 'tower', 'hall', 'library', 'woods'],
    moods: MOODS,
  };
})();
if (typeof module !== 'undefined') module.exports = Art;
