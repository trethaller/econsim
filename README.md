# Econ Sim

A game about how the big economic numbers move together.

- `game/` the game itself, a web page (Vite, TypeScript, Svelte). `npm install`, then `npm run dev`, or `npm run build` for one self-contained `dist/index.html`. It imports `engine/`, `levels/` and `lexicon/`.
- `engine/` the economy model. Start with `engine/MODEL.md`.
- `levels/` the tutorial and history levels.
- `lexicon/` the concepts behind tooltips and links, in English and French.
- `economy-model/` the first throwaway experiment, kept for reference.

## History

The folder is shared over a network, so the git history lives in one file, `git/econ-sim.bundle`.

    ./save.sh "What changed" engine                  # commit one or more paths
    git clone -b main git/econ-sim.bundle my-copy    # get a normal repository, ready to push anywhere
