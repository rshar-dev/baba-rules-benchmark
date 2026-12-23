// Prompts, reply parsing and scoring. No page code here, so it can be tested on its own.
(function (root) {
  'use strict';
  const E = root.Engine, BATCH = 5, TRIES = 3;

  const RULES = `You are playing a grid puzzle game in which the rules are written on the board as movable words. Solve each level in as few moves as you can.

Work only by reasoning. Do not search the web, run code, open files or use any other tool.

READING THE GRID
- Columns (x) are numbered across the top from the left. Rows (y) are numbered down the side from the top. Both start at 0.
- "." is an empty cell. Lowercase names are objects: baba, wall, rock, flag, water, skull, lava, door, key.
- UPPERCASE names are word blocks lying on the board, such as BABA, IS, YOU.
- "+" joins things in the same cell, such as baba+flag.

RULES ON THE BOARD
- A rule is active when its words are in adjacent cells reading left to right or top to bottom: NOUN IS PROPERTY or NOUN IS NOUN.
- AND joins nouns or properties: BABA AND ROCK IS YOU, or WALL IS STOP AND HOT. Each IS is read separately.
- Only rules currently spelled out on the board apply. Moving a word can make or break rules.
- An object with no active rule does nothing, and other things can share its cell.

PROPERTIES
- YOU: you control every such object. They all move together.
- WIN: you win when a YOU object shares a cell with a WIN object, or one object is both.
- PUSH: is pushed when something moves into it. Word blocks can always be pushed.
- STOP: nothing can move into its cell. If an object is both PUSH and STOP, it is pushed.
- SINK: if a SINK object shares a cell with anything else, including a word, everything in that cell is destroyed.
- HOT and MELT: a MELT object in a cell with a HOT object is destroyed. The HOT object stays.
- OPEN and SHUT: when an OPEN thing and a SHUT thing share a cell, both are destroyed. An OPEN thing may move into a SHUT thing even if it is STOP, and the reverse.
- DEFEAT: YOU objects in a cell with a DEFEAT object are destroyed.
- NOUN IS NOUN: every object of the first kind turns into the second kind. X IS X keeps X from changing. If a noun has several targets, it becomes one of each.

MOVING
- U, D, L and R move up, down, left and right by one cell.
- The board edge is solid. A line of pushable things moves together, or not at all if the front one is blocked.

ORDER WITHIN EACH MOVE
1. YOU objects move and push, using the rules at the start of the move.
2. The rules are read again.
3. Objects transform, all at once.
4. Things are destroyed in every cell, in this order: SINK, OPEN/SHUT, HOT/MELT, DEFEAT.
5. Victory is checked. Steps 3 to 5 all use the rules read in step 2.

ATTEMPTS AND SCORING
- You have up to 3 attempts per level. Every attempt starts from the original grid.
- Every move counts as one step, including blocked moves and all moves in failed attempts. Fewer total steps is better.
- Moves after a win are ignored. An attempt ends early if nothing is YOU.
- Each level also has a total step limit that is not shown. It is generous, but long guesses can use it up.
- A missing, repeated or badly formatted line uses up one attempt for that level.

HOW TO REPLY
Reply with exactly one line per requested level and nothing else, using only the letters U, D, L and R:
L99: RRUULD`;

  function create(levels) {
    const parsed = levels.map(l => E.parseLevel(l.rows));
    const cap = i => Math.max(30, 5 * levels[i].best);
    const batches = Math.ceil(levels.length / BATCH);
    const inBatch = b => levels.map((_, i) => i).slice((b - 1) * BATCH, b * BATCH);
    const id = i => 'L' + (i + 1);

    // Short fingerprint of everything that must stay frozen once scoring starts.
    const fingerprint = (() => {
      let h = 0x811c9dc5;
      for (const ch of RULES + JSON.stringify(levels) + BATCH + TRIES) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
      return h.toString(16).padStart(8, '0');
    })();

    const newRun = name => ({ name, version: '', reasoning: '', tools: 'Instructions only', attempts: [], rounds: [], usage: {}, flags: {}, corrections: 0 });

    function status(run, i) {
      const a = run.attempts.filter(t => t.level === i), last = a[a.length - 1];
      const steps = a.reduce((s, t) => s + t.steps, 0), won = !!last && last.outcome === 'won';
      const done = won || a.length >= TRIES || (!!last && last.outcome === 'step limit');
      return { attempts: a.length, steps, won, done, last };
    }
    const open = (run, b) => inBatch(b).filter(i => !status(run, i).done);
    const batchDone = (run, b) => open(run, b).length === 0;
    const currentBatch = run => { for (let b = 1; b <= batches; b++) if (!batchDone(run, b)) return b; return 0; };

    function parseReply(text, wanted) {
      const found = {}, stray = [];
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.replace(/[`*]/g, '').trim();
        const m = line.match(/^(?:[-•]\s*)?L\s*(\d+)\s*[:.\-–]\s*(.*)$/i);
        if (!m) { if (line) stray.push(raw); continue; }
        const i = Number(m[1]) - 1;
        if (!wanted.includes(i)) { stray.push(raw); continue; }
        (found[i] = found[i] || []).push(m[2]);
      }
      const answers = wanted.map(i => {
        const f = found[i] || [];
        if (!f.length) return { level: i, problem: 'missing', submitted: '' };
        if (f.length > 1) return { level: i, problem: 'duplicate', submitted: f.join(' | ') };
        const moves = f[0].replace(/[\s,]/g, '').toUpperCase();
        return /^[UDLR]+$/.test(moves) ? { level: i, moves, submitted: f[0].trim() } : { level: i, problem: 'malformed', submitted: f[0].trim() };
      });
      return { answers, stray };
    }

    // Plays one pasted reply. Returns the attempts it added.
    function record(run, text) {
      const b = currentBatch(run);
      if (!b) throw new Error('Run is complete');
      const { answers } = parseReply(text, open(run, b));
      const n = run.rounds.length, added = answers.map(a => {
        const s = status(run, a.level), base = { level: a.level, batch: b, round: n, attempt: s.attempts + 1, submitted: a.submitted };
        if (a.problem) return Object.assign(base, { executed: '', steps: 0, outcome: a.problem });
        const r = E.run(parsed[a.level], a.moves, cap(a.level) - s.steps);
        return Object.assign(base, { executed: a.moves.slice(0, r.steps), steps: r.steps, outcome: r.outcome });
      });
      run.attempts.push(...added);
      run.rounds.push({ batch: b, reply: text });
      return added;
    }
    function undo(run) {
      if (!run.rounds.length) return '';
      const last = run.rounds.pop();
      run.attempts = run.attempts.filter(a => a.round !== run.rounds.length);
      run.corrections++;
      return last.reply;
    }

    const replay = a => { let s = parsed[a.level].state; for (const m of a.executed) s = E.step(parsed[a.level], s, m).state; return s; };
    const ruleList = (i, state) => E.readRules(state, parsed[i].w, parsed[i].h).list.join('; ') || 'none';
    const levelText = i => `${id(i)}\n${E.toGrid(parsed[i], parsed[i].state)}`;

    function feedback(run, round) {
      return run.attempts.filter(a => a.round === round).map(a => {
        const s = status(run, a.level), head = id(a.level) + ': ';
        if (a.outcome === 'won') return head + `solved. ${s.steps} total steps.`;
        const left = TRIES - a.attempt;
        const end = a.outcome === 'step limit' ? 'Step limit reached. This level is closed.' : left ? `Attempts left: ${left}.` : 'No attempts left. This level is closed.';
        if (['missing', 'duplicate', 'malformed'].includes(a.outcome)) return head + `your answer was ${a.outcome}, so no moves were made. ${end}`;
        const why = a.outcome === 'nothing is YOU' ? `The attempt ended after ${a.steps} moves because nothing is YOU.` : `Not solved after ${a.steps} moves.`;
        if (s.done) return head + `${why} ${end}`;
        const st = replay(a);
        return head + `${why} ${end}\nFinal grid:\n${E.toGrid(parsed[a.level], st)}\nActive rules: ${ruleList(a.level, st)}`;
      }).join('\n\n');
    }

    // The next message to send to the model.
    function prompt(run) {
      const b = currentBatch(run), n = run.rounds.length;
      const last = n ? feedback(run, n - 1) : '';
      if (!b) return last ? 'RESULTS\n\n' + last + '\n\nAll levels are finished. No reply is needed.' : '';
      const ids = open(run, b).map(id).join(', ');
      const fresh = inBatch(b).every(i => !status(run, i).attempts);
      const parts = [];
      if (!n) parts.push(RULES); else parts.push('RESULTS\n\n' + last);
      if (fresh) parts.push((n ? 'NEW LEVELS' : 'LEVELS') + '\n\n' + inBatch(b).map(levelText).join('\n\n'));
      else parts.push('Try the unsolved levels again. Each one restarts from its original grid, not the final grid above.');
      parts.push(`Reply with one line for each of: ${ids}. Moves only, no explanation.`);
      return parts.join('\n\n');
    }

    function summary(runs) {
      const shared = levels.map((_, i) => i).filter(i => runs.every(r => status(r, i).won));
      const per = runs.map(r => {
        const st = levels.map((_, i) => status(r, i)), done = st.filter(s => s.done), sum = f => shared.reduce((t, i) => t + f(i), 0);
        return {
          finished: done.length,
          solved: st.filter(s => s.won).length,
          first: st.filter(s => s.won && s.attempts === 1).length,
          optimal: st.filter((s, i) => s.won && s.steps === levels[i].best).length,
          sharedSteps: shared.length ? sum(i => st[i].steps) : null,
          efficiency: shared.length ? sum(i => 100 * levels[i].best / st[i].steps) / shared.length : null,
          attempts: done.length ? done.reduce((t, s) => t + s.attempts, 0) / done.length : null,
        };
      });
      return { shared, sharedBest: shared.reduce((t, i) => t + levels[i].best, 0), per };
    }

    function csv(runs) {
      const q = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
      const head = ['model', 'version', 'reasoning_setting', 'tool_control', 'batch', 'level', 'skill', 'attempt', 'submitted_moves', 'executed_moves', 'steps', 'cumulative_steps', 'outcome', 'shortest', 'batch_usage', 'batch_flag', 'corrections', 'fingerprint'];
      const rows = [head];
      for (const r of runs) {
        const total = {};
        for (const a of r.attempts) {
          total[a.level] = (total[a.level] || 0) + a.steps;
          rows.push([r.name, r.version, r.reasoning, r.tools, a.batch, id(a.level), levels[a.level].skill, a.attempt, a.submitted, a.executed, a.steps, total[a.level], a.outcome, levels[a.level].best, r.usage[a.batch] || 'unknown', r.flags[a.batch] || '', r.corrections, fingerprint]);
        }
      }
      return rows.map(r => r.map(q).join(',')).join('\r\n');
    }

    return { levels, parsed, batches, inBatch, id, cap, fingerprint, newRun, status, open, batchDone, currentBatch, parseReply, record, undo, prompt, summary, csv };
  }
  root.Protocol = { create, RULES };
})(typeof window !== 'undefined' ? window : globalThis);
