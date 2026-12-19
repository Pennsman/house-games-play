// Theme-neutral game data. Themes only supply names and flavour for these ids.
(function (root) {
  const ROLES = ['steward', 'keeper', 'aideA', 'aideB', 'runner', 'deputy'];
  const CATEGORIES = ['hall', 'craft', 'land', 'grand', 'sport'];

  // side: {vp, money, rep (pips), invite, noble (prestige invites), dismiss}
  const side = (vp, o = {}) => Object.assign({ vp, money: 0, rep: 0, invite: 0, noble: 0, dismiss: 0 }, o);
  // guests: slot list of 'any' | 'A' | 'B' | 'family'
  const tile = (id, cat, level, guests, staff, front, back, extra) =>
    Object.assign({ id, cat, level, guests, staff, front, back, mod: 0, copies: 1 }, extra);

  const START_TILES = [
    tile('start_social', 'hall', 1, ['any', 'any'], [], side(1, { invite: 1 }), side(2, { invite: 1, rep: 1 }), { start: true }),
    tile('start_dinner', 'hall', 1, ['A', 'B'], ['keeper'], side(1, { rep: 2 }), side(3, { rep: 3 }), { start: true }),
    tile('start_outing', 'sport', 1, ['any', 'any'], ['runner'], side(1, { money: 200 }), side(2, { money: 300 }), { start: true }),
    tile('start_hiring', 'craft', 1, [], ['steward'], side(1, { hire: 2 }), side(2, { hire: 1, money: 200 }), { start: true }),
    tile('start_fair', 'land', 1, ['family', 'family'], [], side(3), side(1, { fair: true }), { start: true }),
  ];

  const MARKET_TILES = [
    // Large gatherings
    tile('hall1', 'hall', 1, ['any', 'any', 'any'], ['steward'], side(-1, { invite: 1 }), side(3, { invite: 2 }), { mod: -100, legacy: { front: side(2, { invite: 1, rep: 1 }), back: side(3, { invite: 2 }) } }),
    tile('hall2', 'hall', 1, ['A', 'A', 'B'], ['keeper'], side(-1, { invite: 1 }), side(4, { invite: 2 }), { legacy: { front: side(2, { invite: 1, rep: 1 }), back: side(4, { invite: 1, rep: 2 }) } }),
    tile('hall3', 'hall', 2, ['B', 'B', 'A'], ['keeper'], side(-2, { invite: 2 }), side(5, { invite: 2, rep: 1 }), { legacy: { front: side(2, { invite: 2 }), back: side(4, { invite: 2, rep: 1 }) } }),
    tile('hall4', 'hall', 2, ['any', 'any', 'any', 'any'], ['steward'], side(-1, { invite: 1, money: 100 }), side(6, { noble: 1, money: 100 }), { legacy: { front: side(3, { invite: 1, money: 100 }), back: side(5, { noble: 1, money: 100 }) } }),
    tile('hall5', 'hall', 3, ['any', 'any', 'any', 'any'], ['steward', 'keeper'], side(-2, { noble: 1 }), side(7, { noble: 1, rep: 1 }), { mod: 100, legacy: { front: side(3, { noble: 1, rep: 2 }), back: side(6, { noble: 1, rep: 3 }) } }),
    tile('hall6', 'hall', 4, ['A', 'A', 'B', 'B', 'any'], ['steward', 'keeper'], side(-3, { noble: 1, rep: 1 }), side(10, { noble: 1, rep: 2 }), { mod: 100, legacy: { front: side(5, { noble: 1, rep: 3 }), back: side(9, { noble: 1, rep: 4 }) } }),
    // Lands: invitations and dismissals
    tile('land1', 'land', 1, ['any', 'any'], [], side(1, { invite: 1 }), side(2, { invite: 1, dismiss: 1 }), { mod: -100, copies: 2 }),
    tile('land2', 'land', 1, ['A', 'any'], ['runner'], side(1, { invite: 1, money: 100 }), side(3, { invite: 1, money: 100 })),
    tile('land3', 'land', 2, ['B', 'any'], ['steward'], side(2, { dismiss: 1, rep: 1 }), side(4, { dismiss: 1, rep: 2 })),
    tile('land4', 'land', 3, ['any', 'any', 'any'], ['keeper'], side(3, { noble: 1 }), side(5, { noble: 1, dismiss: 1 })),
    tile('land5', 'land', 3, ['A', 'B'], ['runner'], side(3, { invite: 2, money: 100 }), side(5, { invite: 2, money: 200 })),
    tile('land6', 'land', 4, ['any', 'any', 'any'], ['runner', 'steward'], side(4, { noble: 1, money: 200 }), side(7, { noble: 1, money: 300 }), { mod: 100 }),
    // Grand events: reputation and VP
    tile('grand1', 'grand', 2, ['any', 'any'], ['steward'], side(2, { rep: 2 }), side(4, { rep: 3 }), { copies: 2 }),
    tile('grand2', 'grand', 3, ['A', 'B', 'any'], ['steward'], side(3, { rep: 3 }), side(6, { rep: 3 })),
    tile('grand3', 'grand', 3, ['B', 'B'], ['keeper'], side(3, { rep: 3 }), side(5, { rep: 4 })),
    tile('grand4', 'grand', 4, ['A', 'A', 'any'], ['steward', 'keeper'], side(4, { rep: 4 }), side(8, { rep: 4 }), { mod: 100 }),
    tile('grand5', 'grand', 5, ['any', 'any', 'any', 'any'], ['steward', 'keeper'], side(5, { rep: 4, noble: 1 }), side(10, { rep: 5 }), { mod: 100 }),
    tile('grand6', 'grand', 6, ['A', 'A', 'B', 'B'], ['steward', 'keeper', 'runner'], side(7, { rep: 4, money: 200 }), side(13, { rep: 5, money: 200 }), { mod: 200 }),
    // Sporting: money
    tile('sport1', 'sport', 1, ['A', 'A'], ['runner'], side(1, { money: 300 }), side(2, { money: 400 }), { copies: 2 }),
    tile('sport2', 'sport', 1, ['B', 'B'], ['runner'], side(1, { money: 300 }), side(2, { money: 400 }), { copies: 2 }),
    tile('sport3', 'sport', 2, ['any', 'any', 'any'], ['runner'], side(2, { money: 400, rep: 1 }), side(3, { money: 500, rep: 1 })),
    tile('sport4', 'sport', 3, ['A', 'any', 'any'], ['runner', 'keeper'], side(3, { money: 500 }), side(5, { money: 600, rep: 1 })),
    tile('sport5', 'sport', 4, ['A', 'B', 'any', 'any'], ['runner', 'steward'], side(4, { money: 700 }), side(7, { money: 800, rep: 1 }), { mod: 100 }),
    // Hearth & Hero only: quests (hall) start in the red and pay off in heroes and VP, delves (sport) pay coin, battles (grand) pay renown.
    // Levels run up to 12.
    tile('hall7', 'hall', 3, ['B', 'any'], ['keeper'], side(-1, { invite: 1 }), side(5, { invite: 2 }), { only: 'ladder' }),
    tile('hall8', 'hall', 5, ['A', 'B', 'any'], ['steward'], side(-2, { noble: 1 }), side(8, { noble: 1, invite: 1 }), { only: 'ladder', mod: 100 }),
    tile('hall9', 'hall', 6, ['any', 'any', 'any', 'any'], ['steward', 'keeper'], side(-3, { noble: 1 }), side(10, { noble: 2 }), { only: 'ladder', mod: 100 }),
    tile('hall10', 'hall', 7, ['A', 'B', 'any', 'any'], ['steward', 'runner'], side(-3, { noble: 1, rep: 1 }), side(12, { noble: 2 }), { only: 'ladder', mod: 200 }),
    tile('hall11', 'hall', 8, ['any', 'any', 'any', 'any'], ['steward', 'keeper'], side(-4, { noble: 2 }), side(14, { noble: 2, rep: 1 }), { only: 'ladder', mod: 200 }),
    tile('hall12', 'hall', 9, ['A', 'A', 'B', 'B'], ['steward', 'keeper'], side(-4, { noble: 2 }), side(16, { noble: 2, rep: 2 }), { only: 'ladder', mod: 200 }),
    tile('hall13', 'hall', 10, ['any', 'any', 'any', 'any', 'any'], ['steward', 'keeper', 'runner'], side(-5, { noble: 2 }), side(19, { noble: 3 }), { only: 'ladder', mod: 300 }),
    tile('hall14', 'hall', 11, ['A', 'A', 'B', 'B', 'any'], ['steward', 'keeper', 'runner'], side(-5, { noble: 2, rep: 1 }), side(22, { noble: 3, rep: 1 }), { only: 'ladder', mod: 300 }),
    tile('hall15', 'hall', 12, ['any', 'any', 'any', 'any', 'any'], ['steward', 'keeper', 'runner'], side(-6, { noble: 3 }), side(26, { noble: 3, rep: 2 }), { only: 'ladder', mod: 300 }),
    tile('sport6', 'sport', 2, ['A', 'any'], ['runner'], side(1, { money: 400 }), side(2, { money: 500 }), { only: 'ladder' }),
    tile('sport7', 'sport', 4, ['any', 'any', 'any'], ['runner'], side(2, { money: 600 }), side(4, { money: 800 }), { only: 'ladder', mod: 100 }),
    tile('sport8', 'sport', 5, ['A', 'any', 'any'], ['runner', 'keeper'], side(3, { money: 700 }), side(6, { money: 1000 }), { only: 'ladder', mod: 100 }),
    tile('sport9', 'sport', 6, ['B', 'any', 'any'], ['runner', 'steward'], side(3, { money: 800 }), side(6, { money: 1100, rep: 1 }), { only: 'ladder', mod: 200 }),
    tile('sport10', 'sport', 7, ['A', 'B', 'any', 'any'], ['runner', 'keeper'], side(4, { money: 900 }), side(8, { money: 1200, rep: 1 }), { only: 'ladder', mod: 200 }),
    tile('sport11', 'sport', 8, ['any', 'any', 'any', 'any'], ['runner', 'steward'], side(4, { money: 1000 }), side(9, { money: 1400 }), { only: 'ladder', mod: 200 }),
    tile('sport12', 'sport', 9, ['A', 'B', 'any', 'any'], ['runner', 'steward', 'keeper'], side(5, { money: 1100 }), side(10, { money: 1600, rep: 1 }), { only: 'ladder', mod: 300 }),
    tile('sport13', 'sport', 10, ['any', 'any', 'any', 'any', 'any'], ['runner', 'steward', 'keeper'], side(5, { money: 1200 }), side(11, { money: 1800, rep: 1 }), { only: 'ladder', mod: 300 }),
    tile('sport14', 'sport', 11, ['A', 'B', 'any', 'any', 'any'], ['runner', 'steward', 'keeper'], side(6, { money: 1300 }), side(13, { money: 2000, rep: 1 }), { only: 'ladder', mod: 300 }),
    tile('sport15', 'sport', 12, ['any', 'any', 'any', 'any', 'any'], ['runner', 'steward', 'keeper'], side(6, { money: 1500 }), side(15, { money: 2400, rep: 2 }), { only: 'ladder', mod: 300 }),
    tile('grand7', 'grand', 3, ['A', 'any'], ['steward'], side(2, { rep: 2 }), side(4, { rep: 3 }), { only: 'ladder' }),
    tile('grand8', 'grand', 4, ['A', 'any', 'any'], ['steward', 'keeper'], side(3, { rep: 3 }), side(6, { rep: 4 }), { only: 'ladder', mod: 100 }),
    tile('grand9', 'grand', 6, ['A', 'B', 'any', 'any'], ['steward', 'keeper'], side(4, { rep: 4 }), side(9, { rep: 5 }), { only: 'ladder', mod: 200 }),
    tile('grand10', 'grand', 7, ['A', 'A', 'any', 'any'], ['steward', 'keeper'], side(5, { rep: 4 }), side(11, { rep: 5 }), { only: 'ladder', mod: 200 }),
    tile('grand11', 'grand', 8, ['A', 'B', 'any', 'any'], ['steward', 'keeper'], side(5, { rep: 5 }), side(12, { rep: 6 }), { only: 'ladder', mod: 200 }),
    tile('grand12', 'grand', 9, ['any', 'any', 'any', 'any'], ['steward', 'keeper', 'runner'], side(6, { rep: 5 }), side(14, { rep: 6 }), { only: 'ladder', mod: 300 }),
    tile('grand13', 'grand', 10, ['A', 'A', 'B', 'any', 'any'], ['steward', 'keeper', 'runner'], side(7, { rep: 6 }), side(16, { rep: 7 }), { only: 'ladder', mod: 300 }),
    tile('grand14', 'grand', 11, ['A', 'B', 'any', 'any', 'any'], ['steward', 'keeper', 'runner'], side(8, { rep: 6 }), side(18, { rep: 7 }), { only: 'ladder', mod: 300 }),
    tile('grand15', 'grand', 12, ['any', 'any', 'any', 'any', 'any'], ['steward', 'keeper', 'runner'], side(9, { rep: 7 }), side(22, { rep: 8 }), { only: 'ladder', mod: 300 }),
    // Permanent improvements (never hosted)
    tile('deputy', 'craft', 1, [], [], side(2), null, { perk: 'deputy', mod: 100 }),
    tile('quarters', 'craft', 1, [], [], side(2), null, { perk: 'quarters', mod: 100 }),
    tile('boots', 'craft', 1, [], [], side(2), null, { perk: 'boots', mod: -100 }),
    tile('barn', 'craft', 1, [], [], side(2), null, { perk: 'barn', mod: -100 }),
    tile('gossip', 'craft', 2, [], [], side(3), null, { perk: 'gossip', mod: 100 }),
    // Monuments: +1 pip at the start of each of your turns
    tile('relic1', 'relic', 3, [], [], side(10), null, { mod: 300 }),
    tile('relic2', 'relic', 3, [], [], side(8), null, { mod: 200 }),
    tile('relic3', 'relic', 2, [], [], side(6), null, { mod: 100 }),
    tile('relic4', 'relic', 2, [], [], side(5), null, {}),
    tile('relic5', 'relic', 1, [], [], side(4), null, {}),
  ];

  // Guests. level = reputation level needed. tier 0 family, 1 common, 2 noble.
  const guest = (id, faction, tier, level, o) =>
    Object.assign({ id, faction, tier, level, service: true, vp: 0, money: 0, rep: 0, invite: 0, noble: 0, dismiss: 0 }, o);

  const FAMILY = [
    guest('famHead', 'A', 0, 1, { service: false, money: 200 }),
    // `choices`: the host picks one each time this card is used. The first is the default.
    guest('famSpouse', 'B', 0, 1, { service: false, choices: { draw: { pick: 1 }, dismiss: { dismiss: 1 } } }),
    // `match`: pips gained when a prestige guest of the other faction is at the same gathering.
    guest('famHeir', 'A', 0, 1, { service: false, invite: 1, match: 2 }),
    guest('famChild', 'B', 0, 1, { service: false, choices: { money: { money: 100 }, rep: { rep: 1 } } }),
  ];


  const PATRONS = [
    guest('patronA', 'A', 0, 1, { service: false, rep: 3, vp: 8, patron: true }),
    guest('patronB', 'B', 0, 1, { service: false, rep: 2, noble: 1, vp: 8, patron: true }),
  ];

  // Common guests: the same 16 stat blocks for each faction. Entries 0-3 are the starter pool.
  const COMMON = [
    [1, { money: 100, vp: 1 }], [1, { rep: 1, vp: 1 }], [1, { invite: 1, vp: 1 }], [1, { rep: 2 }],
    [1, { money: 200, vp: 1 }], [1, { rep: 1, invite: 1 }], [1, { money: 100, rep: 1, vp: 2 }], [2, { money: 300, vp: 1 }],
    [1, { money: 400, rep: -1, vp: -1 }], [1, { rep: 3, money: -100, vp: -1 }], [1, { invite: 2, rep: -1, vp: -2 }], [1, { money: 300, vp: -3 }],
    [2, { rep: 2, vp: 2 }], [2, { invite: 1, money: 100, vp: 2 }], [1, { rep: 2, money: -200, vp: -2 }], [1, { money: 500, rep: -2, vp: -4 }],
  ];

  const NOBLE = [
    [2, { money: 200, rep: 1, vp: 2 }], [2, { rep: 3, vp: 2 }], [2, { noble: 1, vp: 3 }], [3, { money: 400, vp: 3 }],
    [3, { rep: 3, money: 100, vp: 4 }], [3, { noble: 1, rep: 1, vp: 4 }], [4, { money: 500, rep: 1, vp: 5 }], [4, { rep: 4, vp: 5 }],
    [5, { noble: 1, money: 300, vp: 6 }], [5, { rep: 4, money: 200, vp: 8 }],
  ];

  const GUESTS = [];
  for (const f of ['A', 'B']) {
    COMMON.forEach(([level, o], i) => GUESTS.push(guest(`c${f}${i}`, f, 1, level, Object.assign({ starter: i < 4 }, o))));
    NOBLE.forEach(([level, o], i) => GUESTS.push(guest(`n${f}${i}`, f, 2, level, o)));
  }

  // Six rarity decks, for editions that set `ladder`. A hero's `same` draws from their own deck,
  // `up` from the next one and `leap` skips a deck. Every `leap` carries a cost: coin (negative money),
  // an extra servant (`escort`) or negative VP.
  // Each row is [Blade id, Arcane id, stats, Arcane stats when they differ].
  const RARITY_LEVEL = [1, 1, 2, 3, 4, 5];
  const ids = key => [`${key[0]}A${key.slice(1)}`, `${key[0]}B${key.slice(1)}`];
  const row = (key, a, b) => [...ids(key), a, b || a];
  const RUNGS = [
    // Common
    [row('c0', { money: 100, vp: 1 }), row('c1', { rep: 1, vp: 1 }), row('c2', { same: 1, vp: 1 }), row('c3', { rep: 2 }),
      row('c5', { rep: 1, same: 1 }), row('c6', { up: 1, vp: 1 }), row('c12', { money: 300, vp: 1, aide: 'runner' }, { money: 200, vp: 1 }), row('c14', { money: 100, service: false }, { rep: 2, money: -100 }),
      row('h1', { up: 1, money: 100 }), row('h2', { leap: 1, money: -300 }, { leap: 1, escort: 'steward' })],
    // Uncommon
    [row('c4', { money: 300, vp: 2 }), row('c7', { up: 1, money: 100, vp: 1 }), row('c8', { money: 500, rep: -1, vp: -1 }),
      row('c9', { rep: 3, money: -100, vp: 1 }), row('c11', { money: 400, vp: -2 }), row('c13', { same: 1, money: 100, vp: 2 }),
      row('h3', { same: 1, rep: 1, vp: 2 }), row('h4', { up: 1, rep: 1, vp: 1 }), row('h5', { leap: 1, vp: -3 }, { leap: 1, money: -400 })],
    // Rare
    [row('c10', { same: 2, rep: -1 }), row('c15', { money: 600, rep: -2, vp: -2 }), row('n0', { money: 200, rep: 1, vp: 3 }),
      row('n1', { up: 1, rep: 2, vp: 2 }), row('n2', { same: 1, vp: 4 }), row('n3', { money: 400, vp: 3 }),
      row('h6', { up: 1, money: 200, vp: 2 }), row('h7', { leap: 1, escort: 'runner' }, { leap: 1, vp: -4 })],
    // Epic
    [row('n4', { rep: 3, money: 100, vp: 5 }), row('n5', { same: 1, rep: 1, vp: 5 }), row('n6', { up: 1, money: 300, vp: 4 }),
      row('n7', { rep: 4, vp: 5 }), row('h8', { same: 1, money: 300, vp: 4 }), row('h9', { up: 1, rep: 2, vp: 4 }),
      row('h10', { leap: 1, escort: 'runner', vp: -3 }, { leap: 1, money: -500 })],
    // Legendary
    [row('n8', { same: 1, money: 300, vp: 7 }), row('n9', { rep: 4, money: 200, vp: 8 }), row('h11', { same: 1, rep: 2, vp: 7 }),
      row('h12', { up: 1, rep: 2, vp: 6 }), row('h13', { money: 600, rep: 2, vp: 8 }), row('h14', { up: 1, money: 300, vp: 6 })],
    // Mythic
    [row('h15', { rep: 5, money: 300, vp: 11 }), row('h16', { money: 700, rep: 3, vp: 11 }),
      row('h17', { rep: 4, money: 400, vp: 12 }), row('h18', { same: 1, rep: 3, dismiss: 1, vp: 10 })],
  ];
  const STARTERS = ['cA0', 'cB0', 'cA1', 'cB1', 'cA2', 'cB2', 'cA3', 'cB3'];
  const LADDER = [];
  RUNGS.forEach((rows, r) => rows.forEach(([a, b, statsA, statsB]) => {
    for (const [id, faction, o] of [[a, 'A', statsA], [b, 'B', statsB]]) {
      // tier 2 = rare or better: what "prestige" means to the heir and the oaths.
      LADDER.push(guest(id, faction, r >= 2 ? 2 : 1, RARITY_LEVEL[r], Object.assign({ rarity: r + 1, starter: STARTERS.includes(id) }, o)));
    }
  }));


  // Second wave of heroes, art by id (xA = Blade, xB = Arcane), one list per rarity, Common to Mythic.
  // New abilities:
  //   serves: 'role'          the hero works as that servant on the tile, so none of yours is used (and they need no aide)
  //   recruit: 'role'         hires a servant each time they are sent out
  //   at: {cat, money|rep|same}  a bonus when sent to a tile of that category
  const NEW_HEROES = {
    A: [
      [['xA1', { money: 100, vp: 1 }], ['xA2', { serves: 'steward', vp: 1 }], ['xA3', { rep: 1, vp: 1 }],
        ['xA4', { serves: 'runner', money: 100 }], ['xA5', { at: { cat: 'land', money: 200 }, vp: 1, service: false }],
        ['xA6', { money: 100, at: { cat: 'sport', money: 100 } }], ['xA7', { serves: 'aideA', vp: 1 }],
        ['xA8', { rep: 1, at: { cat: 'hall', rep: 1 } }], ['xA9', { recruit: 'runner' }], ['xA10', { same: 1 }]],
      [['xA11', { money: 300, vp: 1 }], ['xA12', { serves: 'steward', vp: 2 }], ['xA13', { recruit: 'runner', rep: 1 }],
        ['xA14', { at: { cat: 'sport', money: 300 }, vp: 1 }], ['xA15', { money: 100, at: { cat: 'grand', rep: 2 } }],
        ['xA16', { same: 1, rep: 1, vp: 1 }], ['xA17', { serves: 'aideA', money: 100, vp: 1 }],
        ['xA18', { recruit: 'keeper', vp: 1 }], ['xA19', { up: 1, at: { cat: 'land', money: 100 } }]],
      [['xA20', { money: 300, rep: 1, vp: 3 }], ['xA21', { at: { cat: 'sport', money: 500 }, vp: 2 }],
        ['xA22', { serves: 'runner', money: 200, vp: 3 }], ['xA23', { recruit: 'steward', vp: 3 }],
        ['xA24', { at: { cat: 'grand', rep: 3 }, vp: 2 }], ['xA25', { up: 1, recruit: 'runner', vp: 1 }],
        ['xA26', { leap: 1, vp: -3 }], ['xA27', { same: 2, money: -200 }]],
      [['xA28', { rep: 3, vp: 4 }], ['xA29', { at: { cat: 'sport', money: 600 }, vp: 4 }],
        ['xA30', { serves: 'runner', rep: 1, vp: 5 }], ['xA31', { at: { cat: 'grand', rep: 3 }, money: 300, vp: 3 }],
        ['xA32', { same: 1, vp: 5 }], ['xA33', { up: 1, recruit: 'runner', vp: 4 }],
        ['xA34', { leap: 1, money: -400, vp: 2 }]],
      [['xA35', { rep: 3, vp: 7 }], ['xA36', { at: { cat: 'grand', rep: 3 }, same: 1, vp: 6 }],
        ['xA37', { at: { cat: 'sport', money: 700 }, vp: 6 }], ['xA39', { recruit: 'runner', same: 1, rep: 2, vp: 6 }],
        ['xA40', { serves: 'steward', money: 400, vp: 7 }]],
      [['xA41', { rep: 4, money: 400, vp: 12 }], ['xA42', { same: 1, rep: 3, vp: 11 }],
        ['xA43', { serves: 'steward', rep: 2, vp: 10 }], ['xA44', { at: { cat: 'grand', rep: 4 }, money: 500, vp: 10 }]],
    ],
    B: [
      [['xB1', { rep: 1, vp: 1 }], ['xB2', { serves: 'aideB', vp: 1 }], ['xB3', { at: { cat: 'land', money: 200 }, vp: 1 }],
        ['xB4', { rep: 1, at: { cat: 'hall', rep: 1 } }], ['xB5', { recruit: 'aideB' }], ['xB6', { rep: 2 }],
        ['xB7', { at: { cat: 'sport', money: 200 }, vp: 1 }], ['xB8', { serves: 'runner', rep: 1 }],
        ['xB9', { money: 200, vp: 1 }], ['xB10', { up: 1 }]],
      [['xB11', { up: 1, vp: 1 }], ['xB12', { at: { cat: 'hall', money: 300 }, vp: 1 }],
        ['xB14', { serves: 'aideB', rep: 1, vp: 1 }], ['xB15', { recruit: 'runner', money: 100 }],
        ['xB16', { at: { cat: 'grand', rep: 2 }, vp: 2 }], ['xB17', { serves: 'keeper', vp: 2 }],
        ['xB18', { recruit: 'aideA', rep: 1 }], ['xB19', { same: 1, rep: 1, vp: 1 }]],
      [['xB21', { recruit: 'aideB', rep: 1, vp: 2 }], ['xB22', { at: { cat: 'land', rep: 3 }, vp: 2 }],
        ['xB23', { serves: 'steward', rep: 1, vp: 3 }], ['xB24', { same: 1, at: { cat: 'hall', money: 300 }, vp: 2 }],
        ['xB25', { up: 1, money: 200, vp: 2 }], ['xB26', { rep: 3, vp: 3 }]],
      [['xB28', { serves: 'aideB', same: 1, vp: 4 }], ['xB29', { recruit: 'keeper', rep: 2, vp: 4 }],
        ['xB30', { rep: 4, vp: 4 }], ['xB31', { leap: 1, rep: 2, vp: -3 }],
        ['xB32', { at: { cat: 'land', money: 500 }, rep: 1, vp: 4 }], ['xB33', { serves: 'aideA', money: 300, vp: 4 }],
        ['xB34', { at: { cat: 'hall', rep: 3 }, up: 1, vp: 3 }]],
      [['xB35', { serves: 'aideB', same: 1, rep: 2, vp: 6 }], ['xB36', { money: 600, rep: 2, vp: 7 }],
        ['xB37', { at: { cat: 'hall', rep: 4 }, vp: 7 }], ['xB38', { recruit: 'steward', rep: 2, vp: 7 }],
        ['xB39', { up: 1, rep: 3, vp: 6 }], ['xB40', { at: { cat: 'land', money: 700 }, rep: 2, vp: 7 }]],
      [['xB41', { rep: 5, money: 200, vp: 11 }], ['xB42', { recruit: 'keeper', same: 1, rep: 3, vp: 10 }],
        ['xB43', { serves: 'aideB', rep: 3, vp: 11 }], ['xB44', { at: { cat: 'sport', money: 800 }, money: 300, vp: 10 }]],
    ],
  };
  for (const faction of ['A', 'B']) {
    NEW_HEROES[faction].forEach((list, r) => list.forEach(([id, o]) => {
      LADDER.push(guest(id, faction, r >= 2 ? 2 : 1, RARITY_LEVEL[r],
        Object.assign({ rarity: r + 1, starter: false }, o.serves ? { service: false } : {}, o)));
    }));
  }

  // Renown level a hero asks for, 1 to 12 (the level you stand at). Rarity sets the band; inside a band
  // the stronger the hero, the higher the requirement, so neighbouring rarities overlap.
  const REQ_BAND = [[1, 3], [2, 5], [4, 7], [6, 9], [8, 11], [10, 12]];
  const power = g => g.vp + g.money / 100 + 1.2 * g.rep + 1.5 * (g.same || 0) + 2 * (g.up || 0) + 3 * (g.leap || 0)
    + (g.serves ? 1.5 : 0) + (g.recruit ? 2 : 0) + (g.at ? (g.at.money || 0) / 200 + 0.6 * (g.at.rep || 0) : 0);
  REQ_BAND.forEach(([lo, hi], r) => {
    const list = LADDER.filter(g => g.rarity === r + 1 && !g.starter)
      .map((g, i) => ({ g, i, w: power(g) })).sort((a, b) => a.w - b.w || a.i - b.i);
    list.forEach(({ g }, i) => { g.req = lo + Math.round((hi - lo) * (list.length > 1 ? i / (list.length - 1) : 0)); });
  });
  LADDER.forEach(g => { if (g.starter) g.req = 1; });

  const count = (p, f) => p.tiles.filter(f).length;
  const cards = p => p.hand.concat(p.discard);
  const nCat = (cat, n) => p => count(p, t => t.def.cat === cat) >= n;

  // Objective text is theme-neutral; {words} are filled from the theme vocabulary.
  const OBJECTIVES = [
    { id: 'o_hall', vp: 6, text: 'Own 3 {hall} tiles', test: nCat('hall', 3) },
    { id: 'o_land', vp: 6, text: 'Own 3 {land} tiles', test: nCat('land', 3) },
    { id: 'o_grand', vp: 8, text: 'Own 3 {grand} tiles', test: nCat('grand', 3) },
    { id: 'o_sport', vp: 6, text: 'Own 3 {sport} tiles', test: nCat('sport', 3) },
    { id: 'o_craft', vp: 5, text: 'Own 3 {craft} tiles', test: nCat('craft', 3) },
    { id: 'o_relic', vp: 9, text: 'Own 2 {relic} tiles', test: nCat('relic', 2) },
    { id: 'o_noble3', vp: 5, text: 'Hold 3 noble guests', test: p => cards(p).filter(g => g.tier === 2).length >= 3 },
    { id: 'o_noble6', vp: 11, text: 'Hold 6 noble guests', test: p => cards(p).filter(g => g.tier === 2).length >= 6 },
    { id: 'o_clean', vp: 6, text: 'Hold no guest with negative VP', test: p => cards(p).every(g => g.vp >= 0) },
    { id: 'o_A', vp: 6, text: 'Hold 7 {A} cards', test: p => cards(p).filter(g => g.faction === 'A' || g.faction === 'C').length >= 7 },
    { id: 'o_B', vp: 6, text: 'Hold 7 {B} cards', test: p => cards(p).filter(g => g.faction === 'B' || g.faction === 'C').length >= 7 },
    { id: 'o_staff7', vp: 5, text: 'Employ 7 servants', test: p => p.staff.length >= 7 },
    { id: 'o_staff9', vp: 9, text: 'Employ 9 servants', test: p => p.staff.length >= 9 },
    { id: 'o_each', vp: 8, text: 'Own a tile of every hosting category', test: p => ['hall', 'land', 'grand', 'sport'].every(c => count(p, t => t.def.cat === c) >= 2) },
    { id: 'o_flip', vp: 7, text: 'Improve (flip) 7 tiles', test: p => count(p, t => t.flipped) >= 7 },
    { id: 'o_size', vp: 7, text: 'Own 12 tiles', test: p => p.tiles.length >= 12 },
    { id: 'o_rep', vp: 9, text: 'Reach {rep} level 6', test: p => p.pips >= 20 },
    { id: 'o_money', vp: 6, text: 'Finish with £1200 or more', test: p => p.money >= 1200 },
  ];

  // Favour cards: keep for the VP, or spend it once for the effect.
  const FAVOURS = [
    ['readyAll', 4, 'Make every servant ready'],
    ['market', 5, 'Refresh the market for free'],
    ['buys', 3, 'Buy any number of tiles this turn'],
    ['recall', 5, 'Take one guest back from your discard pile'],
    ['rep', 3, 'Gain 2 {rep} pips'],
    ['money', 4, 'Take £300'],
    ['noble', 5, 'Invite a noble guest'],
    ['hire', 5, 'Hire a servant'],
  ];
  const FAVOUR_CARDS = [];
  for (let i = 0; i < 3; i++) FAVOURS.forEach(([kind, vp, text]) => FAVOUR_CARDS.push({ id: `${kind}${i}`, kind, vp, text }));

  // Trials edition (an alternate Hearth & Hero). Each hero has 0 to 4 icons for the kinds of tile that need a hero (quests, delves, battles, districts). A hero with
  // no icon for a kind will not go on those tiles. Quests ask for travel, time and commitment; delves for grit and greed
  // (and a quick eye); battles for bravery and combat experience (and discipline). Every tile's level is then the number of
  // hits (4-6) the heroes' dice must show, and a hero rolls as many dice as their own renown (`req`; family cards set `dice`).
  const APT = ['quest', 'delve', 'battle', 'district'];
  const AT_CAT = { hall: 'quest', sport: 'delve', grand: 'battle', land: 'district' };
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
  // The family goes on any kind of tile (`any`), rolling one die, plus 3 more on the kind each is good at.
  const FAMILY_BOOST = { famHead: 'grand', famSpouse: 'land', famHeir: 'sport', famChild: 'hall' };
  const STARTER_APT = { cA0: { battle: 2 }, cA1: { delve: 1, battle: 1 }, cA2: { quest: 1 }, cA3: { battle: 1, delve: 1 },
    cB0: { quest: 2 }, cB1: { quest: 1, delve: 1 }, cB2: { battle: 1 }, cB3: { quest: 1, delve: 2 } };
  STARTER_APT.cA2 = { delve: 1 };   // the Dwarf Delver only delves
  // Hand-set icons for particular heroes (the dice rolls below would otherwise pick them).
  const APT_FIX = { cA12: { quest: 1, district: 1 }, cA14: { quest: 1, battle: 1 }, xA5: { delve: 1, district: 1 } };
  const WEIGHT = { A: { quest: 0.4, delve: 0.65, battle: 0.9, district: 0.5 }, B: { quest: 0.85, delve: 0.55, battle: 0.35, district: 0.6 } };
  const aptitudes = g => {
    if (STARTER_APT[g.id]) return STARTER_APT[g.id];
    if (APT_FIX[g.id]) return APT_FIX[g.id];
    const rnd = hash(g.id), r = g.rarity || 1, out = {};
    APT.forEach(k => {
      let n = 0;
      if (rnd() < Math.min(0.95, (WEIGHT[g.faction] || WEIGHT.A)[k] * (0.55 + 0.09 * r))) {
        n = 1 + (rnd() < 0.3 + 0.07 * r ? 1 : 0) + (rnd() < 0.08 + 0.06 * r ? 1 : 0);
      }
      if (g.at && AT_CAT[g.at.cat] === k) n = Math.max(n, 2);
      out[k] = n;
    });
    return out;
  };
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, n]) => n > 0));
  LADDER.forEach(g => { g.apt = clean(aptitudes(g)); });
  FAMILY.forEach(g => { g.any = true; g.dice = 1; g.boost = { cat: FAMILY_BOOST[g.id], n: 3 }; });
  PATRONS.forEach(g => { g.apt = { quest: 2, delve: 2, battle: 2, district: 2 }; g.dice = 4; });
  // A few tiles ask a little less of one faction in trials games, to make up for the new restriction.
  const TRIAL_SLOTS = { hall2: ['A', 'any', 'B'], hall3: ['B', 'any', 'A'], hall6: ['A', 'B', 'B', 'any', 'any'], grand3: ['B', 'any'],
    grand4: ['A', 'any', 'any'], grand6: ['A', 'A', 'B', 'any'], sport1: ['A', 'any'], sport2: ['B', 'any'] };
  MARKET_TILES.forEach(t => { if (TRIAL_SLOTS[t.id]) t.trials = { guests: TRIAL_SLOTS[t.id] }; });

  // Edits made in the card editor (tools/editor_server.py) live in js/overrides.js and win over the data above.
  // A plain object per id: tiles may change front/back sides; guests change any stat. `back: null` means no flip side.
  const OV = ((typeof process !== 'undefined' && process.env && process.env.HG_BASE) ? null : (typeof module !== 'undefined' ? (() => { try { return require('./overrides.js'); } catch (e) { return null; } })() : root.Overrides)) || { tiles: {}, guests: {}, ladder: {} };
  const SIDES = ['front', 'back'];
  [START_TILES, MARKET_TILES].forEach(list => list.forEach(t => {
    const o = OV.tiles && OV.tiles[t.id];
    if (!o) return;
    Object.keys(o).forEach(k => {
      if (SIDES.includes(k)) t[k] = o[k] === null ? null : Object.assign({}, t[k] || side(0), o[k]);
      else t[k] = o[k];
    });
  }));
  // guests: Hollow Manor's deck, the shared family and patron cards; ladder: Hearth & Hero's six rarity decks.
  [[GUESTS, 'guests'], [FAMILY, 'guests'], [PATRONS, 'guests'], [LADDER, 'ladder']].forEach(([list, key]) => list.forEach(g => {
    const o = OV[key] && OV[key][g.id];
    if (o) Object.keys(o).forEach(k => { if (o[k] === null) delete g[k]; else g[k] = o[k]; });
  }));

  const Content = { ROLES, CATEGORIES, START_TILES, MARKET_TILES, FAMILY, PATRONS, GUESTS, LADDER, OBJECTIVES, FAVOUR_CARDS };
  if (typeof module !== 'undefined') module.exports = Content;
  else root.Content = Content;
})(this);
