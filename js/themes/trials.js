// Hearth & Hero: Trials. The same town, heroes and pictures as Hearth & Hero, with different rules:
// heroes have icons for quests, delves and battles and only go where they have one, and a tile's level is the number
// of hits (4-6) the heroes' dice must show instead of a renown gate. Rules live in the engine (createGame trials).
(function (root) {
  const F = root.Themes ? root.Themes.fantasy : require('./fantasy.js');
  const T = Object.assign({}, F, {
    id: 'trials',
    base: 'fantasy',
    trials: true,
    title: 'Hearth & Hero: Trials',
    tagline: 'The same frontier town, but heroes only answer the calls they believe in, and every deed is decided on the roll of the dice.',
    goal: 'Raise a town worthy of the High Crown, one roll at a time',
  });
  T.words = Object.assign({}, F.words, { passHelp: 'All heroes and crew return. Take 200 coins or call for new charters.' });
  T.events = Object.assign({}, F.events, { openHoliday: ['Call to Arms', 'No rolls this round. Every hero answers, and every deed succeeds.'] });
  root.Themes = root.Themes || {};
  root.Themes[T.id] = T;
  if (typeof module !== 'undefined') module.exports = T;
})(this);
