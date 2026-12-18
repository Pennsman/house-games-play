// Computer player: greedy, one turn at a time. step() does one visible action.
(function (root) {
  const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;

  function hostValue(s, c) {
    const p = E.player(s), r = c.rewards, late = s.round / 16;
    const t = c.tile;
    let v = (r.money - r.cost) / 100 * (1.2 - late * 0.7)
      + (r.rep + r.bonus - r.repLoss) * (p.pips >= E.MAX_PIPS ? 0 : 2)
      + (r.invite * 1.2 + r.noble * 3 + drawValue(r.draw)) * (1.3 - late)
      + r.hire * (p.staff.length < 8 ? 3.5 : 0.5) * (1.3 - late)
      + r.pick * 1.8 * (1.3 - late);
    // Flipping a tile is permanent VP.
    if (!t.flipped && t.def.back) v += (t.def.back.vp - t.def.front.vp) * 1.5 + (t.def.back.fair ? 8 * (1 - late) : 0);
    v += c.guests.reduce((n, g) => n + Math.min(0, g.vp) * 0.3, 0);
    // Trials games: a failed roll loses the tile's share of the reward, so count about half of it as at risk.
    if (c.odds !== undefined) v *= 0.5 + 0.5 * c.odds;
    return v;
  }

  // Rarer draws are worth more (ladder games).
  const drawValue = draw => Object.entries(draw || {}).reduce((n, [rarity, k]) => n + k * (0.5 + 0.7 * rarity), 0);

  function bestHost(s) {
    let best = null;
    for (const tile of E.player(s).tiles) {
      if (tile.def.perk || tile.def.cat === 'relic') continue;
      for (const c of E.guestSets(s, tile)) {
        const v = hostValue(s, c);
        if (!best || v > best.v) best = { v, c };
      }
    }
    return best;
  }

  function hires(s) {
    const p = E.player(s), count = role => p.staff.filter(w => w.role === role).length;
    const a = E.hireable(s).slice().sort((x, y) => count(x) - count(y));
    return [a[0], a[1]];
  }

  // Which side of each either-or family card to take.
  function picks(s) {
    const p = E.player(s), all = p.hand.concat(p.discard);
    return {
      famSpouse: all.some(g => g.tier === 1 && g.vp < 0) ? 'dismiss' : 'draw',
      famChild: p.money < 400 || p.pips >= E.MAX_PIPS ? 'money' : 'rep',
    };
  }
  const guestValue = g => g.vp * 2 + g.rep * 2 + g.money / 100 + g.invite + g.noble * 3 + g.dismiss + (g.same || 0) + (g.up || 0) * 2 + (g.leap || 0) * 3;

  function tileValue(s, t) {
    const p = E.player(s), f = E.face(t), late = s.round / 16;
    const vp = t.def.back ? t.def.back.vp : f.vp;
    let v = vp + (t.def.cat === 'relic' ? 8 * (1 - late) + 2 : 0);
    if (t.def.cat === s.themes[E.season(s)]) v += 3;
    if (t.def.back) v += t.def.level <= E.level(p) + 1 ? (1 - late) * 6 : -2;
    if (t.def.perk && t.def.perk !== 'gossip') v += (1 - late) * 3;
    v -= Math.max(0, t.def.guests.length - 3) * (late < 0.4 ? 2 : 0);
    return v;
  }

  function step(s) {
    if (s.over) return false;
    if (s.queue.length) {
      const q = s.queue[0], p = s.players[q.player];
      if (q.type === 'patron') return E.resolve(s, p.pips < 20 ? 'patronA' : 'patronB');
      if (q.type === 'pick') return E.resolve(s, q.options.slice().sort((a, b) => guestValue(b) - guestValue(a))[0].uid);
      const worst = p.objectives.slice().sort((a, b) => worth(p, a) - worth(p, b))[0];
      return E.resolve(s, worst);
    }
    const p = E.player(s);
    if (s.phase === 'action') {
      const useful = p.favours.find(f => f.kind === 'readyAll' && p.staff.filter(w => w.zone !== 'ready').length >= 4 && s.round > 12);
      if (useful) return E.useFavour(s, useful.id);
      const best = bestHost(s);
      const tired = p.discard.length + p.staff.filter(w => w.zone !== 'ready').length;
      if (best && best.v > Math.min(5, tired * 0.6)) {
        const res = E.host(s, best.c.tile.uid, best.c.guests.map(g => g.uid), { hires: hires(s), picks: picks(s) });
        // Spend renown on a reroll only when it is a good bet and the pips can be spared.
        if (res.ok && E.canReroll(s)) {
          const r = s.lastRoll, low = r.dice.filter(d => d === 2 || d === 3).length;
          if (E.oddsOf(low, r.need - r.hits) >= 0.5 && p.pips >= E.REROLL_COST + 3) E.reroll(s);
        }
        return !!res.ok;
      }
      return E.pass(s, p.money < 800 ? 'money' : 'market');
    }
    if (p.dismissals > 0) {
      const bad = p.hand.concat(p.discard).filter(g => g.tier === 1 && g.vp < 0).sort((a, b) => a.vp - b.vp)[0];
      if (bad) return E.dismiss(s, bad.uid);
      p.dismissals = 0;
    }
    let pick = null;
    const consider = (where, list) => list.forEach((t, i) => {
      if (!E.canBuy(s, where, i)) return;
      const v = tileValue(s, t) - E.price(s, where, i) / 200;
      if (v > 1 && (!pick || v > pick.v)) pick = { v, where, i };
    });
    consider('market', s.market);
    consider('reserve', s.reserve);
    if (pick) return E.buy(s, pick.where, pick.i);
    return E.endTurn(s);
  }

  function worth(p, id) {
    const o = E.objective(id);
    return o.test(p) ? o.vp : o.vp * 0.3;
  }

  const AI = { step, bestHost };
  if (typeof module !== 'undefined') module.exports = AI;
  else root.AI = AI;
})(this);
