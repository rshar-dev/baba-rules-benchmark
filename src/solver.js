// Breadth-first search over complete board states, so the first win found is a shortest one.
(function (root) {
  'use strict';
  const E = root.Engine;
  // opts.freezeRules: forbid any move that changes the active rules (used to check a level needs its skill).
  // Quick proof that a level cannot be won under its starting rules. It ignores everything that could
  // possibly be moved or removed, so 'true' is certain and 'false' only means "search to find out".
  function sealedUnderStartRules(level) {
    const { w, h, state } = level, rules = E.rulesFor(state, w, h), P = i => 1 << i;
    const [YOU, WIN, PUSH, STOP, SINK, DEFEAT, HOT, MELT, OPEN, SHUT] = E.PROPS.map((_, i) => P(i));
    if (rules.become.some(s => s.size)) return false;
    const objs = state.map(c => ({ cell: (c / E.KINDS) | 0, p: c % E.KINDS >= 10 ? PUSH : rules.props[c % E.KINDS] }));
    const any = bit => objs.some(o => o.p & bit), yous = objs.filter(o => o.p & YOU), wins = objs.filter(o => o.p & WIN);
    if (!wins.length) return true;
    if (wins.some(o => o.p & (PUSH | YOU))) return false;
    const solid = new Set();
    for (const o of objs) {
      if (o.p & (PUSH | YOU)) continue;
      const removable = any(SINK) || ((o.p & HOT ? true : false) && (o.p & MELT)) || ((o.p & SHUT) && any(OPEN)) || ((o.p & OPEN) && any(SHUT)) || ((o.p & MELT) && any(HOT));
      const deadly = (o.p & DEFEAT) || ((o.p & HOT) && yous.every(y => y.p & MELT));
      if (!removable && ((o.p & STOP) || deadly)) solid.add(o.cell);
    }
    // A top or bottom row packed with pushable things can never move, so nothing can enter it.
    for (const y of [0, h - 1]) {
      const row = Array.from({ length: w }, (_, x) => y * w + x);
      if (row.every(c => objs.some(o => o.cell === c && (o.p & PUSH)))) row.forEach(c => solid.add(c));
    }
    const seen = new Set(yous.map(o => o.cell)), queue = [...seen];
    for (const c of queue) {
      const x = c % w, y = (c / w) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const n = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || solid.has(n) || seen.has(n)) continue;
        seen.add(n); queue.push(n);
      }
    }
    return !wins.some(o => seen.has(o.cell));
  }

  function solve(level, opts = {}) {
    if (opts.freezeRules && sealedUnderStartRules(level)) return { status: 'unsolvable', states: 0 };
    const max = opts.maxStates || 1500000;
    const seen = new Set([E.keyOf(level.state)]);
    const states = [level.state], parent = [-1], move = [''];
    const ruleKey = s => E.rulesFor(s, level.w, level.h).list.join('|');
    const start = opts.freezeRules ? ruleKey(level.state) : '';
    for (let i = 0; i < states.length; i++) {
      for (const d of 'UDLR') {
        const r = E.step(level, states[i], d);
        if (opts.freezeRules && ruleKey(r.state) !== start) continue;
        if (r.won) {
          let path = d;
          for (let j = i; parent[j] >= 0; j = parent[j]) path = move[j] + path;
          return { status: 'solved', path, length: path.length, states: seen.size };
        }
        if (!r.alive) continue;
        const k = E.keyOf(r.state);
        if (seen.has(k)) continue;
        if (seen.size >= max) return { status: 'too large', states: seen.size };
        seen.add(k); states.push(r.state); parent.push(i); move.push(d);
      }
      states[i] = null;
    }
    return { status: 'unsolvable', states: seen.size };
  }
  root.Solver = { solve };
})(typeof window !== 'undefined' ? window : globalThis);
