(function (root) {
  const T = {
    id: 'haunted',
    title: 'Hollow Manor',
    tagline: 'Your house is crumbling, your family is mostly dead, and the Night Heir is looking for a match.',
    goal: 'Win the favour of the Night Heir',
    words: {
      rep: 'Dread', coin: '🪙', market: 'Midnight Auction', reserve: 'Back Room', courtship: 'Blood Moon', patron: 'Night Heir',
      favour: 'Omen', monument: 'Relic', hand: 'Guest book', discard: 'Departed', host: 'Hold the gathering', pass: 'Lie dormant',
      passHelp: 'All guests and servants return. Take 200 coins or refresh the auction.', noble: 'ancient', common: 'common',
    },
    art: [['candlelit-oils', 'Candlelit Oils'], ['knife-moonlight', 'Moonlit Impasto']],
    // Starting families. Cosmetic: every house plays by the same rules.
    houses: {
      vampire: { name: 'House Vell', kind: 'Vampires', members: { famHead: ['The Patriarch', '🧛'], famSpouse: ['The Matriarch', '🩸'], famHeir: ['The Heir', '🦇'], famChild: ['The Little Fang', '🍼'] } },
      mummy: { name: 'House Ankhet', kind: 'Mummies', members: { famHead: ['The Pharaoh', '👑'], famSpouse: ['The Royal Consort', '🏺'], famHeir: ['The Crown Heir', '☥'], famChild: ['The Tomb Child', '🧻'] } },
      ghost: { name: 'House Grimsby', kind: 'Ghosts', members: { famHead: ['The Late Master', '👻'], famSpouse: ['The Late Mistress', '🕯️'], famHeir: ['The Pale Heir', '🌫️'], famChild: ['The Ghost Child', '🎈'] } },
      werewolf: { name: 'House Mordaunt', kind: 'Werewolves', members: { famHead: ['The Alpha', '🐺'], famSpouse: ['The Matron', '🌕'], famHeir: ['The Young Wolf', '🐾'], famChild: ['The Pup', '🦴'] } },
    },
    events: {
      fair: ['Witches’ Sabbath', 'Houses that have prepared the Sabbath gain 2 Dread pips and 300 coins.'],
      objective: ['New ambition', 'Every house draws an ambition.'],
      buildHoliday: ['Grave sale', 'Buy any number of tiles this round.'],
      openHoliday: ['All Hallows', 'No Dread requirements this round. Anyone may attend.'],
    },
    factions: { A: ['Risen', '🦇'], B: ['Restless', '👻'], C: ['Twilight', '🌓'] },
    roles: {
      steward: ['Majordomo', '💀'], keeper: ['Crone', '🧹'], aideA: ['Embalmer', '⚱️'], aideB: ['Medium', '🔮'],
      runner: ['Ghoul Porter', '🧟'], deputy: ['Revenant', '⚔️'],
    },
    categories: {
      hall: ['Séance', '🕯️'], craft: ['Undercroft', '🗝️'], land: ['Grounds', '🌲'], grand: ['Dark Rite', '🌑'],
      sport: ['Night Hunt', '🐺'], relic: ['Relic', '🏺'],
    },
    tiles: {
      start_social: 'Dusty Parlour', start_dinner: 'Supper at Midnight', start_outing: 'Churchyard Stroll',
      start_hiring: 'Servants’ Crypt', start_fair: 'Sabbath Planning',
      hall1: 'Candlelit Séance', hall2: 'Coffin-Side Wake', hall3: 'Phantom Waltz', hall4: 'Masked Danse Macabre',
      hall5: 'Ball of a Thousand Candles', hall6: 'The Centennial Gala',
      land1: 'Fog Garden', land2: 'Gallows Walk', land3: 'Poison Conservatory', land4: 'Hanging Orchard',
      land5: 'Moonlit Lake', land6: 'The Black Forest Lodge',
      grand1: 'Table-Turning', grand2: 'Blood Toast', grand3: 'Choir of Wails', grand4: 'Unwrapping Ceremony',
      grand5: 'Eclipse Ritual', grand6: 'The Crimson Coronation',
      sport1: 'Bat Falconry', sport2: 'Will-o’-Wisp Chase', sport3: 'Grave Digging Derby', sport4: 'Wolf Run', sport5: 'The Wild Hunt',
      deputy: 'Revenant’s Quarters', quarters: 'Cold Storage', boots: 'Bone Workshop', barn: 'Nightmare Stables', gossip: 'Whispering Gallery',
      relic1: 'The Weeping Obelisk', relic2: 'Labyrinth of Thorns', relic3: 'Family Mausoleum', relic4: 'Cursed Mirror', relic5: 'Gargoyle Perch',
    },
    guests: {
      famHead: ['The Patriarch', '🧛'], famSpouse: ['The Matriarch', '🕷️'], famHeir: ['The Heir', '🦇'], famChild: ['The Ghost Child', '🎈'],
      patronA: ['The Night Heir', '👑'], patronB: ['The Night Heir’s Shade', '🌘'],
    },
    // Order matches the stat blocks: 0-3 starters, 8-11 and 14-15 carry penalties.
    common: {
      A: [['Widow Varga', '🧛'], ['Young Fang', '🦇'], ['Cousin Imhotep', '🧻'], ['Shambling Ned', '🧟'],
        ['Baron Moth', '🧛'], ['Howling Harriet', '🐺'], ['Sir Stitches', '🧵'], ['Lady Nettle', '🥀'],
        ['Grave-Robber Gus', '⛏️'], ['Hungry Aunt Mina', '🍷'], ['The Mummy’s Entourage', '🐫'], ['Loud Lycan', '🌕'],
        ['Dr. Gristle', '🧪'], ['Pharaoh’s Scribe', '📜'], ['Moocher Mort', '🍖'], ['Count Scandal', '💋']],
      B: [['Grey Lady', '👤'], ['Rattling Tom', '⛓️'], ['Lantern Jenny', '🏮'], ['Old Echo', '🔔'],
        ['Banshee Orla', '😱'], ['The Cold Spot', '❄️'], ['Headless Hugo', '🎃'], ['Miss Mirrorface', '🪞'],
        ['Jingle-Chain Jack', '💰'], ['Sobbing Sylvie', '💧'], ['The Poltergeist Twins', '🪑'], ['Gambling Ghast', '🎲'],
        ['Professor Wisp', '🕯️'], ['The Bride in White', '👰'], ['Penniless Phantom', '🕳️'], ['The Screaming Skull', '💀']],
    },
    noble: {
      A: [['Countess Sangrine', '🧛'], ['Alpha of Blackpine', '🐺'], ['Queen Nefer-Ka', '👸'], ['The Gilded Ghoul', '⚜️'], ['Lord Frankmore', '⚡'],
        ['The Plague Margrave', '🐀'], ['Elder Vlastimir', '🦇'], ['High Priest Anek', '☥'], ['The Dragon Voivode', '🐉'], ['First of the Night', '🌑']],
      B: [['The Sea Captain’s Shade', '⚓'], ['Duchess Hollowell', '🪭'], ['The Lich Laureate', '📕'], ['Spectral Banker', '🏦'], ['The Drowned Prince', '🌊'],
        ['Mother Midnight', '🌙'], ['The Headsman', '🪓'], ['Queen of Wails', '👑'], ['The Ferryman', '🛶'], ['Death’s Own Cousin', '⏳']],
    },
  };
  root.Themes = root.Themes || {};
  root.Themes[T.id] = T;
  if (typeof module !== 'undefined') module.exports = T;
})(this);
