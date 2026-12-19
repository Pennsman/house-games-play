// Rules engine. No DOM, no theme text. All state is plain data on one object.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./content.js') : root.Content;

  const PRICES = [300, 400, 500, 600, 700, 800];
  // Renown: reaching level n from the level below costs n pips (2 for level 2, 3 for level 3, and so on).
  const MAX_LEVEL = 12;
  const REP_VP = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78];
  const pipsFor = lv => (lv * (lv + 1)) / 2 - 1;       // total pips needed to stand at a level
  const MAX_PIPS = pipsFor(MAX_LEVEL);
  const LAST_ROUND = 16;
  const COURT_ROUNDS = [4, 8, 12, 16];
  const EVENTS = { 3: 'fair', 9: 'fair', 6: 'objective', 10: 'objective', 11: 'buildHoliday', 14: 'openHoliday' };

  const level = p => { let lv = 1; while (lv < MAX_LEVEL && p.pips >= pipsFor(lv + 1)) lv++; return lv; };
  // Heroes ask for a renown level, 1 to 12 (`req`); older cards use `level`.
  const MAX_STAFF = 10;
  // Trials games (an alternate Hearth & Hero): tiles have no renown gate, but a hero needs your renown level to be at least their own. Quests, delves, battles and districts take only heroes with
  // an icon for that kind of work, and the tile's level is how many hits (4-6) the heroes' dice must show.
  const APT_KEY = { hall: 'quest', sport: 'delve', grand: 'battle', land: 'district' };
  // `any` (the family) goes anywhere; `boost` gives extra dice on one kind of tile.
  const willing = (s, def, g) => !s.trials || !APT_KEY[def.cat] || g.any || ((g.apt && g.apt[APT_KEY[def.cat]]) || 0) > 0;
  const diceOf = (g, def) => (g.dice !== undefined ? g.dice : (g.req || g.level || 1)) + (def && g.boost && g.boost.cat === def.cat ? g.boost.n : 0);
  // A die is a hit on 4-6. Chance that `n` dice show at least `k` hits (`p` is the chance for one die).
  const HIT = 4, REROLL_COST = 3, isLow = d => d === 2 || d === 3;
  function oddsOf(n, k, p = 0.5) {
    if (k <= 0) return 1;
    if (k > n) return 0;
    let miss = 0, c = 1;
    for (let i = 0; i < k; i++) {
      miss += c * Math.pow(p, i) * Math.pow(1 - p, n - i);
      c = c * (n - i) / (i + 1);
    }
    return Math.max(0, 1 - miss);
  }
  const canUse = (p, g) => level(p) >= (g.req || g.level);
  const hasPerk = (p, perk) => p.tiles.some(t => t.def.perk === perk);
  const player = s => s.players[s.current];

  function rand(s) {
    // mulberry32, so a seed replays the same game
    let t = (s.seed = (s.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand(s) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const log = (s, type, data) => {
    s.log.push(Object.assign({ type, round: s.round }, data));
    if (s.log.length > 200) s.log.shift();
  };
  const card = (s, def) => Object.assign({ uid: ++s.uid }, def);
  // Which deck a guest card lives in. `ladder` games have one per rarity, r1 to r6.
  const deckOf = (s, g) => (s.ladder ? `r${g.rarity}` : g.tier === 2 ? 'noble' : 'casual');
  const starterDeck = s => (s.ladder ? 'r1' : 'casual');
  // Trials games may ask fewer of a faction on some tiles (def.trials).
  // An edition may also file a tile under another kind (`tileCats`, e.g. the Missing Patrol is a battle in Hearth & Hero).
  const tileInst = (s, def) => {
    const o = Object.assign({}, !s.ladder && def.legacy, s.trials && def.trials, s.tileCats && s.tileCats[def.id] ? { cat: s.tileCats[def.id] } : null,
      s.tileGuests && s.tileGuests[def.id] ? { guests: s.tileGuests[def.id] } : null);
    return { uid: ++s.uid, def: Object.keys(o).length ? Object.assign({}, def, o) : def, flipped: false };
  };
  // A flipped tile whose back is `final` is finished: it stays in play for its effect but is never hosted again.
  const done = t => !!(t.flipped && t.def.back && t.def.back.final);
  const NOTHING = { vp: 0, money: 0, rep: 0, invite: 0, noble: 0, dismiss: 0 };
  const face = t => (t.flipped && t.def.back ? t.def.back : t.def.front);

  function addPips(p, n) { p.pips = Math.max(0, Math.min(MAX_PIPS, p.pips + n)); }

  function createGame({ players, seed = Date.now() % 2147483647, ladder = false, trials = false, tileCats = null, tileGuests = null }) {
    const s = { seed, uid: 0, round: 1, current: 0, first: 0, phase: 'action', queue: [], log: [], bought: 0, refreshed: false, gossiped: false, over: false, ladder, trials, tileCats, tileGuests };
    const roster = ladder ? C.LADDER : C.GUESTS;
    const inDeck = key => shuffle(s, roster.filter(g => deckOf(s, g) === key).map(g => card(s, g)));
    const casual = inDeck(starterDeck(s));
    const starters = casual.filter(g => g.starter);
    const objectives = shuffle(s, C.OBJECTIVES.map(o => o.id));

    s.players = players.map(({ name, ai }) => {
      const p = {
        name, ai: !!ai, ladder, trials, money: 100, pips: 0, turns: 0, discard: [], burned: [], favours: [], dismissals: 0,
        hand: C.FAMILY.map(g => card(s, g)).concat(starters.splice(0, 2)),
        staff: ['steward', 'keeper', 'aideA', 'aideB', 'runner'].map(role => ({ uid: ++s.uid, role, zone: 'ready' })),
        tiles: C.START_TILES.map(d => tileInst(s, d)),
        objectives: objectives.splice(0, 5),
      };
      return p;
    });

    const taken = new Set(s.players.flatMap(p => p.hand.map(g => g.uid)));
    const rest = casual.filter(g => !taken.has(g.uid));
    const guestDecks = ladder
      ? Object.assign({ r1: rest }, ...[2, 3, 4, 5, 6].map(r => ({ [`r${r}`]: inDeck(`r${r}`) })))
      : { casual: rest, noble: inDeck('noble') };
    s.decks = {
      ...guestDecks,
      objectives,
      favours: shuffle(s, C.FAVOUR_CARDS.slice()),
    };
    s.patrons = C.PATRONS.map(g => card(s, g));

    const all = C.MARKET_TILES.filter(d => !d.only || ladder).flatMap(d => Array.from({ length: d.copies }, () => tileInst(s, d)));
    const early = shuffle(s, all.filter(t => t.def.level <= 3 && t.def.cat !== 'relic'));
    s.market = early.splice(0, 6);
    s.bag = shuffle(s, early.concat(all.filter(t => !(t.def.level <= 3 && t.def.cat !== 'relic'))));
    sortMarket(s);
    s.reserve = [];
    const themes = shuffle(s, C.CATEGORIES.concat(C.CATEGORIES));
    s.themes = themes.slice(0, 4);
    startTurn(s);
    return s;
  }

  const sortKey = t => t.def.level * 1000 + t.def.mod + t.def.front.vp;
  function sortMarket(s) { s.market.sort((a, b) => sortKey(a) - sortKey(b)); }
  function fillMarket(s) {
    while (s.market.length < 6 && s.bag.length) s.market.push(s.bag.shift());
  }
  function refreshMarket(s) {
    const old = s.market.splice(0);
    fillMarket(s);
    sortMarket(s);
    s.bag.push(...old);
    shuffle(s, s.bag);
    fillMarket(s);
  }

  const price = (s, where, i) => {
    if (where === 'reserve') return Math.max(100, 400 + s.reserve[i].def.mod);
    return Math.max(100, PRICES[i] + s.market[i].def.mod);
  };

  // ---------- turn flow ----------
  function startTurn(s) {
    const p = player(s);
    s.phase = 'action';
    s.bought = 0; s.refreshed = false; s.gossiped = false; s.unlimited = EVENTS[s.round] === 'buildHoliday';
    p.dismissals = 0;
    if (p.turns > 0) {
      p.staff.forEach(w => { if (w.zone === 'resting') w.zone = 'ready'; });
      p.staff.forEach(w => { if (w.zone === 'used') w.zone = 'resting'; });
    }
    p.turns++;
    const relics = p.tiles.filter(t => t.def.cat === 'relic').length;
    if (relics) addPips(p, relics);
  }

  function endTurn(s) {
    if (s.over || s.phase !== 'buy' || s.queue.length) return false;
    s.current = (s.current + 1) % s.players.length;
    if (s.current === s.first) advanceRound(s);
    if (!s.over) startTurn(s);
    return true;
  }

  function advanceRound(s) {
    for (;;) {
      s.round++;
      if (COURT_ROUNDS.includes(s.round)) {
        courtship(s);
        if (s.round === LAST_ROUND) { finish(s); return; }
        continue;
      }
      break;
    }
    const ev = EVENTS[s.round];
    if (ev === 'fair') {
      s.players.forEach((p, i) => {
        if (p.tiles.some(t => t.def.id === 'start_fair' && t.flipped)) {
          addPips(p, 2); p.money += 300;
          log(s, 'fairPay', { player: i });
        }
      });
    }
    if (ev === 'objective') {
      s.players.forEach(p => { if (s.decks.objectives.length) p.objectives.push(s.decks.objectives.shift()); });
    }
    if (ev) log(s, 'event', { event: ev });
  }

  const season = s => Math.min(3, Math.floor((s.round - 1) / 4));
  const themeVP = (p, cat) => p.tiles.filter(t => t.def.cat === cat).reduce((n, t) => n + face(t).vp, 0);

  function courtship(s) {
    const idx = s.round / 4 - 1;
    const final = s.round === LAST_ROUND;
    // Patrons go back before the next courtship; after the last one they stay.
    s.players.forEach(p => {
      for (const pile of [p.hand, p.discard]) {
        for (let i = pile.length - 1; i >= 0; i--) if (pile[i].patron) s.patrons.push(pile.splice(i, 1)[0]);
      }
    });
    const scores = s.players.map(p =>
      final ? s.themes.reduce((n, c) => n + themeVP(p, c), 0) : themeVP(p, s.themes[idx]));
    const best = Math.max(...scores);
    let winners = best > 0 ? s.players.map((_, i) => i).filter(i => scores[i] === best) : [];  // nobody wins with nothing
    if (final && winners.length > 1) {
      const top = Math.max(...winners.map(i => s.players[i].pips));
      winners = winners.filter(i => s.players[i].pips === top);
    }
    winners.forEach(i => { if (s.decks.favours.length) s.players[i].favours.push(s.decks.favours.shift()); });
    log(s, 'courtship', { winners, scores, theme: final ? 'all' : s.themes[idx] });
    if (winners.length === 1) {
      if (final) s.players[winners[0]].hand.push(s.patrons.shift());
      else s.queue.push({ type: 'patron', player: winners[0] });
    }
    s.players.forEach((p, i) => { if (p.objectives.length > 3 || (final && p.objectives.length)) s.queue.push({ type: 'objective', player: i }); });
    if (final) trimObjectives(s);
  }

  // At game end nobody is asked: keep the three best-scoring objectives.
  function trimObjectives(s) {
    s.queue = [];
    s.players.forEach(p => {
      p.objectives.sort((a, b) => objectiveValue(p, b) - objectiveValue(p, a));
      p.objectives.length = Math.min(3, p.objectives.length);
    });
  }
  const objective = id => C.OBJECTIVES.find(o => o.id === id);
  const objectiveValue = (p, id) => (objective(id).test(p) ? objective(id).vp : 0);

  function resolve(s, choice) {
    const q = s.queue[0];
    if (!q) return false;
    const p = s.players[q.player];
    if (q.type === 'patron') {
      const i = s.patrons.findIndex(g => g.id === choice);
      p.hand.push(s.patrons.splice(Math.max(0, i), 1)[0]);
    } else if (q.type === 'pick') {
      const i = q.options.findIndex(g => g.uid === Number(choice));
      if (i < 0) return false;
      p.hand.push(q.options.splice(i, 1)[0]);
      s.decks[starterDeck(s)].push(...q.options);
    } else {
      const i = p.objectives.indexOf(choice);
      if (i < 0) return false;
      p.objectives.splice(i, 1);
    }
    s.queue.shift();
    return true;
  }

  function finish(s) {
    s.over = true;
    s.phase = 'done';
    s.round = LAST_ROUND;
    const rows = s.players.map((p, i) => Object.assign({ player: i }, score(p)));
    rows.sort((a, b) => b.total - a.total || b.patron - a.patron || s.players[b.player].pips - s.players[a.player].pips);
    s.results = rows;
  }

  function score(p) {
    const all = p.hand.concat(p.discard, p.burned || []);
    const r = {
      tiles: p.tiles.reduce((n, t) => n + face(t).vp, 0),
      guests: all.reduce((n, g) => n + g.vp, 0),
      objectives: p.objectives.slice(0, 3).reduce((n, id) => n + objectiveValue(p, id), 0),
      reputation: REP_VP[level(p) - 1],
      servants: p.staff.length * 2,
      money: Math.floor(p.money / 200),
      favours: p.favours.reduce((n, f) => n + f.vp, 0),
    };
    r.total = Object.values(r).reduce((a, b) => a + b, 0);
    r.patron = all.some(g => g.patron) ? 1 : 0;
    return r;
  }

  // ---------- staffing ----------
  // Work out which servants would do each job. Returns {assign:[{staff, job}]} or {missing: role}.
  function assignStaff(p, tileDef, guests) {
    const free = p.staff.filter(w => w.zone === 'ready' || (w.zone === 'resting' && hasPerk(p, 'quarters')));
    free.sort((a, b) => (a.zone === 'ready' ? 0 : 1) - (b.zone === 'ready' ? 0 : 1));
    const jobs = tileDef.staff.map(role => ({ role, job: 'tile' }));
    for (const g of guests) {
      // A hero who works as a servant stands in for one job of that kind on the tile.
      if (g.serves) { const k = jobs.findIndex(j => j.job === 'tile' && j.role === g.serves); if (k >= 0) jobs.splice(k, 1); }
      if (g.escort) jobs.push({ role: g.escort, job: g.uid });
      if (g.service) jobs.push({ role: g.aide || (g.faction === 'B' ? 'aideB' : 'aideA'), job: g.uid });
    }
    const assign = [];
    const take = role => {
      const i = free.findIndex(w => w.role === role);
      return i < 0 ? null : free.splice(i, 1)[0];
    };
    // Exact matches first, then stand-ins.
    const unfilled = [];
    for (const j of jobs) {
      const w = take(j.role);
      if (w) assign.push({ staff: w, job: j.job }); else unfilled.push(j);
    }
    for (const j of unfilled) {
      let w = null;
      if (j.role === 'aideB') w = take('keeper');
      if (j.role === 'aideA' && hasPerk(p, 'boots')) w = take('runner');
      if (!w && ['steward', 'aideA', 'runner'].includes(j.role)) w = take('deputy');
      if (!w) return { missing: j.role };
      assign.push({ staff: w, job: j.job });
    }
    return { assign };
  }

  function matches(slot, g) {
    if (slot === 'any') return true;
    if (slot === 'family') return g.tier === 0 && !g.patron;
    return g.faction === slot || g.faction === 'C';   // the hybrid faction counts as both
  }
  // Can this exact set of guests fill the slots?
  function fits(slots, guests) {
    if (slots.length !== guests.length) return false;
    const order = slots.slice().sort((a, b) => (a === 'any') - (b === 'any'));
    const used = new Set();
    const place = i => {
      if (i === order.length) return true;
      return guests.some(g => {
        if (used.has(g.uid) || !matches(order[i], g)) return false;
        used.add(g.uid);
        const ok = place(i + 1);
        used.delete(g.uid);
        return ok;
      });
    };
    return place(0);
  }

  // Max matching of guests to slots: which slots can these guests fill?
  function matchSlots(slots, guests) {
    const owner = new Map();
    const order = slots.map((_, i) => i).sort((a, b) => (slots[a] === 'any') - (slots[b] === 'any'));
    const filled = slots.map(() => false);
    const seat = (i, seen) => guests.some(g => {
      if (seen.has(g.uid) || !matches(slots[i], g)) return false;
      seen.add(g.uid);
      if (owner.has(g.uid) && !seat(owner.get(g.uid), seen)) return false;
      owner.set(g.uid, i);
      return true;
    });
    order.forEach(i => { filled[i] = seat(i, new Set()); });
    return filled;
  }

  // Everything standing between this player and hosting a tile, whoever's turn it is.
  function blockers(s, p, tile) {
    const open = EVENTS[s.round] === 'openHoliday', lv = level(p), def = tile.def;
    const list = [];
    if (!open && !s.trials && def.level > lv) list.push({ kind: 'level', need: def.level });
    const pool = p.hand.filter(g => (open || canUse(p, g)) && willing(s, def, g));
    const filled = matchSlots(def.guests, pool);
    const short = def.guests.filter((_, i) => !filled[i]);
    if (short.length) list.push({ kind: 'guests', slots: short });
    const own = assignStaff(p, def, []);
    if (own.missing && !pool.some(g => g.serves === own.missing)) list.push({ kind: 'staff', missing: own.missing });
    if (!list.length) {
      // Slots and tile staff are fine one by one: is there a set of guests that also brings no new problem?
      let problem = null, found = false, tries = 0;
      const pick = [];
      const walk = start => {
        if (found || tries > 600) return;
        if (pick.length === def.guests.length) {
          if (!fits(def.guests, pick)) return;
          tries++;
          const st = assignStaff(p, def, pick);
          if (st.missing) { problem = { kind: 'staff', missing: st.missing }; return; }
          const r = rewards(p, tile, pick);
          if (p.money + r.money < r.cost) { problem = { kind: 'money' }; return; }
          found = true;
          return;
        }
        for (let i = start; i < pool.length; i++) { pick.push(pool[i]); walk(i + 1); pick.pop(); }
      };
      walk(0);
      if (!found && problem) list.push(problem);
    }
    return list;
  }

  function rewards(p, tile, guests, picks = {}, failed = false) {
    const f = failed ? NOTHING : face(tile);
    const r = { money: f.money, rep: f.rep, invite: f.invite, noble: f.noble, dismiss: f.dismiss, hire: f.hire || 0, recruit: [], pick: f.pick || 0, cost: 0, repLoss: 0, bonus: 0, draw: {} };
    // Ladder games turn every invitation into "n cards from rarity r".
    const draw = (rarity, n) => { if (n) r.draw[rarity] = (r.draw[rarity] || 0) + n; };
    for (const base of guests) {
      let g = base;
      if (base.choices) {
        const chosen = base.choices[picks[base.id]] || Object.values(base.choices)[0];
        g = Object.assign({}, base, chosen);
        r.pick += chosen.pick || 0;
      }
      if (g.money >= 0) r.money += g.money; else r.cost -= g.money;
      if (g.rep >= 0) r.rep += g.rep; else r.repLoss -= g.rep;
      r.invite += g.invite; r.noble += g.noble; r.dismiss += g.dismiss;
      if (g.rarity) { draw(g.rarity, g.same); draw(g.rarity + 1, g.up); draw(g.rarity + 2, g.leap); }
      if (g.recruit) r.recruit.push(g.recruit);
      // Bonus for being sent to a particular kind of tile.
      if (g.at && g.at.cat === tile.def.cat) {
        r.money += g.at.money || 0; r.rep += g.at.rep || 0;
        if (g.rarity) draw(g.rarity, g.at.same);
      }
    }
    if (p.ladder) {
      draw(1, r.invite);
      draw(nobleRarity(tile.def.level), f.noble);
      draw(3, r.noble - f.noble);   // a Champion's invitation
      r.invite = r.noble = 0;
    }
    // Match-making bonus: your heir beside a prestige guest (or patron) of the other faction.
    for (const h of guests) {
      if (h.match && guests.some(g => (g.tier === 2 || g.patron) && (g.faction !== h.faction || g.faction === 'C'))) r.bonus += h.match;
    }
    if (tile.def.cat === 'land' && hasPerk(p, 'barn')) r.bonus += 1;
    return r;
  }

  // Which deck a tile's prestige invitation reaches.
  const nobleRarity = tileLevel => (tileLevel >= 4 ? 4 : 3);

  function checkHost(s, tileUid, guestUids, picks) {
    const p = player(s);
    if (s.over || s.phase !== 'action' || s.queue.length) return { ok: false, why: 'phase' };
    const tile = p.tiles.find(t => t.uid === tileUid);
    if (!tile || tile.def.perk || tile.def.cat === 'relic' || done(tile)) return { ok: false, why: 'notHostable' };
    const open = EVENTS[s.round] === 'openHoliday';
    const lv = level(p);
    if (!open && !s.trials && tile.def.level > lv) return { ok: false, why: 'tileLevel' };
    const guests = guestUids.map(u => p.hand.find(g => g.uid === u));
    if (guests.some(g => !g) || new Set(guestUids).size !== guestUids.length) return { ok: false, why: 'hand' };
    if (!open && guests.some(g => !canUse(p, g))) return { ok: false, why: 'guestLevel' };
    if (guests.some(g => !willing(s, tile.def, g))) return { ok: false, why: 'unwilling' };
    if (!fits(tile.def.guests, guests)) return { ok: false, why: 'guests' };
    const staff = assignStaff(p, tile.def, guests);
    if (staff.missing) return { ok: false, why: 'staff', missing: staff.missing };
    const r = rewards(p, tile, guests, picks);
    if (p.money + r.money < r.cost) return { ok: false, why: 'money' };
    const out = { ok: true, tile, guests, assign: staff.assign, rewards: r };
    if (s.trials) {
      out.dice = guests.reduce((n, g) => n + diceOf(g, tile.def), 0);
      out.need = open || !tile.def.guests.length ? 0 : tile.def.level;   // no heroes sent, nothing to roll
      out.odds = oddsOf(out.dice, out.need);
    }
    return out;
  }

  function invite(s, p, deck, n) {
    const got = [];
    for (let i = 0; i < n && s.decks[deck].length; i++) {
      const g = s.decks[deck].shift();
      p.hand.push(g); got.push(g.id);
    }
    return got;
  }

  function hireable(s) { return ['aideA', 'aideB', 'runner']; }
  function hire(s, p, role) {
    if (!hireable(s).includes(role)) return false;
    p.staff.push({ uid: ++s.uid, role, zone: 'used' });
    return true;
  }

  // Pay out a set of rewards: coin, renown, invitations, helpers, dismissals and any pick-one draws.
  function applyRewards(s, p, r, hires = []) {
    p.money = Math.max(0, p.money + r.money - r.cost);
    addPips(p, r.rep + r.bonus - r.repLoss);
    const invited = s.ladder
      ? Object.entries(r.draw).flatMap(([rarity, n]) => invite(s, p, `r${rarity}`, n))
      : invite(s, p, 'casual', r.invite).concat(invite(s, p, 'noble', r.noble));
    for (let i = 0; i < r.hire; i++) hire(s, p, hires[i] || 'runner');
    // Heroes who bring their own help (the crew tops out at MAX_STAFF).
    r.recruit.forEach(role => { if (p.staff.length < MAX_STAFF) p.staff.push({ uid: ++s.uid, role, zone: 'used' }); });
    p.dismissals += r.dismiss;
    // Draw two common guests per pick and keep one.
    for (let i = 0; i < r.pick; i++) {
      const options = s.decks[starterDeck(s)].splice(0, 2);
      if (options.length === 2) s.queue.push({ type: 'pick', player: s.current, options });
      else p.hand.push(...options);
    }
    return invited;
  }

  function host(s, tileUid, guestUids, { hires = [], picks = {} } = {}) {
    const c = checkHost(s, tileUid, guestUids, picks);
    if (!c.ok) return c;
    const p = player(s);
    let r = c.rewards, roll = null;
    if (s.trials && c.need > 0) {
      const dice = Array.from({ length: c.dice }, () => 1 + Math.floor(rand(s) * 6));
      const hits = dice.filter(d => d >= HIT).length;
      roll = { dice, hits, need: c.need, ok: hits >= c.need };
      // The tile gives nothing on a failed roll; the heroes still pay out.
      if (!roll.ok) r = c.rewards = rewards(p, c.tile, c.guests, picks, true);
    }
    c.roll = roll;
    c.assign.forEach(a => { a.staff.zone = 'used'; });
    const invited = applyRewards(s, p, r, hires);
    c.guests.forEach(g => { (g.burn ? p.burned : p.discard).push(p.hand.splice(p.hand.indexOf(g), 1)[0]); });
    if (!roll || roll.ok) c.tile.flipped = !!c.tile.def.back;
    s.phase = 'buy';
    log(s, 'host', { player: s.current, tile: c.tile.def.id, guests: c.guests.map(g => g.id), rewards: r, invited, roll });
    s.lastRoll = roll ? Object.assign({ player: s.current, tile: c.tile.def.id, ctx: { tileUid, picks, hires } }, roll) : null;
    return c;
  }

  // After a failed roll, spend 3 renown pips to throw the 2s and 3s again. One reroll per roll, and only if it could still succeed.
  function canReroll(s) {
    const r = s.lastRoll;
    if (!s.trials || !r || r.rerolled || r.ok || s.over) return false;
    const low = r.dice.filter(isLow).length;
    return low > 0 && r.hits + low >= r.need && s.players[r.player].pips >= REROLL_COST;
  }
  function reroll(s) {
    if (!canReroll(s)) return false;
    const r = s.lastRoll, p = s.players[r.player], rolled = [];
    r.dice = r.dice.map((d, i) => (isLow(d) ? (rolled.push(i), 1 + Math.floor(rand(s) * 6)) : d));
    addPips(p, -REROLL_COST);
    r.rerolled = rolled; r.hits = r.dice.filter(d => d >= HIT).length; r.ok = r.hits >= r.need;
    if (r.ok) {
      // The tile's own reward arrives now; the heroes were already paid.
      const tile = p.tiles.find(t => t.uid === r.ctx.tileUid);
      const f = rewards(p, tile, [], r.ctx.picks);
      f.bonus = 0;
      applyRewards(s, p, f, r.ctx.hires);
      tile.flipped = !!tile.def.back;
    }
    log(s, 'reroll', { player: r.player, tile: r.tile, dice: r.dice.slice(), rolled, hits: r.hits, need: r.need, ok: r.ok });
    return true;
  }

  function pass(s, choice) {
    if (s.over || s.phase !== 'action' || s.queue.length) return false;
    const p = player(s);
    p.hand.push(...p.discard.splice(0));
    p.staff.forEach(w => { w.zone = 'ready'; });
    if (choice === 'market') refreshMarket(s); else p.money += 200;
    s.phase = 'buy';
    log(s, 'pass', { player: s.current, choice });
    return true;
  }

  function canBuy(s, where, i) {
    const list = where === 'reserve' ? s.reserve : s.market;
    const t = list[i], p = player(s);
    if (s.over || s.phase !== 'buy' || s.queue.length || !t) return false;
    if (s.bought && !s.unlimited) return false;
    if (p.tiles.some(x => x.def.id === t.def.id)) return false;
    return p.money >= price(s, where, i);
  }

  function buy(s, where, i) {
    if (!canBuy(s, where, i)) return false;
    const p = player(s), cost = price(s, where, i);
    const list = where === 'reserve' ? s.reserve : s.market;
    const [t] = list.splice(i, 1);
    p.money -= cost;
    p.tiles.push(t);
    if (t.def.perk === 'deputy') p.staff.push({ uid: ++s.uid, role: 'deputy', zone: 'ready' });
    // The market is a conveyor: tiles above the one bought slide down a slot and the new tile enters at the top.
    if (where === 'market') fillMarket(s);
    s.bought++;
    log(s, 'buy', { player: s.current, tile: t.def.id, cost });
    return true;
  }

  function special(s, kind, arg) {
    if (s.over || s.queue.length) return false;
    const p = player(s);
    if (kind === 'borrow') {
      if (p.pips < 2) return false;
      addPips(p, -2); p.money += 100;
    } else if (kind === 'ready') {
      const w = p.staff.find(x => x.uid === arg && x.zone !== 'ready');
      if (!w || p.pips < 3) return false;
      addPips(p, -3); w.zone = 'ready';
    } else if (kind === 'market') {
      if (p.pips < 4 || s.refreshed) return false;
      addPips(p, -4); s.refreshed = true; refreshMarket(s);
    } else if (kind === 'gossip') {
      const target = s.players[arg];
      const w = p.staff.find(x => x.zone === 'ready');
      if (!hasPerk(p, 'gossip') || s.gossiped || s.phase !== 'action' || !target || target === p || !w) return false;
      s.gossiped = true; w.zone = 'used';
      addPips(target, -1); addPips(p, 1);
    } else return false;
    log(s, 'special', { player: s.current, kind });
    return true;
  }

  function useFavour(s, id, arg) {
    if (s.over || s.queue.length) return false;
    const p = player(s);
    const i = p.favours.findIndex(f => f.id === id);
    if (i < 0) return false;
    const { kind } = p.favours[i];
    if (kind === 'readyAll') p.staff.forEach(w => { w.zone = 'ready'; });
    else if (kind === 'market') refreshMarket(s);
    else if (kind === 'buys') s.unlimited = true;
    else if (kind === 'recall') {
      const j = p.discard.findIndex(g => g.uid === arg);
      if (j < 0) return false;
      p.hand.push(p.discard.splice(j, 1)[0]);
    } else if (kind === 'rep') addPips(p, 2);
    else if (kind === 'money') p.money += 300;
    else if (kind === 'noble') invite(s, p, s.ladder ? 'r3' : 'noble', 1);
    else if (kind === 'hire') { if (!hire(s, p, arg)) return false; }
    p.favours.splice(i, 1);
    log(s, 'favour', { player: s.current, kind });
    return true;
  }

  function dismiss(s, guestUid) {
    const p = player(s);
    if (s.over || s.phase !== 'buy' || p.dismissals < 1) return false;
    for (const pile of [p.hand, p.discard]) {
      const i = pile.findIndex(g => g.uid === guestUid && g.tier > 0);
      if (i >= 0) {
        const [g] = pile.splice(i, 1);
        s.decks[deckOf(s, g)].push(g);
        p.dismissals--;
        log(s, 'dismiss', { player: s.current, guest: g.id });
        return true;
      }
    }
    return false;
  }

  // Every legal guest set for a tile (used by the computer player and the "suggest" button).
  function guestSets(s, tile) {
    const p = player(s), open = EVENTS[s.round] === 'openHoliday';
    const pool = p.hand.filter(g => (open || canUse(p, g)) && willing(s, tile.def, g));
    const n = tile.def.guests.length, out = [], pick = [];
    const walk = start => {
      if (pick.length === n) {
        const c = checkHost(s, tile.uid, pick.map(g => g.uid));
        if (c.ok) out.push(c);
        return;
      }
      for (let i = start; i <= pool.length - (n - pick.length) && out.length < 600; i++) {
        pick.push(pool[i]); walk(i + 1); pick.pop();
      }
    };
    walk(0);
    return out;
  }

  // Courtship rounds advance by themselves. Season is which theme is showing.
  const Engine = {
    createGame, checkHost, blockers, done, matchSlots, host, pass, buy, canBuy, price, special, useFavour, dismiss, resolve, endTurn,
    deckOf, nobleRarity, guestSets, score, level, face, player, season, themeVP, assignStaff, objective, hasPerk, hireable,
    EVENTS, COURT_ROUNDS, LAST_ROUND, REP_VP, MAX_PIPS, MAX_LEVEL, pipsFor, canUse, MAX_STAFF, willing, diceOf, oddsOf, canReroll, reroll, HIT, REROLL_COST, APT_KEY,
  };
  if (typeof module !== 'undefined') module.exports = Engine;
  else root.Engine = Engine;
})(this);
