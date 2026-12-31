# Econ Sim

A browser game that builds intuition for how an economy moves: you turn a knob such as the interest rate, watch the effects arrive late, and replay what happened. 17 levels, in English and French, for a computer or a tablet in landscape.

**Play it: https://trethaller.github.io/econsim/**

New here? Read [INTENT.md](INTENT.md) for what the game is for, what has been decided and what is still weak.

## Folders

- `game/` the game itself, a web page (Vite, TypeScript, Svelte). It imports `engine/`, `levels/` and `lexicon/`.
- `engine/` the economy model. Start with `engine/MODEL.md`.
- `levels/` the tutorial and history levels, and their texts.
- `lexicon/` the concepts behind tooltips and links, in English and French.
- `design/` how the board was designed, and why.
- `economy-model/` the first throwaway experiment, kept for reference.

## Run it

Needs Node 22.18 or newer.

    cd game
    npm install
    npm run dev      # play while you edit
    npm run build    # one self-contained dist/index.html

## Test it

    cd engine && npm test
    cd levels && node check.ts --all
    cd lexicon && node check.ts
    cd game && npm run check && npm test

GitHub runs all of these on every push and pull request. When they pass on `main`, the game goes live by itself (`.github/workflows/deploy.yml`).

## The other copy of the history

Some of the work is done by Claude in a shared folder that can't reach GitHub. There the history travels as one file, `git/econ-sim.bundle`, which isn't in this repository. If you work from GitHub, you can ignore it, and `save.sh` too.

In that shared folder:

    ./save.sh "What changed" engine                  # commit one or more paths
    git clone -b main git/econ-sim.bundle my-copy    # get a normal repository

The two copies are brought together by hand with a normal fetch or merge, never a force-push.

## Credits

Icons by Lorc, Delapouite and contributors from [game-icons.net](https://game-icons.net), under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The game must keep showing this credit.
