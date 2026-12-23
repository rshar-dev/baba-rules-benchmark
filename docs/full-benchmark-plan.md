# Baba Is You reasoning benchmark, version 2

> **Status:** proposal for a larger, 100-puzzle benchmark. It has not been run. The 20-level pilot in this repo follows [pilot-plan.md](pilot-plan.md) instead.

This version revises a scheme drafted by Astra 6.3, using review comments from Opus 5.6. Both are contestants, so a neutral person must approve the final rules, prompts and puzzles before scoring. Values marked *provisional* are starting points to be set by the pilot.

## 1. What counts as a pass

A trial passes when the game engine confirms victory within the action, token and time limits. Victory on the last allowed action counts. Every other completed trial fails.

| Event | Treatment |
|---|---|
| Blocked move | Valid action; costs one action |
| Undo or restart | Costs one action; does not refund any budget |
| No controllable object left | Trial continues; the model may undo or restart |
| Malformed reply, refusal, cut-off reply, or reply with no move | Nothing is executed; costs one action; the model is told why |
| Five such replies in a row | Trial fails |
| Action, token or time limit reached | Trial fails; record which limit |
| API outage, rate limit or harness crash | Not scored; log it and rerun the trial from the start |

Decide whether to rerun a trial from the error type alone, without looking at how the trial was going. Report the number of reruns per model.

## 2. Game rules

Use a deterministic engine with a fixed rule set. It does not need to match the commercial game exactly, but its behavior must be documented, tested and explained identically to both models.

**Supported words**

- Properties: `YOU`, `WIN`, `PUSH`, `STOP`, `SINK`, `DEFEAT`, `HOT`, `MELT`, `OPEN`, `SHUT`, `MOVE`
- Operators: `IS`, `AND`
- Transformations: `NOUN IS NOUN`

**Actions:** `up`, `down`, `left`, `right`, `wait`, `undo`, `restart`

**Basics:** Rules read left to right or top to bottom. Text blocks can always be pushed. The board edge is solid. `X IS X` prevents X from transforming.

**Turn order**

1. Move `YOU` objects, resolving pushes.
2. Move `MOVE` objects. A blocked object reverses direction and tries once more.
3. Read the active rules from the board.
4. Apply transformations.
5. Resolve `SINK`, then `HOT`/`MELT`, then `OPEN`/`SHUT`, then `DEFEAT`.
6. Check for victory: a surviving `YOU` object shares a cell with a `WIN` object, or is itself `WIN`.

Before the pilot, unit test push chains, overlapping objects, rules made or broken mid-turn, simultaneous interactions, undo and restart.

## 3. Puzzle set

Use 20 pilot puzzles and 100 scored puzzles. Pilot puzzles never enter the scored set.

**Source.** Write new puzzles by hand or with a generator. Do not copy or lightly edit published levels, because walkthroughs may be in training data. Include some with unusual rules, such as `WALL IS YOU`, so that familiar associations do not help.

**Verification.** Every puzzle needs a winning solution that replays successfully in the engine. Use a solver to find the shortest solution where possible. Otherwise, store the best known solution and label it *reference*, not *optimal*. Reject puzzles with unintended shortcuts that bypass the tagged skill.

**Tags.** Give each puzzle one length band and one main skill before any model sees it. Length is the number of actions in the shortest or reference solution.

| Main skill | Short (1–15) | Medium (16–40) | Long (41–100) | Total |
|---|---:|---:|---:|---:|
| Navigation and pushing | 5 | 6 | 4 | 15 |
| Breaking rules | 7 | 8 | 5 | 20 |
| Making rules | 7 | 8 | 5 | 20 |
| Transforming objects | 4 | 6 | 5 | 15 |
| Combining several rules | 2 | 6 | 7 | 15 |
| Avoiding traps and irreversible mistakes | 5 | 6 | 4 | 15 |
| **Total** | **30** | **40** | **30** | **100** |

Length is only a proxy for difficulty, since a short puzzle can be hard. Use the human baseline to check it.

## 4. Limits

| Band | Actions per trial | Output tokens per trial (*provisional*) |
|---|---:|---:|
| Short | 75 | 64,000 |
| Medium | 200 | 128,000 |
| Long | 500 | 256,000 |

- Limits are set per band, not per puzzle, so they do not reveal a puzzle's exact solution length.
- Output tokens include reasoning tokens. Input tokens do not count toward the limit, but are reported and included in cost.
- **Setting the token limit:** in the pilot, double a band's limit until no more than 5% of either model's trials end by reaching it. Use the same final limit for both models.
- **Time:** use a 60-minute safety cutoff (*provisional*), excluding outages and rate-limit waits. Raise it if any pilot trial reaches it.

## 5. Tracks

1. **Text track (main).** The model receives a text grid, object coordinates, active rules and remaining budgets. Its only tool submits moves. Run and report this track first.
2. **Vision track (optional).** The model receives a screenshot instead of the grid, coordinates and active rules.
3. **Model-plus-code track (optional).** This adds local Python and scratch files to the text track. A model may write its own solver, so this measures a different ability.

Score tracks separately and never average them. Each track needs 600 trials: 2 models × 100 puzzles × 3 trials.

## 6. Run protocol

**Turns.** The model may submit 1–20 actions per turn. The engine runs them in order, charges each one, and stops early on victory or when no controllable object remains. It returns the result of each executed action and the new state. Unexecuted actions are not charged.

**Fairness**

- Use the same instructions, tools, limits and turn format for both models.
- Use the highest reasoning setting each provider generally offers, and report the cost. If the neutral reviewer prefers another policy, fix it before the pilot. Similar setting names do not imply equal effort.
- Leave other model settings at provider defaults, and record them.
- Keep the full conversation. If it exceeds the smaller of the two models' context windows, drop the oldest turns for both models under the same rule, always keeping the instructions and current state.
- Randomize puzzle order and alternate between models, so that service changes affect both.

**Independence.** Run three trials per model per puzzle. Each starts with a fresh conversation, a clean workspace and the same initial state, with no memory across trials.

**Isolation**

- Disable browsing, connectors and provider-hosted tools. Agent code has no network access.
- The controller may contact only the two model APIs. Disclose this: hosted models are not fully air-gapped.
- Keep grader code, solutions, tags and unreleased puzzles outside anything the model can read.

**Logging.** Save exact model identifiers, run dates, settings, prompts, replies, actions, states, token use, time, cost and errors. Every win must replay successfully from its action log.

## 7. Scoring

**Primary metric: solve rate.** For each puzzle, take the fraction of its three trials won. Average across the 100 puzzles.

| Secondary metric | Calculation |
|---|---|
| Solved at least once | Percentage of puzzles won in one or more of three trials |
| Consistency | Number of puzzles won in 0, 1, 2 and 3 trials |
| Move efficiency | Reference actions ÷ actions used, capped at 1. Average over each puzzle's winning trials, using only puzzles both models won at least once |
| Cost per win | Total cost of all trials, including failures, ÷ number of wins |
| Tokens and time | Medians over all trials, with input and output tokens shown separately |
| Failure profile | Malformed replies, undos, restarts and which limit ended each failed trial |

There is no composite score.

**Comparing the models.** Report the difference in solve rate, in percentage points, with a paired 95% bootstrap interval. Resample puzzles 10,000 times, keeping all trials from both models for a puzzle together. Claim a difference only if the interval excludes zero. Otherwise, report that the benchmark did not separate the models, not that they are equal.

**Precision.** With 100 puzzles, expect to detect only gaps of roughly 15 points reliably. Re-estimate this from the pilot, and add puzzles before freezing if smaller gaps matter.

**Breakdowns.** Report results by skill and by length band with intervals, and label them exploratory. Groups of 15–20 puzzles can have margins above 20 points.

## 8. Baselines

- **Random:** uniformly random directional moves under the same action limits.
- **Solver:** confirms solvability and supplies reference lengths.
- **Human:** at least three people who have not seen the puzzles, on a balanced sample of 20 scored puzzles. They must keep those puzzles private.

## 9. Order of work

1. Build and test the engine, solver and replay checker.
2. Create, verify and tag the puzzles.
3. Run the 20-puzzle pilot, then set the token and time limits and fix the prompts.
4. Get neutral approval. Freeze and date the engine, prompts, limits, puzzles and analysis code.
5. Run the scored text track once. Do not change anything in response to results.
6. Replay all wins, run the frozen analysis and publish results with reruns and deviations listed.
7. Run optional tracks if still useful.

If a scored puzzle proves faulty, remove it for both models and disclose it.

## 10. Main changes from the original

| Original | Version 2 | Reason |
|---|---|---|
| 32,000 tokens and 10 minutes for every trial | Limits by band, set from pilot data | The original allowed about 32 tokens and 0.6 seconds per action on the longest puzzles |
| One action per turn implied | Up to 20 actions per turn | Reduces overhead and rewards planning |
| First trial is the primary score | Average of all three trials | Uses all the data and reduces noise |
| Each difficulty tier tests a different skill | Separate length and skill tags | Shows which factor caused failures |
| Puzzle source and engine rules unstated | Both specified | Reduces memorization and ambiguity |
| Some failures undefined | Outcome table | Prevents judgment calls after seeing results |
| Three equal tracks | Text first, others optional | Starts with 600 trials instead of 1,800 |
| Optional composite score | Removed | The 80/20 weighting was arbitrary |
| No baselines | Random, solver and human | Gives the scores context |
