// Deterministic rule-changing puzzle engine. No dependencies; works from file://.
(function (root) {
  'use strict';
  const NOUNS = ['BABA', 'WALL', 'ROCK', 'FLAG', 'WATER', 'SKULL', 'LAVA', 'DOOR', 'KEY', 'ICE'];
  const PROPS = ['YOU', 'WIN', 'PUSH', 'STOP', 'SINK', 'DEFEAT', 'HOT', 'MELT', 'OPEN', 'SHUT'];
  // Kinds: 0-9 objects, 10-19 noun words, 20 IS, 21 AND, 22-31 property words.
  const IS = 20, AND = 21, KINDS = 32;
  const [YOU, WIN, PUSH, STOP, SINK, DEFEAT, HOT, MELT, OPEN, SHUT] = PROPS.map((_, i) => 1 << i);
  const CHARS = 'bwrfasldkiBWRFASLDKI=&1234567890';
  const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

  const isNoun = k => k >= 10 && k < 20;
  const isProp = k => k >= 22;

  // A state is a sorted array of codes: cell * KINDS + kind.
  function parseLevel(rows) {
    const h = rows.length, w = rows[0].length, state = [];
    rows.forEach((row, y) => {
      if (row.length !== w) throw new Error('Uneven row ' + y + ': ' + row);
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        const kind = CHARS.indexOf(ch);
        if (kind < 0) throw new Error('Unknown character ' + ch);
        state.push((y * w + x) * KINDS + kind);
      });
    });
    return { w, h, state: state.sort((a, b) => a - b) };
  }

  const keyOf = state => String.fromCharCode(...state);

  function readRules(state, w, h) {
    const word = new Int8Array(w * h).fill(-1);
    for (const c of state) if (c % KINDS >= 10) word[(c / KINDS) | 0] = c % KINDS;
    const props = new Array(10).fill(0), become = Array.from({ length: 10 }, () => new Set());
    const list = new Set();
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? -1 : word[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y) !== IS) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const left = [], right = [];
        for (let n = 1; isNoun(at(x - n * dx, y - n * dy)); n += 2) {
          left.push(at(x - n * dx, y - n * dy) - 10);
          if (at(x - (n + 1) * dx, y - (n + 1) * dy) !== AND) break;
        }
        for (let n = 1; ; n += 2) {
          const k = at(x + n * dx, y + n * dy);
          if (!isNoun(k) && !isProp(k)) break;
          right.push(k);
          if (at(x + (n + 1) * dx, y + (n + 1) * dy) !== AND) break;
        }
        for (const s of left) for (const o of right) {
          if (isProp(o)) { props[s] |= 1 << (o - 22); list.add(NOUNS[s] + ' IS ' + PROPS[o - 22]); }
          else { become[s].add(o - 10); list.add(NOUNS[s] + ' IS ' + NOUNS[o - 10]); }
        }
      }
    }
    return { props, become, list: [...list].sort() };
  }

  // Rules depend only on the words, so results are cached by word layout.
  let cache = new Map();
  function rulesFor(state, w, h) {
    let key = String.fromCharCode(w, h);
    for (const c of state) if (c % KINDS >= 10) key += String.fromCharCode(c);
    let r = cache.get(key);
    if (!r) {
      if (cache.size > 200000) cache = new Map();
      r = readRules(state, w, h); cache.set(key, r);
    }
    return r;
  }

  const propOf = (rules, kind) => kind >= 10 ? PUSH : rules.props[kind];

  function step(level, state, dir) {
    const { w, h } = level, [dx, dy] = DIRS[dir];
    const before = rulesFor(state, w, h);
    const things = state.map(c => ({ cell: (c / KINDS) | 0, kind: c % KINDS }));
    const cells = new Map();
    for (const t of things) {
      t.p = propOf(before, t.kind);
      if (!cells.has(t.cell)) cells.set(t.cell, []);
      cells.get(t.cell).push(t);
    }
    const next = cell => {
      const x = cell % w + dx, y = ((cell / w) | 0) + dy;
      return (x < 0 || y < 0 || x >= w || y >= h) ? -1 : y * w + x;
    };
    const opens = (a, b) => ((a.p & OPEN) && (b.p & SHUT)) || ((a.p & SHUT) && (b.p & OPEN));
    // 1. Movement: every YOU thing moves at once, pushing what is ahead.
    function canGo(t) {
      if (t.can !== undefined) return t.can;
      const n = next(t.cell);
      if (n < 0) return (t.can = false);
      for (const o of cells.get(n) || []) {
        const free = (o.p & PUSH) ? canGo(o) : (o.p & STOP) ? ((o.p & YOU) && canGo(o)) : true;
        if (!free && !opens(t, o)) return (t.can = false);
      }
      return (t.can = true);
    }
    function go(t) {
      if (t.moved || !canGo(t)) return;
      t.moved = true;
      for (const o of cells.get(next(t.cell)) || []) if (o.p & PUSH) go(o);
    }
    for (const t of things) if (t.p & YOU) go(t);
    let moved = [];
    for (const t of things) moved.push((t.moved ? next(t.cell) : t.cell) * KINDS + t.kind);

    // 2. Reread the rules. 3. Transform all objects at once.
    const rules = rulesFor(moved, w, h);
    const changed = [];
    for (const c of moved) {
      const kind = c % KINDS, cell = (c / KINDS) | 0;
      if (kind >= 10 || !rules.become[kind].size || rules.become[kind].has(kind)) { changed.push(c); continue; }
      for (const to of rules.become[kind]) changed.push(cell * KINDS + to);
    }

    // 4. Destruction, one stage at a time, in every cell.
    const board = new Map();
    for (const c of changed) {
      const cell = (c / KINDS) | 0;
      if (!board.has(cell)) board.set(cell, []);
      board.get(cell).push(c % KINDS);
    }
    let won = false, alive = false;
    const out = [];
    for (const [cell, all] of board) {
      let ks = all;
      const p = k => propOf(rules, k), any = bit => ks.some(k => p(k) & bit);
      if (ks.length > 1 && any(SINK)) ks = [];
      if (ks.some((a, i) => (p(a) & OPEN) && ks.some((b, j) => i !== j && (p(b) & SHUT)))) ks = ks.filter(k => !(p(k) & (OPEN | SHUT)));
      if (any(HOT)) ks = ks.filter(k => !(p(k) & MELT));
      if (any(DEFEAT)) ks = ks.filter(k => !(p(k) & YOU));
      // 5. Victory uses the rules read in stage 2.
      if (any(YOU) && any(WIN)) won = true;
      for (const k of ks) out.push(cell * KINDS + k);
    }
    out.sort((a, b) => a - b);
    // Life is judged by the words still on the board, which govern the next move.
    const after = rulesFor(out, w, h);
    alive = out.some(c => propOf(after, c % KINDS) & YOU);
    return { state: out, won, alive, blocked: keyOf(out) === keyOf(state) };
  }

  function run(level, moves, maxSteps) {
    let state = level.state, steps = 0;
    for (const m of moves) {
      if (steps >= maxSteps) return { state, steps, outcome: 'step limit' };
      const r = step(level, state, m);
      state = r.state; steps++;
      if (r.won) return { state, steps, outcome: 'won' };
      if (!r.alive) return { state, steps, outcome: steps >= maxSteps ? 'step limit' : 'nothing is YOU' };
    }
    return { state, steps, outcome: steps >= maxSteps ? 'step limit' : 'not solved' };
  }

  const nameOf = k => k < 10 ? NOUNS[k].toLowerCase() : k < 20 ? NOUNS[k - 10] : k === IS ? 'IS' : k === AND ? 'AND' : PROPS[k - 22];

  function toGrid(level, state) {
    const { w, h } = level, cells = Array.from({ length: w * h }, () => []);
    for (const c of state) cells[(c / KINDS) | 0].push(nameOf(c % KINDS));
    const text = cells.map(c => c.length ? c.join('+') : '.');
    const widths = Array.from({ length: w }, (_, x) => Math.max(String(x).length, ...Array.from({ length: h }, (_, y) => text[y * w + x].length)));
    const line = (head, items) => (head.padStart(3) + ' ' + items.map((t, x) => t.padEnd(widths[x])).join(' ')).trimEnd();
    const rows = [line('', widths.map((_, x) => String(x)))];
    for (let y = 0; y < h; y++) rows.push(line(String(y), text.slice(y * w, y * w + w)));
    return rows.join('\n');
  }

  root.Engine = { parseLevel, readRules, rulesFor, step, run, toGrid, keyOf, KINDS, NOUNS, PROPS };
})(typeof window !== 'undefined' ? window : globalThis);
