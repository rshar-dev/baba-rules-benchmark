# Opus 5.6 vs Astra 6.3 — 20-level pilot

> **Status:** the plan as written by Astra 6.3 before the pilot. The pilot has since been run: see the [results](../README.md#results). One rule was added during the build: an attempt ends early if nothing on the board is `YOU`.

**Goal** — Find out how many moves each model takes to solve the same puzzles without web search or code execution. Count every move spent on failed attempts. Track token use separately.

**Scope** — Use 20 new rule-changing puzzles inspired by Baba Is You. This assumes “first 20” means the first 20 benchmark puzzles. Published levels may have memorized walkthroughs. No results have been collected.

## 1. Keep the first run small

Run one trial per model per level, with up to three attempts in each trial. Send five levels at a time. **Pause after both models finish the first five** and check usage before committing to the remaining 15.

Use a local HTML page to generate prompts, accept pasted replies, simulate moves and export a CSV. No API integration is needed. Hosted chats still need a connection. Disable browsing, code, file access, connectors and cross-chat memory. If tool restrictions cannot be verified, label the run as relying on instructions alone.

## 2. Prepare the puzzles

| Main skill | Levels |
|---|---:|
| Navigation and pushing | 4 |
| Breaking rules | 4 |
| Making rules | 4 |
| Transforming objects | 3 |
| Combining rules | 3 |
| Avoiding traps | 2 |
| **Total** | **20** |

Target shortest solutions of 5–30 moves. Mix skills and lengths in each batch so the first five give a useful cost estimate. Freeze the levels, order, rules, prompts and scoring before either model plays. Have a neutral reviewer check the puzzles if a contestant helped design them.

Use a local breadth-first solver with unit-cost moves and complete state tracking. Replay each shortest solution in the scoring engine. Replace any puzzle whose optimum cannot be verified. Keep the solver, answers, optimal lengths and exact move caps out of the player prompts.

## 3. Teach both models the same rules

Give both models the same concise rule sheet and grid legend. Explain coordinates, stacked objects, movable words, horizontal and vertical sentences, and how to win. Cover YOU, WIN, PUSH, STOP, SINK, DEFEAT, HOT, MELT, OPEN, SHUT, IS, AND and noun transformations. Omit autonomous MOVE for this pilot.

Document the engine's turn order in the rule sheet. Resolve movement and pushing, reread rules, apply transformations, resolve destruction, then check victory. Specify how simultaneous effects and conflicts work before testing.

## 4. Run the comparison

1. Start one clean evaluation chat per model, separate from development. Record model version, reasoning setting and available usage counters. Use comparable settings throughout.
2. Keep each chat open for all four batches so the model can learn from its own feedback. Send the rule sheet once and use the same puzzle order for both. Keep results private between models.
3. Ask for one line per level, such as `L3: RRUULD`. Allow only U, D, L and R for up, down, left and right. Request moves only, without explanations.
4. Paste the reply into the local scorer. For each unresolved level, return the final grid, active rules and attempts left. Give no hints. Retry from the original grid, retaining all steps spent.
5. After the first five, compare usage for both chats. Record unavailable usage as unknown. Check that prompts parse correctly and retries work. Continue only if cost is acceptable. If the protocol changes, keep the first five as practice and replace them for scoring.
6. If a model uses a prohibited tool, flag the run. Restart in a clean chat with only the valid prior history restored, or report the run separately if that history cannot be restored.

## 5. Count moves consistently

- Each executed direction costs one step, including blocked moves. Automatic resets between attempts are free.
- Stop at the first winning move. Ignore the rest of that sequence.
- The cumulative cap per level is **max(30, 5 × shortest solution length)**. A win on the last allowed step counts. Stop at the cap or after three attempts, whichever comes first.
- A missing, duplicate or malformed answer consumes one attempt for that level and executes zero moves. Log it separately. A genuine copy or service error can be corrected without charging the model.
- Mark failures unsolved. Retain their actual moves for auditing and exclude them from steps-to-win averages.

If the optimum is 10 moves and the model spends 12 moves on a failed attempt followed by a 15-move win, record **27 moves, 2 attempts, 17 extra moves and 37.0% efficiency**.

## 6. Report results

Show coverage alongside the main comparison of **total steps on levels both solved**. State the number of shared wins. If there are none, mark shared metrics unavailable.

| Metric | Opus 5.6 | Astra 6.3 |
|---|---:|---:|
| Levels solved | — / 20 | — / 20 |
| First-attempt wins | — / 20 | — / 20 |
| Wins in the optimal total steps | — / 20 | — / 20 |
| Total steps on shared wins | — | — |
| Mean efficiency on shared wins | — | — |
| Mean attempts across all levels | — | — |
| Reported tokens, if available | — | — |

Compute efficiency for each shared win as 100 × optimal moves ÷ cumulative moves, then average those percentages. Use five as the denominator at the checkpoint. Report per-level results so readers can see where the models differed. A small gap in one 20-level run is inconclusive.

## 7. Build and verify locally

1. Implement the engine and test movement, rule changes, transformations and simultaneous effects.
2. Check the solver on tiny puzzles with known answers, then verify all 20 levels.
3. Build the prompt generator, reply parser, scorer and CSV export. Save model, batch, level, skill, attempt, submitted moves, executed moves, outcome, optimal length and cumulative steps. Record usage at the batch level.
4. Rehearse with mock replies covering blocked moves, malformed lines, retries, a last-step win, trailing moves and an exhausted budget. Verify the scoreboard against hand calculations before spending model tokens.
