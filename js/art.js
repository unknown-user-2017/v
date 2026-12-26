// Картинки: img/hero/<имя>.webp — герой без фона, img/ava/<имя>.jpg — лицо, img/bg/<имя>.jpg — сцена.
// Вместо имени можно передать data:-адрес картинки, загруженной игроком.
const Art = (() => {
  const own = i => /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(i);
  const img = (src, cls) => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
  return {
    face: (i, mood = 'calm') => own(i) ? img(i, 'face raw ' + mood) : img(`img/hero/${i}.webp`, 'face ' + mood),
    ava: i => img(own(i) ? i : `img/ava/${i}.jpg`, 'avi'),
    scene: n => img(`img/bg/${n || 'station'}.jpg`, 'scene'),
    scenes: ['station', 'archive', 'yard', 'cell', 'street', 'cafe', 'lake', 'shore', 'room', 'under', 'dam', 'tower', 'hall', 'library', 'woods'],
    moods: ['calm', 'smile', 'warm', 'tense', 'sad', 'angry'],
  };
})();
if (typeof module !== 'undefined') module.exports = Art;
