// Картинки: img/hero/<имя>[-smile|-sad|-angry].webp — герой в рост без фона (все на одном холсте, макушка сверху),
// img/ava/<имя>.jpg — лицо, img/bg/<имя>.jpg — сцена для широкого экрана, img/bg/<имя>-p.jpg — для телефона.
// Вместо имени можно передать data:-адрес картинки, загруженной игроком.
const Art = (() => {
  const own = i => /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(i);
  const FILE = { calm: '', smile: '-smile', warm: '-smile', tense: '-angry', angry: '-angry', sad: '-sad' };
  const img = (src, cls) => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
  const hero = (i, mood) => own(i) ? i : `img/hero/${i}${FILE[mood] || ''}.webp`;
  return {
    hero,
    face: (i, mood = 'calm') => img(hero(i, mood), own(i) ? 'face raw' : 'face'),
    ava: i => img(own(i) ? i : `img/ava/${i}.jpg`, 'avi'),
    scene: (n = 'station') => `<picture><source media="(max-aspect-ratio:1/1)" srcset="img/bg/${n}-p.jpg"><img class="scene" src="img/bg/${n}.jpg" alt="" draggable="false"></picture>`,
    small: (n = 'station') => img(`img/bg/${n}-s.jpg`, 'scene'),
    load: (...src) => src.forEach(s => { new Image().src = s; }),
    scenes: ['station', 'archive', 'yard', 'cell', 'street', 'cafe', 'lake', 'shore', 'room', 'under', 'dam', 'tower', 'hall', 'library', 'woods'],
    moods: Object.keys(FILE), files: [...new Set(Object.values(FILE))],
  };
})();
if (typeof module !== 'undefined') module.exports = Art;
