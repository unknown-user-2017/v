// Вся графика рисуется кодом: портреты (Art.face) и фоны (Art.scene).
const Art = (() => {
  let uid = 0;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // ---------- Портреты ----------
  // brow: [внутренний край, внешний край], eye: раскрытие глаза, mouth: изгиб губ
  const MOODS = {
    calm:  { brow: [0, 0],   eye: 1,    mouth: 1 },
    smile: { brow: [-3, 0],  eye: .82,  mouth: 9 },
    warm:  { brow: [-4, 2],  eye: .74,  mouth: 6, blush: 1 },
    tense: { brow: [4, -2],  eye: 1.08, mouth: -2 },
    sad:   { brow: [-7, 4],  eye: .8,   mouth: -5 },
    angry: { brow: [8, -4],  eye: .86,  mouth: -4 },
  };
  const HAIR = {
    crop: { f: 'M130 192C106 128 134 80 180 82C192 62 226 62 238 78C282 84 294 140 270 192C267 168 262 154 255 146C244 152 232 148 224 138C216 150 200 152 192 140C182 154 164 154 156 146C144 154 135 168 131 188Z' },
    swept: { b: 'M122 200C106 110 148 74 204 76C268 78 294 122 280 226C276 252 264 262 254 254L146 254C134 260 126 240 122 200Z',
      f: 'M130 214C122 160 140 124 178 110C196 134 246 132 262 166C268 182 268 204 268 222C290 162 276 78 200 78C136 78 108 134 130 214Z' },
    slick: { b: 'M244 220C300 270 300 380 262 452C258 396 246 330 226 280Z',
      f: 'M131 196C112 120 146 70 206 70C264 70 290 120 269 196C264 156 248 130 222 124L200 140L178 124C152 130 137 156 131 192Z' },
    shag: { b: 'M118 246C96 120 142 70 204 72C270 72 306 124 284 246L296 276L266 262L258 284L240 250L160 250L140 286L132 262L104 278Z',
      f: 'M128 222C116 160 126 126 158 112C156 132 160 146 168 156C172 138 184 128 198 122C198 140 206 152 216 160C218 144 224 134 234 126C250 140 266 158 270 222C296 160 282 76 204 74C122 74 104 150 128 222Z' },
    bob: { b: 'M110 304C94 120 138 70 202 70C270 70 306 120 290 304C268 318 246 310 238 296L162 296C152 312 130 316 110 304Z',
      f: 'M134 232C128 168 146 128 176 112C196 144 246 150 263 186C267 204 262 246 268 288C300 210 294 74 202 74C108 74 98 204 130 290C136 270 137 254 134 232Z' },
    long: { b: 'M108 230C96 116 140 68 202 68C268 68 306 116 294 230C290 290 326 340 306 440C298 480 262 470 248 440L152 440C138 474 100 480 94 436C80 340 112 300 108 230Z',
      f: 'M134 226C128 166 158 132 202 112C244 132 272 166 266 226C268 270 282 300 276 348C312 270 304 72 202 72C98 72 92 270 124 348C120 300 134 270 134 226Z' },
  };
  const COATS = {
    parka: (c, d) => `<path d="M150 344L200 432L250 344L276 374L214 560H186L124 374Z" fill="${d}"/><path d="M200 432V560" stroke="${c.trim}" stroke-width="5"/><path d="M150 344L200 432L176 452L118 376ZM250 344L200 432L224 452L282 376Z" fill="${c.trim}"/>`,
    shirt: (c, d) => `<path d="M160 350L200 414L240 350L226 340H174Z" fill="var(--sk)"/><path d="M158 346L200 416L170 438L140 368ZM242 346L200 416L230 438L260 368Z" fill="${c.trim}"/><path d="M200 416V560" stroke="${d}" stroke-width="4"/><circle cx="206" cy="466" r="4" fill="${d}"/><circle cx="206" cy="520" r="4" fill="${d}"/>`,
    suit: (c, d) => `<path d="M156 348L200 470L244 348L226 338H174Z" fill="${c.trim}"/><path d="M190 372H210L216 388L208 470H192L184 388Z" fill="${d}"/><path d="M152 346L200 480L170 500L108 384ZM248 346L200 480L230 500L292 384Z" fill="${d}"/><path d="M200 480V560" stroke="${d}" stroke-width="4"/>`,
    hoodie: (c, d) => `<path d="M136 372C146 334 254 334 264 372C258 414 228 430 200 430C172 430 142 414 136 372Z" fill="${d}"/><path d="M160 360C170 344 230 344 240 360C236 388 218 402 200 402C182 402 164 388 160 360Z" fill="var(--sk)"/><path d="M178 424V488M222 424V480" stroke="${c.trim}" stroke-width="5" stroke-linecap="round"/>`,
    dress: (c, d) => `<path d="M146 372C160 350 178 352 178 340H222C222 352 240 350 254 372C250 424 220 444 200 444C180 444 150 424 146 372Z" fill="var(--sk)"/><path d="M152 396C168 440 232 440 248 396" fill="none" stroke="${c.trim}" stroke-width="3"/><circle cx="200" cy="431" r="7" fill="${c.trim}"/>`,
  };
  const dark = (h, k = .62) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const lite = (h, k = .25) => '#' + [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');

  function face(c, mood = 'calm', crop) {
    const m = MOODS[mood] || MOODS.calm, id = 'f' + (++uid), H = HAIR[c.hair] || HAIR.crop, man = c.build === 'm';
    const sh = dark(c.skin, .74), line = dark(c.skin, .38), hd = dark(c.hairColor, .55), hl = lite(c.hairColor, .22), cd = dark(c.coat, .6);
    const F = man
      ? 'M133 172C132 216 136 246 155 268C172 288 186 298 200 298C214 298 228 288 245 268C264 246 268 216 267 172C264 104 136 104 133 172Z'
      : 'M136 172C134 216 145 246 170 272C184 287 192 292 200 292C208 292 216 287 230 272C255 246 266 216 264 172C262 106 138 106 136 172Z';
    const B = man
      ? 'M22 560C26 420 84 384 160 354L240 354C316 384 374 420 378 560Z'
      : 'M62 560C66 440 104 392 170 362L230 362C296 392 334 440 338 560Z';
    const nw = man ? 41 : 29, h = 13 * m.eye * (man ? .86 : 1.08);
    const eye = (x, s) => {
      const y = 204, a = x - 21 * s, b = x + 24 * s;
      return `<clipPath id="${id}${s > 0 ? 'r' : 'l'}"><path d="M${a} ${y + 3}Q${x - 2 * s} ${y - h * 1.35} ${b} ${y - 2}Q${x + 3 * s} ${y + h * 1.05} ${a} ${y + 3}Z"/></clipPath>
      <g clip-path="url(#${id}${s > 0 ? 'r' : 'l'})"><path d="M${x - 24} 180h48v48h-48z" fill="#f4ece6"/><circle cx="${x}" cy="${y - 1}" r="11.4" fill="${c.eyes}"/><circle cx="${x}" cy="${y - 1}" r="11.4" fill="none" stroke="${dark(c.eyes, .45)}" stroke-width="2.4"/><circle cx="${x}" cy="${y - 1}" r="5.2" fill="#120c12"/><path d="M${x - 24} 184h48v${15 - h * .5}q-24 -7 -48 0z" fill="#2a1822" opacity=".35"/><circle cx="${x - 3.5}" cy="${y - 5}" r="2.8" fill="#fff"/></g>
      <path d="M${a} ${y + 3}Q${x - 2 * s} ${y - h * 1.35} ${b} ${y - 2}${man ? '' : `l${6 * s} -5`}" fill="none" stroke="#1d1018" stroke-width="${man ? 3.6 : 4.6}" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${x - 10 * s} ${y + h * .8}Q${x + 4 * s} ${y + h} ${b - 3 * s} ${y + 2}" fill="none" stroke="${line}" stroke-width="1.4" opacity=".6"/>
      <path d="M${x - 17 * s} ${y - 14 - h * .55}Q${x} ${y - 18 - h * .55} ${x + 17 * s} ${y - 9 - h * .4}" fill="none" stroke="${line}" stroke-width="1.6" opacity=".55"/>`;
    };
    const brow = s => { const x = 200 + 32 * s, i = 178 + m.brow[0], o = 180 + m.brow[1], w = man ? 7 : 4.6;
      return `<path d="M${x - 19 * s} ${i}Q${x + 4 * s} ${Math.min(i, o) - 10} ${x + 25 * s} ${o}Q${x + 4 * s} ${Math.min(i, o) - 10 + w} ${x - 18 * s} ${i + w}Z" fill="${hd}"/>`; };
    const mw = (man ? 20 : 17) + Math.max(0, m.mouth) * .6, my = 260, k = m.mouth, lip = c.lips || dark(c.skin, .8).replace(/^#(..)(..)(..)$/, (_, R, g, b) => '#' + R + dark('#' + g + b + '00', .8).slice(1, 5));
    const mouth = `<path d="M${200 - mw} ${my - k * .45}Q190 ${my - 6 + k * .2} 200 ${my - 3 + k * .3}Q210 ${my - 6 + k * .2} ${200 + mw} ${my - k * .45}Q200 ${my + 11 + k * .9} ${200 - mw} ${my - k * .45}Z" fill="${lip}"/><path d="M${200 - mw - 1} ${my - k * .5}Q200 ${my + 2 + k * .9} ${200 + mw + 1} ${my - k * .5}" fill="none" stroke="${dark(lip, .5)}" stroke-width="2.4" stroke-linecap="round"/>`;
    const x = c.extra || [], has = e => x.includes(e);
    return `<svg class="face" viewBox="${crop ? '92 76 216 216' : '0 46 400 470'}" style="--sk:${c.skin}" aria-hidden="true"><defs><clipPath id="${id}f"><path d="${F}"/></clipPath><clipPath id="${id}b"><path d="${B}"/></clipPath><clipPath id="${id}h"><path d="${H.f}"/></clipPath></defs>
    ${H.b ? `<path d="${H.b}" fill="${hd}"/>` : ''}
    <g transform="translate(200 322) scale(.92) translate(-200 -347)"><path d="M${200 - nw} 250V352Q200 412 ${200 + nw} 352V250Z" fill="${sh}"/>
    <path d="${B}" fill="${c.coat}"/><g clip-path="url(#${id}b)"><path d="M236 340C262 420 258 500 280 560H400V340Z" fill="${cd}" opacity=".55"/></g>
    ${c.coatType === 'dress' || c.coatType === 'hoodie' || c.coatType === 'shirt' ? '' : `<path d="M${200 - nw - 10} 352L200 430L${200 + nw + 10} 352Z" fill="${c.skin}"/>`}
    ${(COATS[c.coatType] || COATS.shirt)(c, cd)}
    <path d="M${200 - nw} 300V350Q200 392 ${200 + nw} 350V300Z" fill="${c.skin}"/><path d="M${200 - nw} 282Q200 344 ${200 + nw} 282V346Q214 372 200 362Q176 350 ${200 - nw} 322Z" fill="${sh}"/></g>
    <path d="M136 188C120 180 118 206 126 222C130 232 138 232 141 226ZM264 188C280 180 282 206 274 222C270 232 262 232 259 226Z" fill="${sh}"/>
    <path d="${F}" fill="${c.skin}"/>
    <g clip-path="url(#${id}f)"><path d="M224 90C236 150 222 190 246 214C258 232 226 262 214 310H290V90Z" fill="${sh}" opacity=".6"/><path d="${H.f}" transform="translate(5 13)" fill="${sh}" opacity=".75"/>
    ${m.blush || has('blush') ? '<ellipse cx="158" cy="234" rx="19" ry="9" fill="#e0465a" opacity=".3"/><ellipse cx="242" cy="234" rx="19" ry="9" fill="#e0465a" opacity=".3"/>' : ''}
    ${has('stubble') ? `<path d="M133 216C150 250 168 246 178 242Q200 236 222 242C232 246 250 250 267 216V310H133Z" fill="${hd}" opacity=".2"/>` : ''}
    ${has('freckles') ? [[152, 228], [161, 234], [170, 228], [158, 241], [230, 228], [240, 234], [249, 227], [243, 242], [194, 226], [206, 229]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.9" fill="${dark(c.skin, .6)}" opacity=".75"/>`).join('') : ''}</g>
    ${eye(168, -1)}${eye(232, 1)}${brow(-1)}${brow(1)}
    <path d="M204 206C208 222 213 232 210 240Q202 246 193 240" fill="none" stroke="${line}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><path d="M196 208L193 234L199 238Z" fill="${lite(c.skin, .4)}" opacity=".5"/>
    ${mouth}<path d="M190 ${man ? 279 : 276}q10 5 20 0" fill="none" stroke="${line}" stroke-width="1.8" opacity=".4" stroke-linecap="round"/>
    ${has('scar') ? `<path d="M236 166L247 192M249 214L254 232" stroke="${lite(c.skin, .6)}" stroke-width="3.4" stroke-linecap="round"/>` : ''}
    <path d="${H.f}" fill="${c.hairColor}"/><g clip-path="url(#${id}h)"><path d="M232 60C282 100 276 180 262 300H320V60Z" fill="${hd}" opacity=".6"/><path d="M142 134C152 108 176 94 208 94M136 156C142 132 150 122 160 114" fill="none" stroke="${hl}" stroke-width="6" stroke-linecap="round" opacity=".75"/></g>
    ${has('glasses') ? '<g fill="#fff2" stroke="#20141c" stroke-width="3.6"><rect x="142" y="186" width="48" height="36" rx="14"/><rect x="210" y="186" width="48" height="36" rx="14"/><path d="M190 200q10 -6 20 0M142 198l-10 -4M258 198l10 -4" fill="none"/></g>' : ''}
    ${has('earring') ? '<circle cx="129" cy="236" r="5" fill="none" stroke="#f3c65f" stroke-width="3"/>' : ''}
    ${has('drops') ? '<g fill="#bfe6f2" opacity=".85"><path d="M118 330q-7 13 0 17q7 -4 0 -17M284 360q-7 13 0 17q7 -4 0 -17M150 236q-4 8 0 11q4 -3 0 -11M134 402q-6 12 0 15q6 -3 0 -15"/></g>' : ''}
    </svg>`;
  }

  // ---------- Фоны (1600×1000, важное держим в центре: телефон видит середину) ----------
  const svg = (g, body) => `<svg class="scene" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${g}</defs>${body}</svg>`;
  const lg = (id, ...s) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${s.map((c, i) => `<stop offset="${i / (s.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const glow = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".9"/><stop offset=".35" stop-color="${c}" stop-opacity=".3"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const G = (id, x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;

  function town(id, p) {
    const r = rng(77), house = (x, y, w, h, a, b) => `<path d="M${x} ${y}V${y - h}L${x + w * .42} ${y - h - w * .42}L${x + w} ${y - h}V${y}Z" fill="${a}"/><path d="M${x + w * .42} ${y - h - w * .42}L${x + w} ${y - h}V${y}H${x + w * .7}V${y - h}Z" fill="${b}"/>` +
      [0, 1].map(i => `<rect x="${x + w * (.12 + i * .28)}" y="${y - h * .72}" width="${w * .16}" height="${h * .3}" fill="${p.hole}"/>`).join('');
    let far = '', near = '';
    for (let i = 0; i < 17; i++) far += house(i * 98 - 30 + r() * 30, 606, 58 + r() * 34, 34 + r() * 34, p.far, p.far2);
    [[40, 150, 90], [250, 170, 110], [1120, 180, 112], [1350, 170, 96]].forEach(q => near += house(q[0], 720, q[1], q[2], p.near, p.near2));
    let mud = '';
    for (let i = 0; i < 26; i++) { const y = 730 + r() * 260, w = 60 + (y - 700) * (.5 + r()); mud += `<ellipse cx="${r() * 1600}" cy="${y}" rx="${w}" ry="${w * .07}" fill="${p.pool}" opacity="${.25 + r() * .5}"/>`; }
    return svg(lg(id + 's', ...p.sky) + lg(id + 'm', p.mud, p.mud2) + glow(id + 'g', p.sun) + glow(id + 'w', '#ffd27a'),
      `<rect width="1600" height="1000" fill="url(#${id}s)"/>${G(id + 'g', p.sx, 520, 520)}
      <path d="M0 470C200 400 340 450 520 420C700 380 860 460 1060 410C1240 370 1420 440 1600 400V640H0Z" fill="${p.hill}"/>
      <path d="M0 540C260 500 460 550 740 520C1040 490 1300 550 1600 510V660H0Z" fill="${p.hill2}"/>${far}
      <path d="M600 610V330L642 210L684 330V610Z" fill="${p.near}"/><path d="M642 210L684 330V610H656V330Z" fill="${p.near2}"/><path d="M620 410V370a22 22 0 0 1 44 0v40Z" fill="${p.sky[p.sky.length - 1]}"/><path d="M642 210V168M630 184H654" stroke="${p.near2}" stroke-width="6"/>
      <rect x="0" y="600" width="1600" height="400" fill="url(#${id}m)"/>${near}
      <g><path d="M850 726V580L926 500L1024 580V726Z" fill="${p.near}"/><path d="M926 500L1024 580V726H970V580Z" fill="${p.near2}"/>${G(id + 'w', 912, 640, 130)}<rect x="890" y="612" width="44" height="56" fill="#ffdf94"/><path d="M912 612V668M890 638H934" stroke="${p.near2}" stroke-width="5"/></g>
      ${mud}<path d="M905 740L880 1000H960L922 740Z" fill="#ffd27a" opacity=".16"/>
      <path d="M0 860C160 820 260 900 420 890L360 1000H0ZM1600 830C1440 830 1380 900 1220 910L1260 1000H1600Z" fill="${p.near2}"/>
      <g stroke="${p.near2}" stroke-width="7" stroke-linecap="round" fill="none"><path d="M480 740V560M480 600L440 560M480 640L524 590M1210 760V620M1210 660L1250 626"/></g>`);
  }
  const SC = {
    lake: () => town('lk', { sky: ['#17394a', '#4d7f8c', '#f0b9a0'], sun: '#ffd9b8', sx: 1000, hill: '#4b7480', hill2: '#345966', far: '#2c4c58', far2: '#213c47', near: '#223c46', near2: '#152a33', hole: '#0e1e26', mud: '#4a4e4c', mud2: '#1b2629', pool: '#d9a898' }),
    shore: () => town('sh', { sky: ['#1b1230', '#7a2d4e', '#ff7a52'], sun: '#ff9a5c', sx: 760, hill: '#5b2546', hill2: '#431b3a', far: '#371633', far2: '#290f29', near: '#2a1029', near2: '#19091c', hole: '#0f0512', mud: '#54243c', mud2: '#170a1a', pool: '#ff7a52' }),
    room: () => room('rm', false), under: () => room('un', true),
    dam: () => { const r = rng(5); let l = '', t = '';
      for (let i = 0; i < 40; i++) { const on = r(); l += `<circle cx="${150 + (i % 20) * 68}" cy="${806 + (i / 20 | 0) * 44}" r="9" fill="${on > .8 ? '#ff5a4a' : on > .5 ? '#ffd27a' : '#1a2b33'}"/>`; }
      for (let i = 0; i < 13; i++) t += `<path d="M${i % 3 ? 1010 : 990} ${190 + i * 34}H1044" stroke="#10222b" stroke-width="5"/>`;
      return svg(lg('dms', '#0b1c26', '#24566a', '#7fb0b4') + lg('dmc', '#8ba0a2', '#39525a') + glow('dmg', '#ff5a4a'),
        `<rect width="1600" height="1000" fill="#16272f"/><path d="M90 90H1510V640H90Z" fill="url(#dms)"/><path d="M90 420C500 380 800 440 1510 360V640H90Z" fill="#1c4150"/>
        <path d="M90 300L820 380V640H90Z" fill="url(#dmc)"/><path d="M90 300L820 380V400L90 326Z" fill="#c2cfcd"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${180 + i * 130} ${360 + i * 13}h52V640h-52Z" fill="#2b4650"/>`).join('')}
        <path d="M90 90H1510V640H90ZM560 90V640M1110 90V640" fill="none" stroke="#0c181e" stroke-width="22"/>
        ${G('dmg', 1010, 300, 260)}<rect x="960" y="150" width="104" height="510" rx="16" fill="#dfe6e2"/><rect x="976" y="174" width="20" height="456" fill="#a9bcbb"/><rect x="976" y="300" width="20" height="330" fill="#e2483c"/>${t}
        <path d="M0 720L1600 720V1000H0Z" fill="#0e1b22"/><path d="M60 740H1540L1600 1000H0Z" fill="#22363f"/>${l}<rect x="640" y="780" width="250" height="100" rx="10" fill="#0c181e"/><path d="M660 850L710 830L750 842L800 806L870 800" fill="none" stroke="#7fe0d0" stroke-width="5"/>`); },
    tower: () => { let s = ''; for (let i = 0; i < 9; i++) s += `<path d="M${330 + i * 34} ${940 - i * 84}H${560 + i * 26}V${962 - i * 84}H${330 + i * 34}Z" fill="${i % 2 ? '#5a3a34' : '#6b463c'}"/>`;
      return svg(lg('tws', '#ffb18a', '#d8636a') + lg('tww', '#2a1626', '#4a2a36') + glow('twg', '#ffb18a'),
        `<rect width="1600" height="1000" fill="url(#tww)"/>${[...Array(14)].map((_, i) => `<path d="M0 ${70 * i + 20}H1600" stroke="#1c0e1a" stroke-width="4" opacity=".5"/>`).join('')}
        ${[250, 690, 1130].map(x => `<path d="M${x} 480V260a110 110 0 0 1 220 0V480Z" fill="url(#tws)"/><path d="M${x + 160} 170Q${x + 220} 200 ${x + 220} 260V480H${x + 180}V260Q${x + 180} 210 ${x + 160} 170Z" fill="#1c0e1a"/>`).join('')}
        ${G('twg', 800, 330, 480)}<path d="M690 260H910L1200 1000H400Z" fill="#ffb18a" opacity=".13"/><path d="M0 90H1600V140H0ZM0 500H1600V540H0Z" fill="#1c0e1a"/><path d="M150 0L250 0L620 540H520Z" fill="#251320"/>${s}
        <path d="M800 140C812 320 780 480 806 700C812 760 796 800 802 830" stroke="#d9b48c" stroke-width="11" fill="none"/><path d="M790 826H814L820 900H784Z" fill="#b98f68"/>
        <g stroke="#e9cdb8" stroke-width="5" stroke-linecap="round" opacity=".75">${[...Array(21)].map((_, i) => `<path d="M${1010 + (i % 7) * 20 + (i / 7 | 0) * 4} ${600 + (i / 7 | 0) * 76}v44"/>`).join('')}</g>`); },
    cafe: () => { const r = rng(31); let c = '', b = '';
      for (let i = 0; i < 60; i++) c += `<rect x="${300 + r() * 980}" y="${210 + r() * 260}" width="10" height="14" fill="${r() > .5 ? '#ffd38a' : '#f2738c'}" opacity="${.3 + r() * .6}"/>`;
      for (let i = 0; i < 13; i++) { const h = 50 + r() * 60; b += `<path d="M${60 + i * 34} ${600 - h}h22v${h}h-22z" fill="${['#e4567a', '#ffce7a', '#6d8fd6', '#f3e2dc'][i % 4]}"/>`; }
      return svg(lg('cfn', '#140b2c', '#47204f', '#a3405f') + lg('cfw', '#3a1431', '#5e2140') + glow('cfg', '#ffc56e'),
        `<rect width="1600" height="1000" fill="url(#cfw)"/><rect x="290" y="120" width="1000" height="470" fill="url(#cfn)"/><path d="M290 480V360H380V300H470V400H560V260H660V380H760V320H850V420H940V240H1040V350H1130V300H1220V400H1290V590H290Z" fill="#22103a"/>${c}<circle cx="1120" cy="190" r="34" fill="#ffe9c9"/>
        <path d="M290 120H1290V590H290ZM620 120V590M960 120V590" fill="none" stroke="#1d0a1c" stroke-width="20"/>
        <rect x="40" y="600" width="470" height="16" fill="#1d0a1c"/>${b}<path d="M1340 240H1540V640H1340Z" fill="#1d0a1c"/><path d="M1326 226C1400 260 1480 214 1554 232L1562 650C1500 610 1440 690 1318 640Z" fill="#b9a7c4"/><path d="M1380 244C1396 380 1370 520 1392 650M1470 232C1460 380 1490 500 1476 640" stroke="#7d6a90" stroke-width="7" fill="none"/>
        ${[420, 800, 1180].map(x => `<path d="M${x} 0V150" stroke="#1d0a1c" stroke-width="6"/>${G('cfg', x, 220, 300)}<path d="M${x - 70} 214Q${x - 60} 140 ${x} 140Q${x + 60} 140 ${x + 70} 214Z" fill="#e4567a"/><path d="M${x + 14} 142Q${x + 60} 146 ${x + 70} 214H${x + 34}Z" fill="#a93457"/><ellipse cx="${x}" cy="214" rx="70" ry="9" fill="#ffe3a8"/>`).join('')}
        <path d="M0 740H1600V1000H0Z" fill="#2a0e22"/><path d="M0 720H1600V764H0Z" fill="#c76a52"/><path d="M0 752H1600V764H0Z" fill="#7e3a3c"/>
        <g><path d="M1010 540H1270V720H1010Z" fill="#d9d3dc"/><path d="M1190 540H1270V720H1190Z" fill="#8f8299"/><path d="M1000 516H1280V548H1000Z" fill="#5d5068"/><circle cx="1060" cy="586" r="17" fill="#fff"/><path d="M1060 586l8 -9" stroke="#d2324d" stroke-width="4"/><path d="M1070 640h60v14h-20v14h-20v-14h-20z" fill="#2a1a2c"/><path d="M1078 690h44v30h-44z" fill="#fff"/></g>
        <path d="M330 676h70v44h-70zM400 686q26 0 20 16q-4 12 -20 10" fill="#f3e2dc" stroke="#f3e2dc" stroke-width="3"/><path d="M350 660q-10 -20 4 -36q12 -16 2 -34M380 660q-8 -18 4 -32" stroke="#fff" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>`); },
    street: () => { const r = rng(91); let w = '', rain = '';
      for (let i = 0; i < 70; i++) { const L = r() > .5; w += `<rect x="${L ? 20 + r() * 420 : 1140 + r() * 420}" y="${60 + r() * 520}" width="24" height="36" fill="${r() > .4 ? '#ffc977' : '#5a3b78'}" opacity="${.3 + r() * .6}"/>`; }
      for (let i = 0; i < 90; i++) { const x = r() * 1700, y = r() * 1000; rain += `M${x} ${y}l-9 46`; }
      return svg(lg('sts', '#0e0a26', '#3a1c4e', '#8b3560') + lg('str', '#2a1540', '#0f0820') + glow('stg', '#ff6f91') + glow('sty', '#ffc977'),
        `<rect width="1600" height="1000" fill="url(#sts)"/><path d="M0 0H470V700H0ZM1130 0H1600V700H1130Z" fill="#1a0e30"/><path d="M470 160L560 240V690H470ZM1130 160L1050 230V690H1130Z" fill="#120823"/>${w}
        <path d="M560 330H1050V700H560Z" fill="#2c1536"/>${G('sty', 800, 560, 360)}<path d="M600 470H1010V680H600Z" fill="#ffcf85"/><path d="M600 470H1010V680H600ZM740 470V680M870 470V680" fill="none" stroke="#1a0b20" stroke-width="12"/><path d="M650 680v-70a22 22 0 0 1 44 0v70zM930 680v-54a18 18 0 0 1 36 0v54z" fill="#6b2c3e"/>
        <path d="M580 440H1030L1056 500H554Z" fill="#d2405f"/>${[0, 1, 2, 3].map(i => `<path d="M${640 + i * 112} 440h56l${i * 6 - 6} 60h-60z" fill="#f7dcd6"/>`).join('')}${G('stg', 805, 385, 230)}<text x="805" y="404" text-anchor="middle" font-family="Yeseva One,serif" font-size="58" fill="#ffd4dc">Полночь</text>
        <path d="M0 700H1600V1000H0Z" fill="url(#str)"/><path d="M640 700H980L1080 1000H540Z" fill="#ffcf85" opacity=".22"/><path d="M700 720H900L930 860H680Z" fill="#ff6f91" opacity=".18"/><path d="M210 700V260H300" stroke="#0b0618" stroke-width="12" fill="none"/>${G('sty', 306, 280, 190)}<path d="M276 256h62l10 26h-82z" fill="#ffe3a8"/><path d="${rain}" stroke="#d8c8ff" stroke-width="2.5" opacity=".35"/>`); },
  };
  function room(id, wet) {
    const w = wet ? ['#1b2f3c', '#24485a'] : ['#6a3a34', '#8e5142'], d = wet ? '#0d1c26' : '#33191c', lamp = wet ? '#9fe3e0' : '#ffd27a';
    const fish = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})" d="M0 0C24 -22 66 -20 86 0L112 -18V18L86 0C66 20 24 22 0 0Z" fill="#0b2b3a"/>`;
    return svg(lg(id + 'w', ...w) + lg(id + 'n', ...(wet ? ['#0d5566', '#0a2f45'] : ['#5f97a0', '#f0b9a0'])) + glow(id + 'g', lamp),
      `<rect width="1600" height="1000" fill="url(#${id}w)"/>${[...Array(27)].map((_, i) => `<path d="M${i * 62} 0V780" stroke="${d}" stroke-width="3" opacity=".25"/>`).join('')}
      <rect x="360" y="130" width="420" height="430" fill="url(#${id}n)"/>${wet ? `<path d="M360 130L470 130L620 560H440ZM590 130H650L780 440V560H760Z" fill="#7fe0d8" opacity=".16"/>${fish(430, 250, 1)}${fish(700, 360, -.8)}${fish(560, 450, .6)}<g fill="none" stroke="#bff3ee" stroke-width="3" opacity=".7"><circle cx="500" cy="380" r="9"/><circle cx="518" cy="350" r="6"/><circle cx="506" cy="322" r="4"/></g><path d="M600 560C580 500 630 480 604 420M680 560C700 520 660 500 690 460" stroke="#0b3a3e" stroke-width="12" fill="none"/>` : '<path d="M360 420C460 390 560 430 780 400V560H360Z" fill="#47595c"/><path d="M620 420V300L644 250L668 300V420Z" fill="#2c4148"/>'}
      <path d="M360 130H780V560H360ZM570 130V560M360 330H780" fill="none" stroke="${d}" stroke-width="20"/><path d="M310 100C380 130 400 380 330 620H270V100ZM830 100C760 130 740 380 810 620H870V100Z" fill="${wet ? '#3f6f7c' : '#d9b7a2'}"/><path d="M290 100V620M345 160V560M850 100V620M795 160V560" stroke="${d}" stroke-width="5" opacity=".3"/>
      <g transform="translate(940 230)"><rect width="150" height="190" fill="${d}"/><rect x="14" y="14" width="122" height="162" fill="#e9dccb"/><circle cx="75" cy="78" r="26" fill="#8a7466"/><path d="M30 176C32 128 52 112 75 112C98 112 118 128 120 176Z" fill="#8a7466"/></g>
      <path d="M800 0V120" stroke="${d}" stroke-width="7"/>${G(id + 'g', 800, 230, 460)}<path d="M690 226C700 130 760 112 800 112C840 112 900 130 910 226Z" fill="${wet ? '#5f9fa3' : '#e58a4e'}"/><path d="M830 114C870 122 902 150 910 226H862Z" fill="${wet ? '#3c7078' : '#b65b34'}"/><ellipse cx="800" cy="226" rx="110" ry="13" fill="#fff1c9"/>
      <path d="M1220 340H1500V800H1220Z" fill="${d}"/><path d="M1240 360H1360V560H1240ZM1374 360H1484V560H1374Z" fill="${w[1]}"/><path d="M1256 540h20v-60h-20zM1290 540h30v-40h-30zM1390 540h60v-24h-60z" fill="#e9dccb" opacity=".7"/>
      <rect y="780" width="1600" height="220" fill="${d}"/><path d="M380 700H1220L1300 780H300Z" fill="${wet ? '#d3e8e6' : '#f1e2cf'}"/><path d="M300 780H1300V880L1240 850L1180 884L1110 852L1040 884L960 850L880 884L800 852L720 884L640 850L560 884L480 852L400 884L300 850Z" fill="${wet ? '#92b7ba' : '#c9a88f'}"/>
      <g><ellipse cx="560" cy="742" rx="66" ry="16" fill="#fff"/><path d="M526 690H594Q592 736 560 738Q528 736 526 690Z" fill="#cf4a4a"/><ellipse cx="560" cy="690" rx="34" ry="8" fill="#7a3a1e"/><path d="M1000 660h74l12 76h-98z" fill="#eadfd2"/><path d="M1050 660h24l12 76h-28z" fill="#b9a797"/><path d="M548 676q-12 -22 4 -40q12 -16 2 -36M572 676q-8 -20 6 -34" stroke="#fff" stroke-width="5" fill="none" opacity=".5" stroke-linecap="round"/></g>`);
  }
  return { face, scene: n => (SC[n] || SC.lake)(), scenes: Object.keys(SC), moods: Object.keys(MOODS), hairs: Object.keys(HAIR), coats: Object.keys(COATS) };
})();
if (typeof module !== 'undefined') module.exports = Art;
