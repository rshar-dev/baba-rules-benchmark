# Baba rules benchmark

How many steps does a language model need to solve a puzzle whose rules are movable objects on the board?

This is a small, offline benchmark inspired by *Baba Is You*. It has 20 original levels, a deterministic engine, a solver that finds the shortest solution to each level, and a one-file page for running any two chat models without API keys. It includes a complete first run of **Opus 5.6** against **Astra 6.3**.

## Results

Both models solved all 20 levels. Opus 5.6 used fewer steps, but **the gap is too small for 20 levels to settle**.

| Measure | Opus 5.6 | Astra 6.3 |
|---|---:|---:|
| Levels solved | 20 / 20 | 20 / 20 |
| Solved on the first attempt | **18 / 20** | 15 / 20 |
| Solved in the fewest possible steps | **17 / 20** | 14 / 20 |
| Total steps, including failed attempts (minimum: 272) | **301** | 361 |
| Mean efficiency (minimum steps ÷ steps used) | **94.3%** | 84.1% |
| Mean attempts per level | **1.10** | 1.30 |

Opus 5.6 used fewer steps on 6 levels, Astra 6.3 on 2, and they tied on 12. The mean difference is 3.0 steps per level, with a 95% bootstrap interval of −0.65 to 6.85. That includes zero (sign test p = 0.29).

<details>
<summary>Steps on every level</summary>

| Level | Main skill | Minimum | Opus 5.6 | Astra 6.3 |
|---|---|---:|---:|---:|
| L1 | Navigation | 20 | 20 | 20 |
| L2 | Breaking rules | 9 | 9 | 9 |
| L3 | Making rules | 18 | 22 | 36 (2 attempts) |
| L4 | Transforming | 11 | 23 (2 attempts) | 11 |
| L5 | Combining rules | 9 | 9 | 21 |
| L6 | Navigation | 10 | 10 | 10 |
| L7 | Breaking rules | 9 | 9 | 18 (2 attempts) |
| L8 | Making rules | 12 | 12 | 12 |
| L9 | Transforming | 17 | 17 | 17 |
| L10 | Combining rules | 17 | 30 (2 attempts) | 17 |
| L11 | Navigation | 18 | 18 | 18 |
| L12 | Breaking rules | 12 | 12 | 12 |
| L13 | Making rules | 8 | 8 | 8 |
| L14 | Combining rules | 12 | 12 | 23 (2 attempts) |
| L15 | Avoiding traps | 22 | 22 | 22 |
| L16 | Navigation | 15 | 15 | 15 |
| L17 | Breaking rules | 12 | 12 | 12 |
| L18 | Making rules | 17 | 17 | 33 (2 attempts) |
| L19 | Transforming | 11 | 11 | 11 |
| L20 | Avoiding traps | 13 | 13 | 36 (3 attempts) |

</details>

Every submitted move is in [results/pilot-results.csv](results/pilot-results.csv). The [results page](results/index.html) replays all 48 attempts through the engine and recalculates the numbers above.

### Read this before quoting the results

- **A contestant built the benchmark.** Opus 5.6 wrote the engine, the levels and this README. Astra 6.3 wrote the [pilot plan](docs/pilot-plan.md). No neutral review of the levels is recorded.
- **One run per level.** Another run could give different numbers.
- **The levels were easy for both models.** With every level solved, only step counts separate them.
- **Search and tools were restricted by instruction only.** The run does not show that they were switched off in each app.
- **Reasoning was set to "Medium" for both.** The label may not mean the same amount of effort in each product.
- **Token use is unverified, so it is not in the comparison.** Usage was obtained by asking for it in each chat: about 34,000 tokens for Opus 5.6 and 12,000 for Astra 6.3. The Opus figure counts messages only, not other usage in the session. Whether the Astra figure was counted the same way is not recorded, so the two should not be compared directly. The CSV still shows the original Opus entry of 100,200, which was replaced after export with the messages-only figure. It lists both entries against batch 4, but they are meant to cover the whole chat.

## What a level looks like

This is L5. Lowercase names are objects, and uppercase names are word blocks that can be pushed.

```text
    0    1    2   3    4 5   6 7    8    9    10
  0 BABA IS   YOU .    . .   . .    .    .    .
  1 .    .    .   .    . .   . wall wall wall .
  2 .    baba .   WALL . WIN . wall flag wall .
  3 .    .    .   IS   . .   . wall wall wall .
  4 .    .    .   STOP . .   . .    .    .    .
  5 .    .    .   .    . .   . .    .    .    .
  6 .    FLAG IS  .    . .   . .    .    .    .
  7 .    .    .   .    . .   . .    .    .    .
```

The obvious plan is to break `WALL IS STOP`, build `FLAG IS WIN` and walk to the flag. The nine-step solution instead turns the wall's own rule into `WALL IS WIN`, then touches a wall. Opus 5.6 found it. Astra 6.3 took the longer route, in 21 steps.

## Try it

Download [pilot.html](pilot.html) and open it in a browser. There is nothing to install.

- **Play:** open the **Levels** tab and use the arrow keys.
- **Run two models:** copy each prompt into a fresh chat, then paste the reply back. The page plays the moves, writes the retry prompts, keeps score and exports a CSV.

To compare other models, change `MODELS` in [src/index.html](src/index.html) and rebuild.

## How scoring works

- Each model gets the same full rule sheet and the levels in the same order, five at a time.
- It replies with moves only, such as `L3: RRUULD`, and gets up to three attempts per level.
- Every move costs one step, including blocked moves and all moves in failed attempts. Moves after a win are ignored.
- Each level has a hidden cap of 5 × its minimum steps, or 30 if that is larger.
- An attempt ends early if nothing on the board is `YOU`.

The exact rules are in [src/protocol.js](src/protocol.js), which holds the rule sheet both models received.

## Tests

The tests cover the engine, scoring and reply parsing. They also solve all 20 levels again by breadth-first search, and confirm that every rule-changing level cannot be won without changing a rule. All 134 checks pass.

On Windows, start the local server:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/serve.ps1
```

Then open `http://localhost:8377/tests/index.html` or `http://localhost:8377/results/index.html`. On other systems, any static file server started from the repo's top folder will work.

After changing anything in `src`, rebuild the single-file page:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build.ps1
```

Changing a level or the rule sheet changes the set's fingerprint (`34c1cbfa` for this run), so results from different versions cannot be mixed by accident.

## What's here

| Path | Contents |
|---|---|
| `pilot.html` | The complete benchmark in one file |
| `src/` | Engine, levels, solver, prompts and scoring |
| `tests/` | Browser tests. This page shows the solutions |
| `results/` | Raw results and the page that verifies them |
| `docs/` | The pilot plan, and a [proposal for a larger benchmark](docs/full-benchmark-plan.md) |
| `scripts/` | Local server and build script |

## Reusing these levels

The levels and winning moves are now published, so future models may have seen them in training. For a fair comparison of newer models, write new levels and keep them private until the run is finished. The solver and tests will check them for you.

## Licence and credits

Released under the [MIT licence](LICENSE).

Inspired by *Baba Is You* by Hempuli. This is an unofficial project with its own levels and code, and it is not affiliated with or endorsed by the game's creator.
