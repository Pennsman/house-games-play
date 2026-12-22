// Browser interface. Draws the engine state with the chosen theme's words.
(function () {
  const E = window.Engine, C = window.Content, AI = window.AI;
  const app = document.getElementById('app');
  const FX = window.FX;
  const SAVE = 'housegames.save.v1';
  // The phone layout: one pane at a time, chosen from the bar at the bottom. Matches css/mobile.css.
  const phone = () => window.matchMedia('(max-width:760px), (max-height:500px) and (pointer:coarse)').matches;

  // Words a theme may override.
  const DEFAULTS = { guest: 'guest', guests: 'guests', verb: 'held', party: 'with', servants: 'Servants', objectives: 'Ambitions', tiles: 'Your tiles' };
  const themeFor = id => { const t = window.Themes[id]; return Object.assign({}, t, { words: Object.assign({}, DEFAULTS, t.words) }); };

  let S = null;          // game state
  let T = null;          // theme
  const fresh = () => ({ tile: null, guests: [], picks: {} });
  let ui = fresh();
  let lastFocus = '';
  let tab = 'tiles';     // the pane a phone shows
  let tabFor = '';       // the step that last chose it, so a tap on the bar is not overridden
  let lastTab = '';
  let celebrated = false;
  const scrolls = {};
  let timer = null;
  const setup = { theme: 'haunted', opponents: 2, humans: 1, houses: ['vampire', 'mummy', 'ghost', 'werewolf'] };

  const hasSave = () => { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } };

  // ---------- art ----------
  // Pictures live in art/game/<edition>/<style>/<id>.jpg. A missing one just leaves the plain card.
  // A variant edition (`base`) shares its pictures and icons with the edition it is built on.
  const baseId = theme => theme.base || theme.id;
  const artKey = theme => `housegames.art.${theme}`;
  function artStyle(theme) {
    let saved = null;
    try { saved = localStorage.getItem(artKey(theme.id)); } catch (e) { /* private mode */ }
    return theme.art.find(a => a[0] === saved) || theme.art[0];
  }
  // The published copy has no single files: each style is one script, fetched when first needed.
  const fetching = new Set();
  function artSrc(id, theme = T) {
    const style = artStyle(theme)[0], packs = window.ArtPacks;
    if (!packs) return `art/game/${baseId(theme)}/${style}/${id}.${window.ArtExt || 'jpg'}`;
    const key = `${baseId(theme)}/${style}`;
    if (packs[key]) return packs[key][id] || '';
    if (!fetching.has(key)) {
      fetching.add(key);
      const script = document.createElement('script');
      script.src = `art/${baseId(theme)}-${style}.js`;
      script.onload = () => draw();
      script.onerror = () => fetching.delete(key);   // try again on the next redraw
      document.head.appendChild(script);
    }
    return '';
  }
  // `then` is the picture to fall back on when this one does not exist (a flip side not painted yet).
  const art = (id, cls = '', theme = T, then = '') => {
    const next = then ? artSrc(then, theme) : '';
    return `<img class="art ${cls}" src="${artSrc(id, theme)}" alt="" draggable="false" ${next ? `data-then="${next}" onerror="if(this.dataset.then){this.src=this.dataset.then;this.dataset.then='';}else this.remove()"` : 'onerror="this.remove()"'}>`;
  };
  // Tiles: a flip arrow that shows the other side large; tap the picture to put it away.
  function flipBtn(t, d) {
    const front = tileArt(d.id), name = tileName(d);
    const other = !d.back ? front : t.flipped ? front : `${front}-done`;
    const label = !d.back ? name : `${name} (${t.flipped ? 'before' : 'improved'})`;
    return `<button class="zoom flipbtn" data-act="zoom" data-flip="${d.back ? 1 : ''}" data-id="${other}" data-name="${esc(label)}" aria-label="Flip ${esc(name)} to see its other side">${ic('flip')}</button>`;
  }
  const zoomBtn = (id, name) => `<button class="zoom" data-act="zoom" data-id="${id}" data-name="${esc(name)}" aria-label="View picture of ${esc(name)}">${ic('expand')}</button>`;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Icons: `ic` is the same everywhere, `tic` differs by edition (crew, factions, tile kinds).
  const ic = (name, cls = '') => window.Icons.svg(name, cls);
  const tic = (key, cls = '', theme = T) => ic(window.Icons.key(baseId(theme), key), cls);
  const coin = n => `<span class="nw">${n}${ic('coin')}</span>`;
  const repIc = () => tic('rep', 'rep');
  // Games with six rarity decks name the deck every invitation comes from.
  const ladder = () => !!(S && S.ladder);
  // Rarity as a badge: a pebble, a diamond, a cut gem, a star, a crown and a sunburst, in the rarity's colour.
  const RARITY_SHAPE = {
    1: '<circle cx="12" cy="12" r="6"/>',
    2: '<path d="M12 3l7 9-7 9-7-9z"/>',
    3: '<path d="M7 4h10l5 6-10 11L2 10z"/><path d="M2 10h20M8 4l4 17M16 4l-4 17" fill="none" stroke="#0007" stroke-width="1"/>',
    4: '<path d="M12 2l3 7 7.500.600-5.700 5 1.800 7.400L12 18l-6.600 4 1.800-7.400-5.700-5L9 9z"/>',
    5: '<path d="M3 18l-1-11 5.500 5L12 4l4.500 8L22 7l-1 11z"/><rect x="3" y="19.500" width="18" height="2" rx="1"/>',
    6: '<path d="M12 1l2.500 6.500L21 5l-2.500 6.500L23 12l-4.500.500L21 19l-6.500-2.500L12 23l-2.500-6.500L3 19l2.500-6.500L1 12l4.500-.500L3 5l6.500 2.500z"/><circle cx="12" cy="12" r="3" fill="#0008"/>',
  };
  function rarityIcon(g) {
    const r = g.rarity || (g.tier === 2 ? 3 : g.tier === 1 ? 1 : 0);
    const name = g.rarity ? T.rarities[g.rarity - 1] : g.tier === 0 ? 'Family' : g.tier === 2 ? T.words.noble : T.words.common;
    const body = r ? RARITY_SHAPE[r] : '<path d="M12 3l9 8h-3v9h-4v-6h-4v6H6v-9H3z"/>';
    return `<span class="rico r${r}" title="${esc(name)}"><svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg></span>`;
  }
  const rarityTag = r => `<span class="rr r${r}">${T.rarities[r - 1]}</span>`;
  // A small rarity badge for card text: "2 [gem]" means two cards of that rarity.
  const rarityGlyph = (r, name) => `<span class="rii r${r}" title="${esc(name || T.rarities[r - 1])}"><svg viewBox="0 0 24 24" aria-hidden="true">${RARITY_SHAPE[r]}</svg></span>`;
  const drawText = (r, n) => `<span class="nw">+${n}</span>${rarityGlyph(r)}`;
  const words = text => (ladder() ? text.replace('noble guests', 'rare-or-better heroes').replace('a noble guest', 'a rare hero') : text)
    .replace(/£(\d+)/g, (_, n) => coin(n))
    .replace(/\{(\w+)\}/g, (_, k) => (k === 'rep' ? repIc() : k === 'relic' ? T.categories.relic[0] : (T.factions[k] || T.categories[k])[0]));

  // ---------- names ----------
  // Family members belong to a house (haunted only); everyone else is the same for all players.
  const inHouse = (g, house) => !!(T.houses && g.tier === 0 && !g.patron && house);
  function person(g, house = g.house) {
    if (T.heroes && T.heroes[g.id]) return T.heroes[g.id];
    if (inHouse(g, house)) return T.houses[house].members[g.id];
    if (g.tier === 0) return T.guests[g.id];
    // The id says which list holds the name; tier can differ between the two deck layouts.
    return T[g.id[0] === 'n' ? 'noble' : 'common'][g.faction][Number(g.id.slice(2))];
  }
  const artId = (g, house = g.house) => (inHouse(g, house) ? `${house}-${g.id}` : g.id);
  const guestById = id => [...C.GUESTS, ...C.LADDER, ...C.FAMILY, ...C.PATRONS].find(g => g.id === id);
  const tileName = def => T.tiles[def.id];
  const roleName = r => T.roles[r][0];

  // ---------- pieces ----------
  // `at.level` is the tile's level, which decides how rare its prestige invitation is.
  function effects(o, at = {}) {
    const bits = [];
    if (o.money > 0) bits.push(`+${coin(o.money)}`);
    if (o.money < 0) bits.push(`<span class="bad">costs ${coin(-o.money)}</span>`);
    if (o.rep > 0) bits.push(`+${o.rep}${repIc()}`);
    if (o.rep < 0) bits.push(`<span class="bad">${o.rep}${repIc()}</span>`);
    if (o.invite) bits.push(ladder() ? drawText(1, o.invite) : `<span class="nw">+${o.invite}</span>${rarityGlyph(1, T.words.common)}`);
    if (o.noble) bits.push(ladder() ? drawText(at.level ? E.nobleRarity(at.level) : 3, o.noble) : `<span class="nw">+${o.noble}</span>${rarityGlyph(3, T.words.noble)}`);
    if (o.same) bits.push(drawText(o.rarity, o.same));
    if (o.up) bits.push(drawText(o.rarity + 1, o.up));
    if (o.leap) bits.push(`${drawText(o.rarity + 2, o.leap)}`);
    for (const [r, n] of Object.entries(o.draw || {})) bits.push(drawText(+r, n));
    if (o.dismiss) bits.push(`${ic('door')}dismiss ${o.dismiss}`);
    if (o.hire) bits.push(`${ic('hire')}hire ${o.hire}`);
    if (typeof o.recruit === 'string') bits.push(`${ic('hire')}hire a ${roleName(o.recruit)}`);
    for (const role of o.recruits || []) bits.push(`${ic('hire')}hire a ${roleName(role)}`);
    if (o.serves) bits.push(`<span title="Works as your ${roleName(o.serves)}">Works as ${tic(o.serves)}</span>`);
    if (o.at) {
      const { cat, ...rest } = o.at;
      bits.push(`<span class="at" title="Only when sent to a ${T.categories[cat][0]}">At ${tic(cat)}: ${effects(Object.assign({ rarity: o.rarity }, rest))}</span>`);
    }
    if (o.boost && trials()) bits.push(`<span title="+${o.boost.n} dice at a ${T.categories[o.boost.cat][0]}">+${o.boost.n}${ic('die')} at ${tic(o.boost.cat)}</span>`);
    if (o.burn) bits.push(`<span title="This card is discarded for good after it is used">${ic('burn')}</span>`);
    if (o.fair) bits.push(`${ic('tent')}Future ${T.events.fair[0]}s produce 300 coin and 2${repIc()}`);
    if (o.pick) bits.push(`${ic('cards')}draw 2${ladder() ? rarityGlyph(1, T.words.common) : ` ${T.words.common}`}, keep 1`);
    if (o.match) bits.push(`+${o.match}${repIc()} beside ${T.factions.B[1]} ${ladder() ? 'rare+' : T.words.noble}`);
    if (o.choices) bits.push(Object.values(o.choices).map(c => effects(c, at)).join(' <i>or</i> '));
    return bits.join(' · ');
  }

  const PERKS = {
    deputy: () => `Extra help: the ${roleName('deputy')} can do the work of your ${roleName('steward')}, ${roleName('aideA')} or ${roleName('runner')}`,
    quarters: () => `Resting ${T.words.servants.toLowerCase()} can still work`,
    boots: () => `${roleName('runner')} can stand in for ${roleName('aideA')}`,
    barn: () => `+1${repIc()} whenever you use a ${T.categories.land[0]} tile`,
    gossip: () => `Once a turn, spend a servant: a rival loses 1${repIc()} and you gain 1`,
  };

  const slotName = s => (s === 'any' ? T.words.guest : s === 'family' ? 'family member' : `${T.factions[s][0]} ${T.words.guest}`);
  // Why something cannot be used, in words short enough for a card.
  function blockerText(b) {
    if (b.kind === 'level') return `Needs ${repIc()} level ${b.need}`;
    if (b.kind === 'staff') return `No ${roleName(b.missing)} free`;
    if (b.kind === 'money') return 'Not enough coin';
    const count = {};
    b.slots.forEach(s => { count[s] = (count[s] || 0) + 1; });
    return `Short ${Object.entries(count).map(([s, n]) => {
      if (n === 1) return `1 ${slotName(s)}`;
      if (s === 'family') return `${n} family members`;
      return `${n} ${s === 'any' ? '' : `${T.factions[s][0]} `}${T.words.guests}`;
    }).join(', ')}`;
  }

  // `marks` shows which slots are filled (by the chosen guests) or missing (nobody in hand can).
  function needs(def, marks = {}) {
    const short = (marks.short || []).slice();
    const slots = def.guests.map((s, i) => {
      const j = short.indexOf(s);
      if (j >= 0) short.splice(j, 1);
      const state = marks.filled && marks.filled[i] ? 'filled' : j >= 0 ? 'miss' : '';
      const icon = s === 'any' ? ic('person') : s === 'family' ? ic('house') : tic(s);
      return `<i class="slot ${s === 'A' || s === 'B' ? `f${s}` : ''} ${state}" title="${slotName(s)}">${icon}</i>`;
    }).join('');
    const staff = def.staff.map(r => `<span class="${marks.staff === r ? 'miss' : ''}" title="${roleName(r)}">${tic(r)}</span>`).join('');
    return `<div class="needs">${staff ? `<span class="plus">${staff}</span>` : ''}${slots}</div>`;
  }

  const vpSeal = vp => (vp ? `<span class="vp ${vp < 0 ? 'neg' : ''}" title="${vp} victory points"><b>${vp}</b><i>VP</i></span>` : '');

  const flipSeal = vp => `<span class="vp flip" title="${vp} victory points on the other side"><b>${vp}</b></span>`;
  // A tile that shares its id with a servant needs its own picture.
  const tileArt = id => (C.ROLES.includes(id) ? `tile-${id}` : id);
  // A tile that has been improved shows its second picture: the need on the front, the deed on the back.
  const sideArt = t => (t.flipped && t.def.back ? `${tileArt(t.def.id)}-done` : tileArt(t.def.id));

  function tileCard(t, { action = '', priceTag = null, cls = '', flag = '', marks = {} } = {}) {
    const d = t.def;
    let body, vp = d.front.vp, back = null;
    if (d.perk) body = `<p>${PERKS[d.perk]()}</p>`;
    else if (d.cat === 'relic') body = `<p>+1${repIc()} at the start of your turns</p>`;
    else {
      const f = E.face(t);
      vp = f.vp;
      if (!t.flipped && d.back) back = d.back.vp;
      const next = back !== null ? `<small class="next">Improves to ${effects(d.back, { level: d.level }) || 'the other side'}</small>` : '';
      body = `${E.done(t) ? '' : needs(d, marks)}<p class="gain">${effects(f, { level: d.level }) || '—'}</p>${next}`;
    }
    return `<div class="tile c-${d.cat} ${t.flipped ? 'flipped' : ''} ${cls}" data-tile="${t.uid}" data-key="t${t.uid}" ${action}>
      <div class="scene"><span class="glyph">${tic(d.cat)}</span>${art(sideArt(t), '', T, tileArt(d.id))}
        <b class="lvl" title="${trials() && !d.perk && d.cat !== 'relic' ? `Heroes must roll ${d.level} hit${d.level > 1 ? 's' : ''} (4-6)` : `${T.words.rep} level needed`}">${d.level}${trials() && !d.perk && d.cat !== 'relic' ? ic('die', 'tiny') : ''}</b>${flipBtn(t, d)}
        <header><span class="emblem" title="${T.categories[d.cat][0]}">${tic(d.cat)}</span><span>${esc(tileName(d))}</span></header></div>
      ${flag ? `<div class="flag">${flag}</div>` : ''}
      <div class="info">${body}<footer><span class="seals">${vpSeal(vp)}${back === null ? '' : flipSeal(back)}</span>${priceTag === null ? '' : `<span class="price">${coin(priceTag)}</span>`}</footer></div></div>`;
  }

  const aideOf = g => g.aide || (g.faction === 'B' ? 'aideB' : 'aideA');
  // Which of this guest's servants cannot be found once the tile and the chosen guests have theirs.
  function lacking(p, def, picked, g) {
    const base = def && !E.assignStaff(p, def, picked).missing ? def : { staff: [] };
    const gone = [];
    let trial = g;
    for (let i = 0; i < 2; i++) {
      const role = E.assignStaff(p, base, picked.concat(trial)).missing;
      if (!role) break;
      gone.push(role);
      if (trial.escort === role) trial = Object.assign({}, trial, { escort: null });
      else if (trial.service && aideOf(trial) === role) trial = Object.assign({}, trial, { service: false });
      else break;
    }
    return gone;
  }

  // Trials games: one icon per point of willingness for quests, delves and battles.
  const trials = () => !!(S && S.trials);
  const APT_CATS = { quest: 'hall', delve: 'sport', battle: 'grand', district: 'land' };
  const APT_WHY = { quest: 'travel, time, commitment', delve: 'grit, greed, a quick eye', battle: 'bravery, combat experience, discipline', district: 'local knowledge, a steady hand' };
  function aptCol(g) {
    let out = '';
    if (g.any) {
      out = `<span class="aptany" title="Goes on any kind of tile">∞</span>`;
    } else {
      const a = g.apt || {};
      out = Object.keys(APT_CATS).filter(k => a[k] > 0).map(k =>
        `<span class="aptic" title="${T.categories[APT_CATS[k]][0]}s (${APT_WHY[k]})">${tic(APT_CATS[k])}</span>`).join('');
      if (!out) out = '<span class="aptic none" title="Will not go on quests, delves, battles or districts">–</span>';
    }
    return `<div class="aptcol">${out}</div>`;
  }
  // The hero's level: the Renown you need to use them and, in Trials, the dice they roll. Family cards have no level.
  function levelBox(g) {
    if (g.tier === 0 && !g.req) return '';
    const n = g.req || g.level;
    const tip = trials() ? `Level ${n}: needs ${T.words.rep} level ${n}. Rolls ${E.diceOf(g)} ${E.diceOf(g) === 1 ? 'die' : 'dice'}` : `Level ${n}: needs ${T.words.rep} level ${n}`;
    return `<span class="lvlbox" title="${tip}">${n}</span>`;
  }
  function guestCard(g, { action = '', cls = '', extra = '', flag = '', missing = [], house = g.house } = {}) {
    const [name, icon] = person(g, house);
    const role = aideOf(g);
    const gap = r => (missing.includes(r) ? 'miss' : '');
    // Servants the hero needs go in front of the payout: "icon: payout".
    const need = [...new Set([g.service ? role : null, g.escort].filter(Boolean))];   // never the same icon twice
    const reqs = need.length ? `<span class="reqs">${need.map(r => `<span class="${gap(r)}" title="Needs: ${roleName(r)}">${tic(r)}</span>`).join('')}</span>: ` : '';
    return `<div class="guest tier${g.tier} f${g.faction} ${g.rarity ? `r${g.rarity}` : ''} ${cls}" data-guest="${g.uid || ''}" ${g.uid ? `data-key="g${g.uid}"` : ''} ${action}>
      <span class="glyph">${icon}</span>${art(artId(g, house), 'portrait')}
      <div class="corner"><span class="side" title="${T.factions[g.faction][0]}">${tic(g.faction)}</span>
      </div>${trials() ? aptCol(g) : ''}
      ${rarityIcon(g)}${levelBox(g)}
      <div class="plaque">${flag ? `<div class="flag">${flag}</div>` : ''}<header>${esc(name)}</header>
        <p>${reqs}${effects(g) || '—'}</p></div>${vpSeal(g.vp)}${cls.includes('chosen') ? `<span class="tick">${ic('check')}</span>` : ''}${extra}</div>`;
  }

  // Every servant, grouped by when they can next work.
  function staffRow(p, mine) {
    const quarters = E.hasPerk(p, 'quarters');
    const zones = [['ready', 'Ready now'], ['resting', quarters ? 'Resting (can work)' : 'Back next turn'], ['used', 'Back in 2 turns']];
    return zones.map(([z, label]) => {
      const list = p.staff.filter(w => w.zone === z);
      if (!list.length && z !== 'ready') return '';
      return `<div class="zone z-${z}"><label>${label}</label><div>${list.map(w => {
        const wake = mine && z !== 'ready';
        const title = `${roleName(w.role)} · ${label}${wake ? ` · click to make ready for 3 ${T.words.rep}` : ''}`;
        return `<button class="servant" data-staff="${w.uid}" title="${title}" aria-label="${title}" ${wake && p.pips >= 3 ? `data-act="ready" data-id="${w.uid}"` : 'disabled'}><span class="medal">${tic(w.role)}${art(w.role)}</span><span class="badge">${tic(w.role)}</span><em>${roleName(w.role)}</em></button>`;
      }).join('') || '<span class="none">none</span>'}</div></div>`;
    }).join('');
  }

  // The status bar: always on screen, whatever the stage. Where the game is, what you have, who is free to work.
  function hud(p, mine) {
    const lv = E.level(p), top = lv >= E.MAX_LEVEL, cost = top ? lv : lv + 1, into = top ? cost : p.pips - E.pipsFor(lv);
    return `<div class="hud">
      ${roundInfo()}
      <button class="roundchip" data-act="calendar" aria-label="Round ${S.round} of 16: see the calendar"><b>${S.round}</b><small>of 16</small></button>
      <div class="counter gold" id="hud-money">${ic('coin', 'big')}<span><b>${p.money}</b><small>coin</small></span></div>
      <div class="counter fame" id="hud-rep">${tic('rep', 'big rep')}<span><b>${lv}</b><span class="pips">${Array.from({ length: cost }, (_, i) => `<i class="${i < into ? 'on' : ''}"></i>`).join('')}</span>
        <small>${top ? 'highest' : `${cost - into} to level ${lv + 1}`}</small></span></div>
      <div class="crew">${staffRow(p, mine)}</div>
      <button class="menubtn" data-act="menu" title="Menu" aria-label="Menu">${ic('menu')}<span>Menu</span></button>
    </div>`;
  }

  // ---------- atmosphere ----------
  // A dim painting behind the table, with slow motes drifting over it. Both live outside #app so
  // redraws leave them alone.
  const sky = document.createElement('div');
  sky.className = 'sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = `<img alt="">${Array.from({ length: 18 }, (_, i) =>
    `<i style="--x:${(i * 41) % 100}%;--s:${3 + (i * 7) % 5}px;--t:${16 + (i * 5) % 17}s;--d:-${(i * 13) % 31}s;--w:${(i % 2 ? 1 : -1) * (20 + (i * 11) % 50)}px"></i>`).join('')}`;
  document.body.prepend(sky);
  function backdrop(theme) {
    const img = sky.firstElementChild, src = artSrc('cover', theme);
    if (src && img.getAttribute('src') !== src) img.setAttribute('src', src);
  }

  // ---------- log ----------
  function logLine(e) {
    const who = e.player === undefined ? '' : esc(S.players[e.player].name);
    if (e.type === 'host') {
      const list = e.guests.map(id => person(guestById(id), S.players[e.player].house)[0]);
      const r = e.rewards;
      const sum = effects({ money: r.money - r.cost, rep: r.rep + r.bonus - r.repLoss, draw: r.draw, invite: r.invite, noble: r.noble, dismiss: r.dismiss, hire: r.hire, recruits: r.recruit });
      const rolled = e.roll ? ` Rolled ${e.roll.dice.length} dice: ${HITS(e.roll.hits)} (needed ${e.roll.need}), ${e.roll.ok ? 'success' : 'failed, no tile reward'}.` : '';
      return `<b>${who}</b> ${T.words.verb} ${esc(T.tiles[e.tile])}${list.length ? ` ${T.words.party} ${list.map(esc).join(', ')}` : ''}.${rolled} ${sum}`;
    }
    if (e.type === 'reroll') return `<b>${who}</b> spent ${E.REROLL_COST} ${repIc()} to reroll: ${HITS(e.hits)} (needed ${e.need}), ${e.ok ? 'success, the tile pays out' : 'still short'}.`;
    if (e.type === 'pass') return `<b>${who}</b> took a ${T.words.pass.toLowerCase()} and ${e.choice === 'money' ? `collected ${coin(200)}` : `refreshed the ${T.words.market}`}.`;
    if (e.type === 'buy') return `<b>${who}</b> bought ${esc(T.tiles[e.tile])} for ${coin(e.cost)}.`;
    if (e.type === 'courtship') {
      const names = e.winners.map(i => esc(S.players[i].name)).join(' and ');
      return `<b>${T.words.courtship}:</b> ${e.winners.length ? `${names} ${e.winners.length > 1 ? 'tie' : 'wins'}` : 'no one has anything to show'} (${e.scores.join(' / ')} VP).`;
    }
    if (e.type === 'event') return `<b>${T.events[e.event][0]}.</b> ${rich(T.events[e.event][1])}`;
    if (e.type === 'fairPay') return `<b>${who}</b> is paid for the ${T.events.fair[0]}.`;
    if (e.type === 'favour') return `<b>${who}</b> used an ${T.words.favour.toLowerCase()} card.`;
    if (e.type === 'dismiss') return `<b>${who}</b> sent a ${T.words.guest} away.`;
    if (e.type === 'special' && e.kind === 'gossip') return `<b>${who}</b> spread whispers.`;
    return '';
  }

  // ---------- screens ----------
  function drawSetup() {
    document.body.className = `theme-${baseId(window.Themes[setup.theme])} theme-${setup.theme} in-setup`;
    const themes = Object.values(window.Themes).map(t => `
      <button class="edition e-${t.id} ${setup.theme === t.id ? 'on' : ''}" data-act="pickTheme" data-id="${t.id}">
        <span class="cover">${art('cover', '', themeFor(t.id))}<h2>${t.title}</h2></span>
        <span class="blurb"><span>${t.tagline}</span><small>${tic('courtship', '', t)}${t.goal}</small></span></button>`).join('');
    const th = window.Themes[setup.theme];
    const houses = !th.houses ? '' : Array.from({ length: setup.humans }, (_, seat) => `
      <div class="houses"><h3>${setup.humans === 1 ? 'Your family' : `Player ${seat + 1}’s family`}</h3>${Object.entries(th.houses).map(([id, h]) => `
        <button class="house ${setup.houses[seat] === id ? 'on' : ''}" data-act="pickHouse" data-id="${id}" data-seat="${seat}">
          <span class="cover">${h.members.famHead[1]}${art(`${id}-famHead`, '', themeFor(th.id))}</span><b>${h.name}</b><small>${h.kind}</small></button>`).join('')}</div>`).join('');
    const artPick = `<div class="row">Art <span class="seg">${th.art.map(([id, name]) => `<button class="${artStyle(th)[0] === id ? 'on' : ''}" data-act="artStyle" data-id="${id}">${name}</button>`).join('')}</span></div>`;
    const seg = (act, values, cur) => values.map(v => `<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-id="${v}">${v}</button>`).join('');
    backdrop(th);
    app.innerHTML = `<section class="setup">
      <h1 class="masthead">House Games</h1>
      <p class="sub">Build a house worth visiting</p>
      <div class="editions">${themes}</div>
      ${houses}
      <div class="options">${artPick}
      <div class="row">Players at this screen <span class="seg">${seg('humans', [1, 2, 3, 4], setup.humans)}</span></div>
      <div class="row">Computer rivals <span class="seg">${seg('opponents', [0, 1, 2, 3].filter(n => setup.humans + n <= 4), setup.opponents)}</span></div></div>
      <div class="row startbar">${hasSave() ? '<button class="primary big" data-act="resume">Continue</button><button class="big" data-act="askStart">New game</button>' : '<button class="primary big" data-act="start">New game</button>'}
      <button class="gear" data-act="menu" aria-label="Settings">${ic('gears')}</button></div></section>`;
    // Phones swipe through the editions: keep the chosen one in the middle.
    const on = app.querySelector('.edition.on');
    if (on) on.parentNode.scrollLeft = on.offsetLeft - (on.parentNode.clientWidth - on.offsetWidth) / 2;
  }

  // Theme text that names the standing word gets the icon instead.
  const rich = text => text.split(T.words.rep).join(repIc());
  const EVENT_ICONS = { fair: 'tent', objective: 'target', buildHoliday: 'hammer', openHoliday: 'banner' };

  // The round track and the next council, for the status bar.
  function roundInfo() {
    const theme = S.themes[E.season(S)], cat = T.categories[theme];
    const final = S.round > 12;
    const next = E.COURT_ROUNDS.find(r => r > S.round);
    const track = Array.from({ length: 16 }, (_, i) => {
      const r = i + 1, ev = E.EVENTS[r];
      const court = E.COURT_ROUNDS.includes(r);
      const mark = court ? tic('courtship') : ev ? ic(EVENT_ICONS[ev]) : r;
      return `<i class="${r === S.round ? 'now' : r < S.round ? 'past' : ''} ${court ? 'court-night' : ev ? 'event-night' : ''}" title="${ev ? T.events[ev][0] : E.COURT_ROUNDS.includes(r) ? T.words.courtship : `Round ${r}`}">${mark}</i>`;
    }).join('');
    const ev = E.EVENTS[S.round];
    return `<div class="track">${track}</div>
      <div class="court" title="${ev ? esc(`${T.events[ev][0]}: ${T.events[ev][1]}`) : ''}">${T.words.courtship} at round ${next}: <b>${tic(theme)}${cat[0]}</b>${final ? ' — the last one counts all four themes' : ''}
        ${ev ? `<div class="event">${T.events[ev][0]}: ${rich(T.events[ev][1])}</div>` : ''}</div>`;
  }

  function rivals(viewer) {
    if (S.players.length < 2) return '';
    return `<div class="rivals">${S.players.map((p, i) => {
      const theme = S.themes[E.season(S)];
      const crest = T.houses && p.house ? `<span class="medal" title="${T.houses[p.house].name}">${T.houses[p.house].members.famHead[1]}${art(`${p.house}-famHead`)}</span>` : `<span class="medal crest">${ic(['crown', 'houses', 'obelisk', 'tent'][i % 4])}</span>`;
      return `<div class="rival ${i === S.current ? 'turn' : ''} ${i === viewer ? 'me' : ''}">
        ${crest}<div class="who"><b>${esc(p.name)}${p.ai ? ic('gears', 'faint') : ''}${p.hand.concat(p.discard).some(g => g.patron) ? `<span title="${T.words.patron}">${ic('crown', 'goldink')}</span>` : ''}</b>
        <div class="stats"><span title="coin">${coin(p.money)}</span><span title="${T.words.rep} level">${repIc()}${E.level(p)}</span><span title="${T.words.servants}">${ic('person')}${p.staff.length}</span>
        <span title="tiles">${ic('tiles')}${p.tiles.length}</span><span title="${T.categories[theme][0]} points">${tic(theme)}${E.themeVP(p, theme)} VP</span></div></div>
        ${E.hasPerk(S.players[S.current], 'gossip') && i !== S.current && !S.players[S.current].ai && S.phase === 'action' && !S.gossiped ? `<button data-act="gossip" data-id="${i}">Whisper</button>` : ''}
      </div>`;
    }).join('')}</div>`;
  }

  function market(p, mine) {
    const list = (where, tiles) => tiles.map((t, i) => {
      const can = mine && E.canBuy(S, where, i);
      const cost = E.price(S, where, i);
      const flags = [];
      if (p.tiles.some(x => x.def.id === t.def.id)) flags.push('Already yours');
      else {
        if (p.money < cost) flags.push(`Need ${coin(cost - p.money)} more`);
        if (!trials() && t.def.level > E.level(p) && !t.def.perk && t.def.cat !== 'relic') flags.push(`Hosting needs ${repIc()} ${t.def.level}`);
      }
      return tileCard(t, { priceTag: cost, flag: flags.join(' · '), cls: can ? 'buyable' : S.phase === 'buy' ? 'dim' : '', action: can ? `data-act="buy" data-where="${where}" data-id="${i}"` : '' });
    }).join('');
    return `<section class="market ${mine && S.phase === 'buy' ? 'focus' : ''}" id="sec-market"><h3>${T.words.market}
        <small>${S.phase === 'buy' ? (S.unlimited ? 'buy as many as you like' : S.bought ? 'you have bought this turn' : 'you may buy one') : 'buy after you host or pass'}</small>
        ${mine ? `<button data-act="refresh" ${p.pips < 4 || S.refreshed ? 'disabled' : ''}>Refresh (4 ${repIc()})</button>` : ''}</h3>
      <div class="tiles">${list('market', S.market)}</div>
      ${S.reserve.length ? `<h3>${T.words.reserve}</h3><div class="tiles">${list('reserve', S.reserve)}</div>` : ''}</section>`;
  }

  const WHY = {
    tileLevel: () => `Your ${repIc()} level is too low for this tile.`,
    guestLevel: () => `One of those ${T.words.guests} expects a higher ${repIc()} level.`,
    guests: () => `Pick ${T.words.guests} that match every slot.`,
    money: () => `You cannot cover what those ${T.words.guests} cost.`,
    unwilling: () => `One of those ${T.words.guests} will not take on this kind of tile.`,
  };

  function steps(now) {
    return `<ol class="steps">${['Choose a tile', `Choose ${T.words.guests}`, T.words.host, 'Shop', 'End turn'].map((label, i) =>
      `<li class="${i === now ? 'now' : i < now ? 'done' : ''}">${label}</li>`).join('')}</ol>`;
  }

  const borrowButton = p => `<button class="borrow" data-act="borrow" ${p.pips < 2 ? 'disabled' : ''} title="Pay 2 ${T.words.rep} pips for 100 coin">Borrow ${coin(100)} <small>for 2 ${repIc()}</small></button>`;
  const passButtons = () => `<button data-act="pass" data-id="money">${T.words.pass}, take ${coin(200)}</button>
      <button data-act="pass" data-id="market">${T.words.pass}, refresh ${T.words.market}</button>`;

  function hostPanel(p) {
    const t = p.tiles.find(x => x.uid === ui.tile);
    if (!t) {
      const open = p.tiles.filter(x => !x.def.perk && x.def.cat !== 'relic' && !E.done(x) && !E.blockers(S, p, x).length).length;
      return `<div class="hostbar idle ${open ? '' : 'active'}">${steps(0)}
        <span class="note">${open ? `<b>${open}</b> of your tiles can be used now.<span class="desk"> Pick one, or:</span><span class="mob"> Tap one.</span>` : `<b>Nothing can be used right now.</b> ${T.words.pass} to bring everyone back.`}</span>
        <span class="desk acts">${passButtons()}${borrowButton(p)}</span><button class="mob restbtn ${open ? '' : 'primary pulse'}" data-act="restSheet">${T.words.pass}…</button><small>${T.words.passHelp}</small></div>`;
    }
    const c = E.checkHost(S, t.uid, ui.guests, ui.picks);
    let note;
    if (c.ok) {
      const r = c.rewards;
      const preview = effects({ money: r.money - r.cost, rep: r.rep + r.bonus - r.repLoss, draw: r.draw, invite: r.invite, noble: r.noble, dismiss: r.dismiss, pick: r.pick, hire: r.hire, recruits: r.recruit });
      note = `You will get: ${preview || 'the improved tile'}`;
      if (r.bonus) note += ` <span class="good">(includes +${r.bonus} bonus)</span>`;
      if (c.need > 0) note += `<br><b>${ic('die')} Roll ${c.dice} dice, need ${HITS(c.need)} (4–6): ${Math.round(c.odds * 100)}% chance.</b> <small>Fail and the tile gives nothing; the ${T.words.guests} still pay out.</small>`;
      const chosen = c.assign.map(a => roleName(a.staff.role)).join(', ');
      if (chosen) note += `<br><small>${T.words.servants}: ${chosen}</small>`;
    } else {
      const stuck = E.blockers(S, p, t);
      if (stuck.length) note = `<span class="bad">${stuck.map(blockerText).join(' · ')}</span>`;
      else if (c.why === 'staff') note = `<span class="bad">No ${roleName(c.missing)} is free for those ${T.words.guests}.</span>`;
      else if (c.why === 'guests') {
        const left = t.def.guests.length - ui.guests.length;
        note = left > 0 ? `Pick ${left} more ${left > 1 ? T.words.guests : T.words.guest}.` : WHY.guests();
      } else note = (WHY[c.why] || WHY.guests)();
    }
    // Either-or family cards: choose a side before hosting.
    const chooser = ui.guests.map(u => p.hand.find(g => g.uid === u)).filter(g => g && g.choices).map(g => {
      const keys = Object.keys(g.choices), cur = ui.picks[g.id] || keys[0];
      return `<span class="choose">${esc(person(g)[0])}: <span class="seg">${keys.map(k =>
        `<button class="${k === cur ? 'on' : ''}" data-act="choose" data-id="${g.id}" data-key="${k}">${effects(g.choices[k])}</button>`).join('')}</span></span>`;
    }).join('');
    let hires = '';
    const n = E.face(t).hire || 0;
    for (let i = 0; i < n; i++) hires += `<select id="hire${i}">${E.hireable(S).map((r, j) => `<option value="${r}" ${j === i ? 'selected' : ''}>${roleName(r)}</option>`).join('')}</select>`;
    // The tile you are choosing for: its kind, the slots to fill, and the number to beat.
    const picked = ui.guests.map(u => p.hand.find(g => g.uid === u)).filter(Boolean);
    const seated = E.matchSlots(t.def.guests, picked);
    const dice = picked.reduce((n, g) => n + E.diceOf(g, t.def), 0), need = E.EVENTS[S.round] === 'openHoliday' || !t.def.guests.length ? 0 : t.def.level;
    const target = trials() ? `<span class="target" title="The heroes' dice must show this many hits (4-6)">${ic('die')} ${need ? `Roll ${HITS(need)}` : 'No roll needed'} · ${dice} ${dice === 1 ? 'die' : 'dice'} so far</span>`
      : (need ? `<span class="target">${repIc()} level ${need}</span>` : '');
    const ctx = `<div class="ctx"><span class="kind">${tic(t.def.cat)} <b>${T.categories[t.def.cat][0]}</b></span>
      ${t.def.guests.length ? `<span class="slotsum"><small>${seated.filter(Boolean).length}/${t.def.guests.length} ${T.words.guests}</small>${needs(t.def, { filled: seated })}</span>` : ''}${target}</div>`;
    return `<div class="hostbar active chosenbar">${steps(c.ok ? 2 : 1)}<span class="mob thumbart">${art(sideArt(t), '', T, tileArt(t.def.id))}</span><b class="tname">${esc(tileName(t.def))}</b>${ctx}<span class="note">${note}</span>
      ${chooser}
      ${hires ? `<span class="hires">Hire: ${hires}</span>` : ''}
      <span class="acts"><button class="primary go ${c.ok ? 'pulse' : ''}" data-act="host" ${c.ok ? '' : 'disabled'}>${T.words.host}</button>
      <button data-act="suggest">Suggest<span class="desk"> ${T.words.guests}</span></button>${c.why === 'money' ? borrowButton(p) : ''}
      <button data-act="cancel">Cancel</button></span></div>`;
  }

  function buyPanel(p) {
    const can = S.market.some((t, i) => E.canBuy(S, 'market', i)) || S.reserve.some((t, i) => E.canBuy(S, 'reserve', i));
    return `<div class="hostbar active buying">${steps(can ? 3 : 4)}<span class="note">${p.dismissals > 0 ? `You may dismiss ${p.dismissals} ${p.dismissals > 1 ? T.words.guests : T.words.guest}: use ${ic('door')} on a card. ` : ''}${can ? `Buy from the ${T.words.market}, or finish.` : S.bought ? 'All done.' : 'Nothing here you can buy.'}</span>
      <button class="primary ${can ? '' : 'pulse'}" data-act="end">End turn</button></div>`;
  }

  function favourList(p, mine) {
    if (!p.favours.length) return '<span class="none">None yet</span>';
    return p.favours.map(f => {
      let extra = '';
      if (f.kind === 'recall') extra = `<select id="arg-${f.id}">${p.discard.map(g => `<option value="${g.uid}">${esc(person(g)[0])}</option>`).join('')}</select>`;
      if (f.kind === 'hire') extra = `<select id="arg-${f.id}">${E.hireable(S).map(r => `<option value="${r}">${roleName(r)}</option>`).join('')}</select>`;
      return `<div class="favour"><span class="thumb">${art(`favour-${f.kind}`)}</span><div><b>${f.vp} VP</b> or ${words(esc(f.text))} ${mine ? `${extra}<button data-act="favour" data-id="${f.id}">Use</button>` : ''}</div></div>`;
    }).join('');
  }

  // The six hero decks and how many cards are left in each.
  function deckList() {
    if (!ladder()) return '';
    return `<h3>Hero decks</h3><ul class="decks">${T.rarities.map((_, i) =>
      `<li>${rarityTag(i + 1)} <span>${S.decks[`r${i + 1}`].length} left</span></li>`).join('')}</ul>`;
  }

  // ---------- the dice ----------
  // The roll was decided when the heroes were sent. The player grabs the dice, flings them across the screen and watches them settle on the true faces.
  let rolling = { key: '' };
  const HITS = (n, w = 'hit') => `${n} ${w}${n === 1 ? '' : 's'}`;
  function rollPanel() {
    const r = S.lastRoll, p = S.players[r.player], key = `${S.round}:${r.player}:${r.ctx ? r.ctx.tileUid : r.tile}`;
    if (rolling.key !== key) rolling = { key, phase: 'ready', done: false, models: null };
    const crown = ic('crown', 'tiny');
    const phase = rolling.phase;
    const status = phase === 'ready' || phase === 'plopping' ? `<b>Press and hold near the dice, then flick and let go to throw them.</b>${rolling.hint ? '<br>That was too gentle: the dice dropped. Flick harder.' : ''}`
      : phase === 'held' ? '<b>Flick and let go to throw!</b>'
      : phase === 'flying' ? 'Rolling…'
      : r.ok ? `${HITS(r.hits)} of ${r.need} needed. The tile pays out.` : `Only ${HITS(r.hits)} of ${r.need} needed. The tile gives nothing, but the ${T.words.guests} still pay out.`;
    const head = !rolling.done ? `${esc(p.name)} at ${esc(T.tiles[r.tile])}` : r.ok ? 'Success!' : 'The roll fails';
    const again = rolling.done && E.canReroll(S);
    return `<div class="modal rollmodal"><div class="rolled"><h2>${head}</h2>
      <p class="need">Need ${HITS(r.need)} (${crown} on 4–6). ${r.rerolled ? 'Rerolled.' : ''}</p>
      <p>${status}</p>
      <div class="row">${again ? `<button data-act="reroll">Spend ${E.REROLL_COST} ${repIc()} to reroll the 2s and 3s</button>` : ''}
      <button class="primary" data-act="rollOk" ${rolling.done ? '' : 'disabled'}>Continue</button></div></div></div>`;
  }

  // Faces: 1 a manacle and chain, 2 and 3 a grey cross, 4 to 6 a golden crown.
  const FACE_ART = {
    1: '<svg viewBox="0 0 48 48"><g fill="none" stroke="#7d1222" stroke-width="4.4" stroke-linecap="round"><circle cx="24" cy="17" r="9.5"/><ellipse cx="24" cy="33" rx="3.6" ry="6"/><ellipse cx="24" cy="42" rx="6.2" ry="3.2" stroke-width="3.2"/></g><rect x="19" y="2.5" width="10" height="7" rx="2" fill="#4d0b17"/></svg>',
    x: '<svg viewBox="0 0 48 48"><path d="M13 13L35 35M35 13L13 35" stroke="#7b8190" stroke-width="7.5" stroke-linecap="round"/></svg>',
    crown: '<svg viewBox="0 0 48 48"><path d="M7 33L4 13l12 9 8-14 8 14 12-9-3 20z" fill="url(#crownGold)" stroke="#8a5f0c" stroke-width="2" stroke-linejoin="round"/><rect x="7" y="35.500" width="34" height="6.500" rx="2" fill="url(#crownGold)" stroke="#8a5f0c" stroke-width="2"/><circle cx="24" cy="28" r="2.800" fill="#c0392b"/><circle cx="14" cy="29" r="1.900" fill="#2f86d8"/><circle cx="34" cy="29" r="1.900" fill="#2f86d8"/></svg>',
  };
  const faceArt = n => (n === 1 ? FACE_ART[1] : n < 4 ? FACE_ART.x : FACE_ART.crown);
  const FACE_TURN = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
  const turn = (ax, ay) => `rotateX(${ax}deg) rotateY(${ay}deg)`;
  const dieHtml = i => `<div class="dw" data-i="${i}"><i class="dsh"></i><svg class="bind" viewBox="-50 -50 100 100"><circle class="ring" r="27"/><circle class="ring r2" r="39"/>${[[1,1],[-1,1],[1,-1],[-1,-1]].map(([x,y]) => `<line class="ln" pathLength="1" x1="${x*17}" y1="${y*17}" x2="${x*45}" y2="${y*45}"/>`).join('')}${[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y]) => `<line class="ln" pathLength="1" x1="${x*17}" y1="${y*17}" x2="${x*47}" y2="${y*47}"/>`).join('')}</svg><i class="die3"><b class="cube">${[1, 2, 3, 4, 5, 6].map(n => `<s class="f f${n} k${n}">${faceArt(n)}</s>`).join('')}</b></i></div>`;

  // Build (or reuse) the full-screen layer holding the dice.
  function syncDice() {
    const want = S && !S.over && S.lastRoll && S.lastRoll.dice.length && !S.players[S.lastRoll.player].ai;
    let layer = document.getElementById('dicelayer');
    if (!want) { if (layer) layer.remove(); return; }
    if (layer && layer.dataset.key === rolling.key) { layer.classList.toggle('grab', rolling.phase === 'ready' || rolling.phase === 'held'); return; }
    if (layer) layer.remove();
    const r = S.lastRoll, n = r.dice.length;
    layer = document.createElement('div');
    layer.id = 'dicelayer'; layer.dataset.key = rolling.key;
    layer.innerHTML = `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".55" stop-color="#f0b92a"/><stop offset="1" stop-color="#c58a0e"/></linearGradient></defs></svg>${r.dice.map((_, i) => dieHtml(i)).join('')}`;
    document.body.appendChild(layer);
    const size = Math.round((innerWidth < 520 ? 46 : 58) * (n > 14 ? 0.85 : 1));
    layer.style.setProperty('--s', size + 'px');
    const panel = document.querySelector('.rolled');
    const area = { x0: 6, x1: innerWidth - 6, y0: Math.max(70, panel ? panel.getBoundingClientRect().bottom + 6 : 120), y1: innerHeight - 6 };
    const R = size / 2, cols = Math.ceil(Math.sqrt(n * 1.2)), rows = Math.ceil(n / cols), gap = size * 1.18;
    const cx = (area.x0 + area.x1) / 2, cy = (area.y0 + area.y1) / 2;
    const models = r.dice.map((v, i) => ({
      i, v, el: layer.querySelector(`.dw[data-i="${i}"]`), z: 0, x: cx + ((i % cols) - (cols - 1) / 2) * gap, y: cy + (Math.floor(i / cols) - (rows - 1) / 2) * gap,
      ax: -24 + (Math.random() - 0.5) * 30, ay: -32 + (Math.random() - 0.5) * 40, vx: 0, vy: 0,
    }));
    models.forEach(m => { m.die = m.el.querySelector('.die3'); m.sh = m.el.querySelector('.dsh'); m.cube = m.el.querySelector('.cube'); });
    rolling.models = models; rolling.area = area; rolling.size = size; rolling.layer = layer;
    if (rolling.phase !== 'ready') { // a redraw after the throw: show every die on its true face
      models.forEach(m => { [m.ax, m.ay] = FACE_TURN[m.v]; m.landed = true; });
    }
    models.forEach(place);
    layer.classList.toggle('grab', rolling.phase === 'ready' || rolling.phase === 'held');
    if (rolling.phase !== 'ready') models.forEach(m => { m.el.classList.toggle('hit', m.v >= E.HIT); m.el.classList.toggle('bound', m.v === 1); });
    layer.addEventListener('pointerdown', grab);
  }
  function place(m) {
    const sz = rolling.size, z = m.z || 0;
    m.el.style.transform = `translate(${m.x - sz / 2}px, ${m.y - sz / 2}px)`;
    m.die.style.transform = `translateY(${-z * 0.6}px) scale(${1 + z / 170})`;
    m.sh.style.transform = `scale(${Math.max(0.45, 1 - z / 260)})`;
    m.sh.style.opacity = Math.max(0.15, 0.75 - z / 190);
    m.cube.style.transform = turn(m.ax, m.ay);
  }

  // Hold: the dice float in the air, hanging a little behind the finger and swaying. Let go with a flick and they fly; with no flick they drop back down.
  const GRAVITY = 2600, FLICK = 450;
  function grab(ev) {
    if (rolling.phase !== 'ready') return;
    const ms = rolling.models, sz = rolling.size, pad = 70, R = sz / 2;
    const box = { x0: Math.min(...ms.map(m => m.x)) - R - pad, x1: Math.max(...ms.map(m => m.x)) + R + pad, y0: Math.min(...ms.map(m => m.y)) - R - pad, y1: Math.max(...ms.map(m => m.y)) + R + pad };
    if (ev.clientX < box.x0 || ev.clientX > box.x1 || ev.clientY < box.y0 || ev.clientY > box.y1) return;
    ev.preventDefault();
    rolling.phase = 'held';
    const layer = rolling.layer, area = rolling.area;
    try { layer.setPointerCapture(ev.pointerId); } catch (e) { /* no capture */ }
    const pointer = { x: ev.clientX, y: ev.clientY };
    const trail = [{ t: performance.now(), x: ev.clientX, y: ev.clientY }];
    ms.forEach(m => { m.ox = m.x - ev.clientX; m.oy = m.y - ev.clientY; m.k = 6 + Math.random() * 6; m.bob = Math.random() * 6.28; m.spin = [(Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120]; });
    const text = document.querySelector('.rolled p:nth-of-type(2)'); if (text) text.innerHTML = '<b>Flick and let go to throw!</b>';
    let prev = performance.now();
    const loop = now => {
      if (rolling.phase !== 'held') return;
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      ms.forEach(m => {
        const tx = Math.max(area.x0 + R, Math.min(area.x1 - R, pointer.x + m.ox)), ty = Math.max(area.y0 + R, Math.min(area.y1 - R, pointer.y + m.oy));
        const px = m.x, py = m.y, f = Math.min(1, dt * m.k);
        m.x += (tx - m.x) * f; m.y += (ty - m.y) * f;
        m.z += (54 + Math.sin(now / 260 + m.bob) * 8 - m.z) * Math.min(1, dt * 9);
        m.ay += m.spin[1] * dt + (m.x - px) / R * 55; m.ax += m.spin[0] * dt - (m.y - py) / R * 55;
        place(m);
      });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const move = e => {
      pointer.x = e.clientX; pointer.y = e.clientY;
      trail.push({ t: performance.now(), x: e.clientX, y: e.clientY });
      while (trail.length > 2 && trail[0].t < performance.now() - 120) trail.shift();
    };
    const up = () => {
      layer.removeEventListener('pointermove', move); layer.removeEventListener('pointerup', up); layer.removeEventListener('pointercancel', up);
      const a = trail[0], b = trail[trail.length - 1], dt = Math.max(0.03, (b.t - a.t) / 1000);
      const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt, sp = Math.hypot(vx, vy);
      layer.classList.remove('grab');
      if (sp < FLICK) return plop();
      rolling.phase = 'flying';
      const base = Math.atan2(vy, vx), s = Math.min(2800, Math.max(700, sp));
      launch(ms.map(m => ({ m, ang: base + (Math.random() - 0.5) * 0.5, sp: s * (0.8 + Math.random() * 0.4) })));
      draw();
    };
    layer.addEventListener('pointermove', move); layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  }

  // No real throw: the dice just drop back onto the table where they were let go.
  function plop() {
    const ms = rolling.models;
    rolling.phase = 'plopping';
    ms.forEach(m => { m.vz = 0; m.landedAt = false; });
    let prev = performance.now();
    const fall = now => {
      const dt = Math.min(0.04, (now - prev) / 1000); prev = now;
      let left = 0;
      ms.forEach(m => {
        if (m.landedAt) return;
        m.vz -= GRAVITY * dt; m.z += m.vz * dt;
        if (m.z <= 0) { m.z = 0; const hit = -m.vz; if (hit > 160) m.vz = hit * 0.3; else { m.vz = 0; m.landedAt = true; } }
        if (!m.landedAt) left++;
        place(m);
      });
      if (left && document.getElementById('dicelayer')) requestAnimationFrame(fall);
      else { rolling.phase = 'ready'; rolling.hint = true; rolling.layer.classList.add('grab'); draw(); }
    };
    requestAnimationFrame(fall);
  }

  // Work out the whole flight in advance, then play it back: each die is thrown into the air, bounces 0 to 2 times (losing speed and veering a little each time),
  // then slides and rolls to a stop, knocking into walls and other dice. It rolls along its path and is steered so the last frame is exactly its true face.
  function launch(throws) {
    const ms = rolling.models, area = rolling.area, R = rolling.size / 2, K = 2.3, dt = 1 / 60, rr = R * 0.96;
    throws.forEach(({ m, ang, sp }) => {
      m.vx = Math.cos(ang) * sp; m.vy = Math.sin(ang) * sp; m.vz = 170 + sp * 0.11; m.n = Math.floor(Math.random() * 3); m.landed = false;
      m.z = Math.max(m.z || 0, 30);
    });
    const moving = new Set(throws.map(t => t.m));
    const track = new Map(ms.map(m => [m, [{ x: m.x, y: m.y, z: m.z || 0 }]]));
    const speed = m => Math.hypot(m.vx, m.vy);
    for (let f = 0; f < 360; f++) {
      let any = false;
      ms.forEach(m => {
        const air = m.z > 0 || m.vz !== 0;
        if (!air && speed(m) < 14) { m.vx = m.vy = 0; return; }
        any = true;
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (air) {
          m.vz -= GRAVITY * dt; m.z += m.vz * dt;
          const drag = Math.exp(-0.35 * dt); m.vx *= drag; m.vy *= drag;
          if (m.z <= 0) {
            const hit = -m.vz; m.z = 0;
            if (m.n > 0 && hit > 150) {
              m.n--; m.vz = hit * (0.42 + Math.random() * 0.2);
              const keep = 0.6 + Math.random() * 0.45, turnBy = (Math.random() - 0.5) * 0.8, c = Math.cos(turnBy), s = Math.sin(turnBy);
              [m.vx, m.vy] = [(m.vx * c - m.vy * s) * keep, (m.vx * s + m.vy * c) * keep];
            } else { m.vz = 0; m.vx *= 0.8; m.vy *= 0.8; }
          }
        } else { const damp = Math.exp(-K * dt); m.vx *= damp; m.vy *= damp; }
        if (m.x < area.x0 + R) { m.x = area.x0 + R; m.vx = Math.abs(m.vx) * 0.62; }
        if (m.x > area.x1 - R) { m.x = area.x1 - R; m.vx = -Math.abs(m.vx) * 0.62; }
        if (m.y < area.y0 + R) { m.y = area.y0 + R; m.vy = Math.abs(m.vy) * 0.62; }
        if (m.y > area.y1 - R) { m.y = area.y1 - R; m.vy = -Math.abs(m.vy) * 0.62; }
      });
      for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
        const p = ms[a], q = ms[b];
        if ((!speed(p) && !speed(q)) || p.z > 26 || q.z > 26) continue;
        let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d >= rr * 2) continue;
        if (!d) { dx = 1; dy = 0; d = 1; }
        const nx = dx / d, ny = dy / d, push = (rr * 2 - d) / 2;
        p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push;
        const vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (vn > 0) { const j = vn * 0.8; p.vx -= j * nx; p.vy -= j * ny; q.vx += j * nx; q.vy += j * ny; moving.add(p); moving.add(q); }
      }
      ms.forEach(m => track.get(m).push({ x: m.x, y: m.y, z: m.z }));
      if (!any) break;
    }
    ms.forEach(m => { m.z = 0; m.vz = 0; m.vx = m.vy = 0; });
    const norm = a => ((((a + 180) % 360) + 360) % 360) - 180;
    const plans = [...moving].map(m => {
      const pts = track.get(m), start = { ax: m.ax, ay: m.ay };
      const cum = [{ ax: 0, ay: 0, len: 0 }];
      for (let k = 1; k < pts.length; k++) {
        const dx = pts[k].x - pts[k - 1].x, dy = pts[k].y - pts[k - 1].y, c = cum[k - 1];
        cum.push({ ax: c.ax - dy / R * 57.3, ay: c.ay + dx / R * 57.3, len: c.len + Math.hypot(dx, dy) });
      }
      const end = cum[cum.length - 1], tgt = FACE_TURN[m.v];
      const resX = norm(tgt[0] - (start.ax + end.ax)), resY = norm(tgt[1] - (start.ay + end.ay));
      let last = 0; pts.forEach((p, k) => { if (k && (p.x !== pts[k - 1].x || p.y !== pts[k - 1].y || p.z !== pts[k - 1].z)) last = k; });
      return { m, pts, cum, end, start, resX, resY, last, tgt };
    });
    const t0 = performance.now();
    let pending = plans.length, order = 0;
    const tick = now => {
      const fi = (now - t0) / 1000 * 60;
      plans.forEach(pl => {
        if (pl.m.landed || !pl.m.el.isConnected) return;
        const k = Math.min(pl.last, Math.floor(fi)), pt = pl.pts[k], c = pl.cum[k], prog = pl.end.len ? c.len / pl.end.len : 1;
        pl.m.x = pt.x; pl.m.y = pt.y; pl.m.z = pt.z;
        pl.m.ax = pl.start.ax + c.ax + pl.resX * prog; pl.m.ay = pl.start.ay + c.ay + pl.resY * prog;
        if (fi >= pl.last) {
          pl.m.landed = true; pl.m.z = 0; pl.m.ax = pl.tgt[0]; pl.m.ay = pl.tgt[1];
          const hit = pl.m.v >= E.HIT;
          pl.m.el.classList.toggle('hit', hit);
          pl.m.el.classList.toggle('bound', pl.m.v === 1);
          if (hit) { burst(middle(pl.m.el), 12); FX.sfx('ping', order++); FX.buzz(15); }
          if (pl.m.v === 1) { FX.sfx('thud'); FX.buzz(40); }
          pending--;
        }
        place(pl.m);
      });
      if (pending > 0 && document.getElementById('dicelayer')) requestAnimationFrame(tick);
      else if (pending <= 0) { rolling.phase = 'landed'; rolling.done = true; setTimeout(() => { if (S && S.lastRoll) FX.sfx(S.lastRoll.ok ? 'host' : 'fail'); draw(); }, 450); }
    };
    requestAnimationFrame(tick);
  }
  // Spend the pips (the engine rerolls the 2s and 3s), then throw just those dice again. Bound 1s stay where they are.
  function rerollDice() {
    const before = S.lastRoll.dice.slice();
    if (!E.reroll(S)) return;
    const r = S.lastRoll, ms = rolling.models, area = rolling.area;
    rolling.phase = 'flying'; rolling.done = false;
    const redo = ms.filter((m, i) => before[i] === 2 || before[i] === 3);
    redo.forEach(m => { m.v = r.dice[m.i]; m.el.classList.remove('hit'); });
    const cx = (area.x0 + area.x1) / 2, cy = (area.y0 + area.y1) / 2;
    launch(redo.map(m => ({ m, ang: Math.atan2(cy - m.y, cx - m.x) + (Math.random() - 0.5) * 2.4, sp: 1100 + Math.random() * 1200 })));
    draw();
  }

  function queuePanel() {
    const q = S.queue[0], p = S.players[q.player];
    let body;
    if (q.type === 'patron') {
      body = `<div class="banner">${art('courtship')}</div><h2>${esc(p.name)} wins the ${T.words.courtship}</h2><p>Choose who calls on your house. Keep them to the end for 8 VP, though they leave before the next ${T.words.courtship}.</p>
        <div class="hand">${S.patrons.map(g => guestCard(g, { action: `data-act="resolve" data-id="${g.id}"`, cls: 'pick' })).join('')}</div>`;
    } else if (q.type === 'pick') {
      return `<div class="modal"><div class="draw"><h2>${esc(p.name)}: keep one</h2><p>Click the ${T.words.guest} who joins you. The other goes back.</p>
        <div class="hand">${q.options.map(g => guestCard(g, { action: `data-act="resolve" data-id="${g.uid}"`, cls: 'pick deal' })).join('')}</div></div></div>`;
    } else {
      body = `<div class="banner">${art('objective')}</div><h2>${esc(p.name)}: give up one of your ${T.words.objectives.toLowerCase()}</h2><p>You score the three you keep at the end. Click one to throw away.</p>
        <div class="choices">${p.objectives.map(id => { const o = E.objective(id); return `<button data-act="resolve" data-id="${id}"><b>${o.vp} VP</b> ${words(esc(o.text))}${o.test(p) ? ' ✓' : ''}</button>`; }).join('')}</div>`;
    }
    const last = [...S.log].reverse().find(e => e.type === 'courtship');
    return `<div class="modal"><div>${last ? `<p class="result">${logLine(last)}</p>` : ''}${body}</div></div>`;
  }

  function results() {
    const cols = [['tiles', 'Tiles'], ['guests', T.words.guests.replace(/^./, c => c.toUpperCase())], ['objectives', T.words.objectives], ['reputation', repIc()], ['servants', T.words.servants], ['money', 'Coin'], ['favours', `${T.words.favour}s`]];
    const champ = S.players[S.results[0].player], top = Math.max(1, S.results[0].total);
    const rows = S.results.map((r, i) => `<li class="${i ? '' : 'champ'}" style="--i:${i};--w:${Math.max(4, Math.round(100 * r.total / top))}%">
      <b class="place">${i + 1}</b><span class="name">${esc(S.players[r.player].name)}${r.patron ? ic('crown', 'goldink') : ''}</span><strong>${r.total}<small> VP</small></strong><i class="bar"></i>
      <span class="parts">${cols.map(([k, l]) => `<span><small>${l}</small> ${r[k]}</span>`).join('')}</span></li>`).join('');
    app.innerHTML = `<section class="setup results"><div class="banner">${T.houses && champ.house ? art(`${champ.house}-famHead`, 'portrait') : art('cover')}</div><h1 class="masthead">${esc(champ.name)} ${champ.name === 'You' ? 'win' : 'wins'}</h1><p class="sub">${T.goal}</p>
      <ol class="podium">${rows}</ol>
      <div class="row"><button class="primary big" data-act="quit">New game</button></div></section>`;
    if (!celebrated) {
      celebrated = true;
      clearToasts();
      window.scrollTo(0, 0);
      FX.sfx(champ.ai ? 'fail' : 'win');
      if (!champ.ai) { FX.confetti(); FX.buzz([40, 60, 40, 60, 90]); }
    }
  }

  // Whose board to show: the current human, or the first human while computers play.
  function viewer() {
    if (S.queue.length && !S.players[S.queue[0].player].ai) return S.queue[0].player;
    if (!S.players[S.current].ai) return S.current;
    return Math.max(0, S.players.findIndex(p => !p.ai));
  }

  // Replace the page but keep the pictures already on it, so a redraw never flickers.
  function paint(html) {
    const kept = new Map();
    app.querySelectorAll('img.art').forEach(img => {
      const key = img.getAttribute('src') + '|' + img.className.replace(' loading', '');
      if (img.complete && img.naturalWidth) (kept.get(key) || kept.set(key, []).get(key)).push(img);
    });
    const next = document.createElement('template');
    next.innerHTML = html;
    next.content.querySelectorAll('img.art').forEach(img => {
      const old = (kept.get(img.getAttribute('src') + '|' + img.className) || []).pop();
      if (old) img.replaceWith(old); else img.classList.add('loading');
    });
    app.replaceChildren(next.content);
  }

  const TABS = [['tiles', 'tiles'], ['hand', 'person'], ['market', 'coin'], ['table', 'crown']];
  function tabBar(p, mine, chosen) {
    const label = { tiles: 'Realm', hand: baseId(T) === 'haunted' ? 'Guests' : 'Heroes', market: 'Shop', table: 'Table' };
    const badge = {};
    if (mine && S.phase === 'action') {
      const open = p.tiles.filter(x => !x.def.perk && x.def.cat !== 'relic' && !E.done(x) && !E.blockers(S, p, x).length).length;
      if (!chosen && open) badge.tiles = open;
      if (chosen && chosen.def.guests.length) badge.hand = `${ui.guests.length}/${chosen.def.guests.length}`;
    }
    if (mine && S.phase === 'buy' && (S.market.some((t, i) => E.canBuy(S, 'market', i)) || S.reserve.some((t, i) => E.canBuy(S, 'reserve', i)))) badge.market = '!';
    if (mine && S.phase === 'buy' && p.dismissals > 0) badge.hand = '!';
    return `<nav class="tabbar">${TABS.map(([id, icon]) => `<button class="${tab === id ? 'on' : ''}" data-act="tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ''}>
      ${ic(icon)}<span>${label[id]}</span>${badge[id] ? `<em>${badge[id]}</em>` : ''}</button>`).join('')}</nav>`;
  }

  function draw() {
    if (!S) return drawSetup();
    document.body.className = `theme-${baseId(T)} theme-${T.id} ${S.over ? '' : 'in-game'}`;
    backdrop(T);
    save();
    if (S.over) return results();
    celebrated = false;
    const v = viewer(), p = S.players[v];
    const mine = v === S.current && !p.ai && !S.queue.length;
    const inHost = mine && S.phase === 'action';
    const chosen = p.tiles.find(t => t.uid === ui.tile);
    const open = E.EVENTS[S.round] === 'openHoliday';

    // A new step brings up the pane that matters for it.
    if (mine) {
      const want = S.phase === 'buy' ? 'market' : chosen && chosen.def.guests.length ? 'hand' : 'tiles';
      const key = `${S.round}:${S.current}:${S.phase}:${chosen ? chosen.uid : ''}`;
      if (key !== tabFor) { tabFor = key; tab = want; }
    }

    const picked = ui.guests.map(u => p.hand.find(g => g.uid === u)).filter(Boolean);
    const drawTile = t => {
      const hostable = !t.def.perk && t.def.cat !== 'relic' && !E.done(t);
      const can = inHost && hostable && (open || trials() || t.def.level <= E.level(p));
      const stuck = inHost && hostable ? E.blockers(S, p, t) : [];
      const short = stuck.find(b => b.kind === 'guests'), staff = stuck.find(b => b.kind === 'staff');
      const marks = { short: short && short.slots, staff: staff && staff.missing, filled: chosen === t ? E.matchSlots(t.def.guests, picked) : null };
      return tileCard(t, { marks, flag: stuck.map(blockerText).join(' · '),
        cls: `${chosen === t ? 'chosen' : ''} ${stuck.length ? 'dim' : can ? 'ready' : ''}`, action: can ? `data-act="tile" data-id="${t.uid}"` : '' });
    };
    const shelves = (T.shelves || [[T.words.tiles, null]]).map(([title, cats]) =>
      `<h3>${title}</h3><div class="tiles">${p.tiles.filter(t => !cats || cats.includes(t.def.cat)).map(drawTile).join('')}</div>`).join('');
    const myTiles = `<section id="sec-tiles" data-pane="tiles" class="${inHost && !chosen ? 'focus' : ''}">${shelves}</section>`;

    const dis = mine && S.phase === 'buy' && p.dismissals > 0;
    const shown = g => (dis && g.tier > 0 ? `<button class="send" data-act="dismiss" data-id="${g.uid}">${ic('door')}Dismiss</button>` : '');
    const hand = p.hand.map(g => {
      // Chosen guests already have their places; everyone else shows what still stands in their way.
      const out = !ui.guests.includes(g.uid), mineToPick = inHost && out;
      const high = !open && !E.canUse(p, g);
      const missing = mineToPick ? lacking(p, chosen && chosen.def, chosen ? picked : [], g) : [];
      const seats = list => E.matchSlots(chosen.def.guests, list).filter(Boolean).length;
      const noSeat = mineToPick && chosen && seats(picked.concat(g)) === seats(picked);
      const flags = [];
      if (high) flags.push(`Needs ${repIc()} ${g.req || g.level}`);
      if (mineToPick && chosen && !E.willing(S, chosen.def, g)) flags.push(`Won't take on ${T.categories[chosen.def.cat][0]}s`);
      else if (noSeat) flags.push(seats(picked) === chosen.def.guests.length ? 'Tile is full' : E.matchSlots(chosen.def.guests, [g]).some(Boolean) ? 'No slot left' : 'Not for this tile');
      if (missing.length) flags.push(`No ${missing.map(roleName).join(' or ')} free`);
      if (mineToPick && chosen && !flags.length && (g.money || 0) < 0 && E.checkHost(S, chosen.uid, [...ui.guests, g.uid], ui.picks).why === 'money') flags.push('Not enough coin');
      const flag = flags.join(' · ');
      return guestCard(g, {
        extra: shown(g), flag, missing,
        cls: `${ui.guests.includes(g.uid) ? 'chosen' : ''} ${inHost && chosen ? 'pick' : ''} ${flag ? 'dim' : ''}`,
        action: inHost && chosen ? `data-act="guest" data-id="${g.uid}"` : '',
      });
    }).join('');
    const gone = p.discard.map(g => guestCard(g, { cls: 'gone', extra: shown(g) })).join('');

    const objectives = p.objectives.map(id => { const o = E.objective(id); return `<li class="${o.test(p) ? 'done' : ''}"><b>${o.vp}</b><span>${words(esc(o.text))}</span></li>`; }).join('');
    const logHtml = S.log.slice(-14).reverse().map(logLine).filter(Boolean).map(l => `<li>${l}</li>`).join('');
    const current = S.players[S.current];

    // Cards that stay on screen slide to their new places; a change of pane deals them in.
    const switched = lastTab !== tab;
    const before = FX.capture(app);
    paint(`${rivals(v)}
      ${S.humans > 1 && !p.ai ? `<div class="turnflag">${esc(p.name)}’s board</div>` : ''}
      <div class="dock">${hud(p, mine)}
        ${mine ? (S.phase === 'action' ? hostPanel(p) : buyPanel(p)) : `<div class="hostbar waiting"><span class="note">${S.queue.length && !S.players[S.queue[0].player].ai ? 'Make your choice.' : `${esc(current.name)} is playing<i class="dots"><i></i><i></i><i></i></i>`}</span></div>`}</div>
      <div class="layout" data-tab="${tab}"><div class="board">
        ${myTiles}
        <div data-pane="hand"><section id="sec-hand" class="${inHost && chosen ? 'focus' : ''}"><h3>${T.words.hand} <small>${p.hand.length} available</small></h3><div class="hand">${hand || `<span class="none">Empty. ${T.words.pass} to bring everyone back.</span>`}</div></section>
        ${p.discard.length ? `<details ${dis ? 'open' : ''}><summary>${T.words.discard} (${p.discard.length})</summary><div class="hand">${gone}</div></details>` : ''}</div>
        <div data-pane="market">${market(p, mine)}</div>
      </div>
      <aside data-pane="table">
        <div class="mob">${rivals(v)}</div>
        ${deckList()}
        <h3>${T.words.objectives}</h3><ul class="goals">${objectives}</ul>
        <h3>${T.words.favour} cards</h3>${favourList(p, mine)}
        <h3>Chronicle</h3><ul class="log">${logHtml}</ul>
      </aside></div>
      ${tabBar(p, mine, chosen)}
      ${S.lastRoll && S.lastRoll.dice.length && !S.players[S.lastRoll.player].ai ? rollPanel() : S.queue.length && !S.players[S.queue[0].player].ai ? queuePanel() : ''}`);
    measure();
    if (phone() && switched && lastTab) window.scrollTo(0, scrolls[tab] || 0);
    lastTab = tab;
    FX.play(app, before, switched && phone());
    syncDice();
    schedule();
  }

  // The fixed bars change height; the page leaves room for whatever they are now.
  function measure() {
    const h = sel => { const el = app.querySelector(sel); return el ? el.offsetHeight : 0; };
    const style = document.documentElement.style;
    style.setProperty('--hudh', `${h('.hud')}px`);
    style.setProperty('--barh', `${h('.hostbar')}px`);
  }
  window.addEventListener('resize', () => { if (S && !S.over) measure(); });
  // Pictures fade in the first time they arrive.
  document.addEventListener('load', e => { if (e.target.classList && e.target.classList.contains('loading')) e.target.classList.remove('loading'); }, true);

  // ---------- guidance ----------
  // When the step changes, bring the part of the page that matters into view.
  function guide(delay) {
    if (!S || S.over) return;
    const v = viewer(), mine = v === S.current && !S.players[v].ai && !S.queue.length;
    if (!mine || phone()) return;
    const sec = S.phase === 'buy' ? 'sec-market' : ui.tile ? 'sec-hand' : 'sec-tiles';
    const key = `${S.round}:${S.current}:${sec}`;
    if (key === lastFocus) return;
    lastFocus = key;
    setTimeout(() => {
      const el = document.getElementById(sec), dock = document.querySelector('.dock');
      if (!el || !dock) return;
      // On phones the dock has no box of its own; only the choice bar stays pinned.
      const under = (dock.offsetHeight || ((dock.querySelector('.hud') || {}).offsetHeight || 0) + ((dock.querySelector('.hostbar.active') || {}).offsetHeight || 0)) + 8, top = el.getBoundingClientRect().top;
      if (top >= under - 4 && top < window.innerHeight * 0.55) return;
      window.scrollTo({ top: window.scrollY + top - under, behavior: calm() ? 'auto' : 'smooth' });
    }, delay);
  }

  // ---------- motion ----------
  const calm = FX.calm;
  const middle = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const onScreen = p => p.y > 0 && p.y < window.innerHeight && p.x > 0 && p.x < window.innerWidth;

  // What the viewer had before an action, to animate the difference afterwards.
  function snapshot() {
    if (!S || S.over) return null;
    const v = viewer(), p = S.players[v];
    return { v, money: p.money, pips: p.pips, cards: new Set(p.hand.concat(p.discard).map(g => g.uid)),
      tiles: new Set(p.tiles.map(t => t.uid)), zones: new Map(p.staff.map(w => [w.uid, w.zone])) };
  }

  function fly(node, from, to, { delay = 0, ms = 800, hold = null, done = () => {} } = {}) {
    node.classList.add('flyer');
    document.body.appendChild(node);
    const at = (p, scale) => `translate(${p.x}px, ${p.y}px) translate(-50%,-50%) scale(${scale})`;
    const frames = hold
      ? [{ transform: at(from, 0.3), opacity: 0 }, { transform: at(hold, 1.1), opacity: 1, offset: 0.3 }, { transform: at(hold, 1.1), opacity: 1, offset: 0.7 }, { transform: at(to, 0.35), opacity: 0.4 }]
      : [{ transform: at(from, 0.8), opacity: 0 }, { transform: at({ x: from.x, y: from.y - 34 }, 1.25), opacity: 1, offset: 0.25 }, { transform: at(to, 0.9), opacity: 0.9 }];
    const a = node.animate(frames, { duration: ms, delay, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
    const end = () => { node.remove(); done(); };
    a.onfinish = end; a.oncancel = end;
  }

  const bump = el => { if (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } };

  // Coins and reputation float between where they happened and the counter.
  function float(id, amount, text, origin, delay) {
    const counter = document.getElementById(id);
    if (!counter) return;
    const chip = document.createElement('div');
    chip.className = `chip ${amount < 0 ? 'loss' : ''}`;
    chip.innerHTML = text;
    const home = middle(counter), away = origin || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    fly(chip, amount > 0 ? away : home, amount > 0 ? home : away, { delay, ms: 950, done: () => bump(document.getElementById(id)) });
  }

  // Returns how long the animations run, so scrolling can wait for them.
  function animate(before, origin) {
    const now = snapshot();
    if (!before || !now || before.v !== now.v) return 0;
    const p = S.players[now.v];
    p.staff.forEach(w => { if (before.zones.get(w.uid) !== w.zone) bump(document.querySelector(`[data-staff="${w.uid}"]`)); });
    if (calm()) return 0;
    let time = 0;
    const money = now.money - before.money, pips = now.pips - before.pips;
    if (money) { float('hud-money', money, `${money > 0 ? '+' : ''}${coin(money)}`, origin, 0); time = 950; }
    if (pips) { float('hud-rep', pips, `${pips > 0 ? '+' : ''}${pips}${repIc()}`, origin, 150); time = 1100; }
    const centre = { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };
    p.hand.filter(g => !before.cards.has(g.uid)).forEach((g, i, all) => {
      const card = document.querySelector(`#sec-hand [data-guest="${g.uid}"]`);
      const counter = (phone() && tab !== 'hand' ? document.querySelector('.tabbar [data-id="hand"]') : null) || document.getElementById('sec-hand');
      if (!counter) return;
      const spot = card && middle(card);
      const ghost = document.createElement('div');
      ghost.innerHTML = guestCard(Object.assign({}, g, { uid: 0 }));
      const hold = { x: centre.x + (i - (all.length - 1) / 2) * Math.min(176, window.innerWidth / (all.length + 0.5)), y: centre.y };
      fly(ghost, { x: centre.x, y: 0 }, spot && spot.x && onScreen(spot) ? spot : middle(counter), { delay: i * 160, ms: 1500, hold,
        done: () => { bump(document.querySelector('.tabbar [data-id="hand"]')); bump(document.querySelector(`#sec-hand [data-guest="${g.uid}"]`)); } });
      time = Math.max(time, 1500 + i * 160);
    });
    p.tiles.filter(t => !before.tiles.has(t.uid)).forEach(t => bump(document.querySelector(`#sec-tiles [data-tile="${t.uid}"]`)));
    return time;
  }

  // A shower of embers (or gold) where something good happened.
  function burst(origin, count = 26) {
    if (origin) FX.burst(origin.x, origin.y, count);
  }

  // Short news at the top of the screen: what you gained, what the others did.
  function toast(html, cls = '', ms = 3200) {
    let box = document.querySelector('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('role', 'status');
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = `toast ${cls}`;
    el.innerHTML = html;
    box.appendChild(el);
    while (box.children.length > 2) box.firstElementChild.remove();
    const away = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 300); };
    el.addEventListener('click', away);
    setTimeout(away, ms);
  }
  const clearToasts = () => document.querySelectorAll('.toasts, .herald, .flyer').forEach(el => el.remove());

  function report(last) {
    if (!S || S.over) return;
    const from = last ? S.log.lastIndexOf(last) + 1 : 0;
    S.log.slice(from).forEach(e => {
      if (e.player === undefined || e.type === 'fairPay') return;
      if (S.players[e.player].ai) {
        const line = logLine(e);
        if (line && e.type !== 'pass') toast(line, 'rival-news');
      } else if (e.type === 'host' && !e.roll) {
        const r = e.rewards;
        toast(`<b>${esc(T.tiles[e.tile])}</b> ${effects({ money: r.money - r.cost, rep: r.rep + r.bonus - r.repLoss, draw: r.draw, invite: r.invite, noble: r.noble, recruits: r.recruit })}`, 'reward');
      }
    });
  }

  // A title card sweeps across when a new round starts.
  function herald() {
    document.querySelectorAll('.herald').forEach(el => el.remove());
    // Not on top of a choice the player has to read.
    if (!S || S.over || calm() || document.querySelector('.modal')) return;
    const ev = E.EVENTS[S.round], court = E.COURT_ROUNDS.includes(S.round);
    const card = document.createElement('div');
    card.className = `herald ${ev || court ? 'special' : ''}`;
    card.innerHTML = `${court ? tic('courtship') : ev ? ic(EVENT_ICONS[ev]) : ''}<b>Round ${S.round}</b>
      <span>${court ? `${T.words.courtship} tonight` : ev ? T.events[ev][0] : `${Math.max(0, 16 - S.round)} to go`}</span>`;
    document.body.appendChild(card);
    FX.sfx('round');
    card.addEventListener('animationend', () => card.remove());
  }

  // Run a change to the game, redraw, then show what it did.
  const CUES = { tile: 'select', suggest: 'select', cancel: 'unselect', host: 'host', buy: 'buy', start: 'open', resume: 'open', dismiss: 'unselect' };
  function perform(change, origin, act) {
    const before = snapshot(), round = S && !S.over ? S.round : null;
    const last = S && !S.over ? S.log[S.log.length - 1] : null, picks = ui.guests.length;
    change();
    draw();
    if (act) {
      FX.sfx(act === 'guest' ? (ui.guests.length > picks ? 'select' : 'unselect') : CUES[act] || 'tap');
      FX.buzz(act === 'host' ? [20, 40, 30] : 9);
    }
    if (round !== null) report(last);
    if (act === 'host' && origin) { burst(origin, 40); FX.embers(origin.x - 90, origin.y - 40, 180, 120, 36); }
    if (act === 'buy') burst(origin);
    if (S && !S.over && S.round !== round) herald();
    const ran = animate(before, origin);
    const now = snapshot();
    if (before && now && before.v === now.v && now.money > before.money && origin) { FX.coins(origin.x, origin.y); setTimeout(() => FX.sfx('coin'), 250); }
    guide(ran);
  }

  function schedule() {
    clearTimeout(timer);
    if (!S || S.over || FX.busy()) return;
    const who = S.queue.length ? S.players[S.queue[0].player] : S.players[S.current];
    if (who.ai) timer = setTimeout(() => perform(() => AI.step(S), null), 650);
  }

  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ theme: T.id, state: S })); } catch (e) { /* private mode */ }
  }
  function resume() {
    tabFor = ''; lastTab = '';
    const data = JSON.parse(localStorage.getItem(SAVE));
    S = data.state; T = themeFor(data.theme);
    // Objectives carry functions in Content, not in state, so a plain copy is enough.
    // Saves from before the rules changed: refresh family cards, fit the shorter track.
    S.players.forEach(p => {
      p.pips = Math.min(p.pips, E.MAX_PIPS);
      p.hand.concat(p.discard).forEach(g => { if (g.tier === 0 && !g.patron) Object.assign(g, C.FAMILY.find(f => f.id === g.id)); });
    });
    lastFocus = '';
  }

  const acts = {
    pickTheme: id => { setup.theme = id; },
    rollOk: () => { S.lastRoll = null; },
    reroll: () => rerollDice(),
    pickHouse: (id, el) => {
      const seat = +el.dataset.seat, other = setup.houses.indexOf(id);
      setup.houses[other] = setup.houses[seat];
      setup.houses[seat] = id;
    },
    artStyle: id => { try { localStorage.setItem(artKey(setup.theme), id); } catch (e) { /* private mode */ } },
    nextArt: () => {
      const i = T.art.indexOf(artStyle(T));
      try { localStorage.setItem(artKey(T.id), T.art[(i + 1) % T.art.length][0]); } catch (e) { /* private mode */ }
    },
    humans: id => { setup.humans = +id; setup.opponents = Math.max(setup.humans === 1 ? 1 : 0, Math.min(setup.opponents, 4 - setup.humans)); },
    opponents: id => { setup.opponents = +id; },
    start: () => {
      T = themeFor(setup.theme);
      const players = [];
      for (let i = 0; i < setup.humans; i++) players.push({ name: setup.humans === 1 ? 'You' : `Player ${i + 1}`, ai: false });
      // Rivals take the families nobody picked.
      const rivalNames = T.houses ? setup.houses.slice(setup.humans).map(h => T.houses[h].name) : ['Oakford', 'Copper Ferry', 'Highmill'];
      for (let i = 0; i < setup.opponents; i++) players.push({ name: rivalNames[i], ai: true });
      S = E.createGame({ players, ladder: !!T.ladder, trials: !!T.trials, tileCats: T.tileCats || null, tileGuests: T.tileGuests || null });
      S.humans = setup.humans;
      if (T.houses) S.players.forEach((p, i) => {
        p.house = setup.houses[i];
        p.hand.forEach(g => { if (g.tier === 0) g.house = p.house; });
      });
      ui = fresh();
      lastFocus = ''; tabFor = ''; lastTab = '';
      window.scrollTo(0, 0);
    },
    resume,
    home: () => { clearTimeout(timer); clearToasts(); S = null; window.scrollTo(0, 0); },
    quit: () => { try { localStorage.removeItem(SAVE); } catch (e) { /* private mode */ } clearTimeout(timer); clearToasts(); S = null; window.scrollTo(0, 0); },
    tile: id => {
      ui = fresh();
      ui.tile = +id;
      const t = E.player(S).tiles.find(x => x.uid === ui.tile);
      // Pre-fill when only family or nobody is needed.
      ui.guests = [];
      if (t.def.guests.every(g => g === 'family')) { const set = E.guestSets(S, t)[0]; if (set) ui.guests = set.guests.map(g => g.uid); }
    },
    guest: id => {
      const u = +id;
      ui.guests = ui.guests.includes(u) ? ui.guests.filter(x => x !== u) : ui.guests.concat(u);
    },
    suggest: () => {
      const t = E.player(S).tiles.find(x => x.uid === ui.tile);
      const worth = c => c.rewards.money / 100 - c.rewards.cost / 100 + (c.rewards.rep + c.rewards.bonus - c.rewards.repLoss) * 2
        + c.rewards.invite + c.rewards.noble * 3 + c.rewards.pick * 2
        + Object.entries(c.rewards.draw).reduce((n, [r, k]) => n + r * k, 0) + c.guests.reduce((n, g) => n + Math.min(0, g.vp), 0);
      const best = E.guestSets(S, t).sort((a, b) => worth(b) - worth(a))[0];
      if (best) ui.guests = best.guests.map(g => g.uid);
    },
    cancel: () => { ui = fresh(); },
    choose: (id, el) => { ui.picks[id] = el.dataset.key; },
        host: () => {
      const hires = [0, 1].map(i => document.getElementById(`hire${i}`)).filter(Boolean).map(el => el.value);
      if (E.host(S, ui.tile, ui.guests, { hires, picks: ui.picks }).ok) ui = fresh();
    },
    pass: id => { E.pass(S, id); ui = fresh(); },
    buy: (id, el) => { E.buy(S, el.dataset.where, +id); },
    end: () => { E.endTurn(S); ui = fresh(); },
    borrow: () => { E.special(S, 'borrow'); },
    ready: id => { E.special(S, 'ready', +id); },
    refresh: () => { E.special(S, 'market'); },
    gossip: id => { E.special(S, 'gossip', +id); },
    favour: id => {
      const el = document.getElementById(`arg-${id}`);
      const kind = E.player(S).favours.find(f => f.id === id).kind;
      E.useFavour(S, id, el ? (kind === 'recall' ? +el.value : el.value) : undefined);
    },
    dismiss: id => { E.dismiss(S, +id); },
    resolve: id => { E.resolve(S, id); },
  };

  // Full-size picture. The computer players wait while it is open.
  function lightbox(html, cls = '') {
    clearTimeout(timer);
    const box = document.createElement('div');
    box.className = `lightbox ${cls}`;
    box.innerHTML = html;
    const close = FX.overlay(box, () => schedule());
    box.addEventListener('click', close);
    FX.sfx('open');
    return box;
  }
  function zoom(id, name, flip) {
    const theme = T || themeFor(setup.theme);
    const base = id.endsWith('-done') ? artSrc(id.slice(0, -5), theme) : '';
    lightbox(`<figure><img src="${artSrc(id, theme)}" alt="${esc(name)}" ${base ? `data-then="${base}"` : ''} onerror="if(this.dataset.then){this.src=this.dataset.then;this.dataset.then='';}else this.replaceWith('Not painted yet')"><figcaption>${esc(name)}</figcaption></figure>`, flip ? 'flip' : '');
  }
  // Hold a card to read it large.
  function inspect(card) {
    const copy = card.cloneNode(true);
    ['data-act', 'data-key', 'data-id'].forEach(a => copy.removeAttribute(a));
    copy.classList.remove('chosen', 'dim', 'pick', 'ready', 'buyable', 'gone');
    copy.querySelectorAll('.zoom, .send, .tick, .flag').forEach(el => el.remove());
    lightbox('<figure class="bigcard"></figure>', 'cardview').querySelector('.bigcard').appendChild(copy);
  }
  FX.longPress(app, '.tile, .guest, .house', el => (el.classList.contains('house') ? zoom(`${el.dataset.id}-famHead`, el.querySelector('b').textContent) : inspect(el)));

  // ---------- sheets ----------
  // A panel that slides up from the bottom: menu, calendar, resting, confirmations.
  let closeSheet = null;
  function sheet(title, html) {
    if (closeSheet) closeSheet();
    clearTimeout(timer);
    const box = document.createElement('div');
    box.className = 'sheet';
    box.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><i class="grip"></i><header><h2>${title}</h2><button class="shut" data-shut aria-label="Close">✕</button></header><div class="body">${html}</div></div>`;
    const close = FX.overlay(box, () => { if (closeSheet === close) closeSheet = null; schedule(); });
    closeSheet = close;
    box.addEventListener('click', ev => { if (ev.target === box || ev.target.closest('[data-shut]')) close(); });
    FX.sfx('open');
  }

  const HOWTO = () => {
    const w = T ? T.words : DEFAULTS;
    const guests = w.guests, guest = w.guest, host = T ? w.host : 'Host', pass = T ? w.pass.toLowerCase() : 'rest';
    return `<ol class="howto">
      <li><b>Pick one of your tiles.</b> It shows the servants and ${guests} it needs, and what it pays.</li>
      <li><b>Choose ${guests}</b> from your hand. Cards that cannot join say why.</li>
      <li><b>${host}.</b> Collect the rewards. A tile turns to its better side the first time.</li>
      <li><b>Shop</b> for one new tile, then end your turn.</li>
      <li><b>Or ${pass}</b> to bring every ${guest} and servant back.</li>
      <li>A used servant is back two of your turns later. After sixteen rounds, most victory points wins.</li></ol>
      <p><small>Hold any card to read it large. The arrows on a tile show its other side.</small></p>`;
  };
  const toggle = (act, label, on) => `<button class="opt" data-act="${act}" role="switch" aria-checked="${on}"><span>${label}</span><i class="switch ${on ? 'on' : ''}"></i></button>`;
  const menuBody = () => {
    const theme = S ? T : window.Themes[setup.theme];
    return `${toggle('sound', 'Sound', FX.prefs.sound)}${toggle('haptics', 'Vibration', FX.prefs.haptics)}
      ${S ? `<button class="opt" data-act="nextArt"><span>Art style</span><em>${artStyle(theme)[1]}</em></button>` : ''}
      <button class="opt" data-act="howto"><span>How to play</span><em>›</em></button>
      ${S ? '<button class="opt" data-act="home"><span>Main menu</span><em>game is saved</em></button>' : ''}`;
  };
  const refreshMenu = () => { const body = document.querySelector('.sheet .body'); if (body) body.innerHTML = menuBody(); };

  // Things that open or close a panel and leave the game as it is.
  const views = {
    menu: () => sheet(S ? 'Paused' : 'Settings', menuBody()),
    howto: () => { const body = document.querySelector('.sheet .body'); if (body) body.innerHTML = HOWTO(); },
    sound: () => { FX.set('sound', !FX.prefs.sound); FX.sfx('select'); refreshMenu(); },
    haptics: () => { FX.set('haptics', !FX.prefs.haptics); FX.buzz(30); refreshMenu(); },
    calendar: () => sheet(`Round ${S.round} of 16`, `<div class="cal">${roundInfo()}</div>`),
    restSheet: () => sheet(T.words.pass, `<p>${T.words.passHelp}</p><div class="stack">${passButtons()}${borrowButton(E.player(S))}</div>`),
    askStart: () => sheet('Start over?', '<p>Your saved game will be replaced.</p><div class="stack"><button class="primary" data-act="start">Start a new game</button><button data-shut>Keep my game</button></div>'),
    tab: id => {
      if (id === tab) return window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
      scrolls[tab] = window.scrollY;
      tab = id;
      FX.sfx('tab'); FX.buzz(7);
      draw();
    },
  };
  // Acts that may be picked from inside a sheet, which then closes.
  const LEAVES_SHEET = new Set(['pass', 'borrow', 'start', 'home', 'nextArt']);

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el || !el.closest('#app, .sheet')) return;
    const act = el.dataset.act;
    if (act === 'zoom') return zoom(el.dataset.id, el.dataset.name, !!el.dataset.flip);
    if (el.disabled) return;
    if (views[act]) { if (act !== 'tab') FX.buzz(7); return views[act](el.dataset.id, el); }
    // Rewards rise from the tile being used; anything else from the thing clicked.
    const from = act === 'host' ? document.querySelector(`#sec-tiles [data-tile="${ui.tile}"]`) : el;
    let origin = from && middle(from);
    if (!origin || !origin.x || !onScreen(origin)) origin = middle(el);
    if (closeSheet && LEAVES_SHEET.has(act)) closeSheet();
    perform(() => acts[act](el.dataset.id, el), origin, act);
  });

  // For the card editor: a tile, either side, as an HTML string.
  window.TileCard = (def, themeId, flipped) => {
    const was = [S, T];
    T = themeFor(themeId);
    S = { ladder: !!T.ladder, trials: !!T.trials };
    try { return tileCard({ uid: 0, def, flipped: !!flipped }, {}); } finally { [S, T] = was; }
  };

  // For the card editor: the real hero card, drawn from any hero object, as an HTML string.
  window.HeroCard = (g, themeId) => {
    const was = [S, T];
    T = themeFor(themeId);
    S = { ladder: !!T.ladder, trials: !!T.trials };
    try { return guestCard(g); } finally { [S, T] = was; }
  };

  draw();
  guide(0);
})();
