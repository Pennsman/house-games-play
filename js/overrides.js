// Written by tools/editor_server.py. Do not edit by hand.
(function (root) {
  const O = {"tiles": {"start_social": {"front": {"vp": -1}, "back": {"rep": 0, "invite": 0, "pick": 1}}, "start_dinner": {"front": {"vp": -2, "rep": 3}, "back": {"vp": 2, "rep": 2}}, "start_outing": {"front": {"vp": -1, "money": 300}, "back": {"vp": 5, "money": 200}}, "start_fair": {"staff": ["steward"], "front": {"vp": -1}, "back": {"vp": 0, "final": true}}, "start_hiring": {"front": {"vp": -1}, "back": {"vp": 1}}}, "guests": {}, "ladder": {}};
  if (typeof module !== 'undefined') module.exports = O; else root.Overrides = O;
})(this);
