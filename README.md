# Econ Sim

A game about how the big economic numbers move together. No interface yet.

- `engine/` the economy model. Start with `engine/MODEL.md`.
- `levels/` the tutorial and history levels.
- `lexicon/` the concepts behind tooltips and links, in English and French.
- `economy-model/` the first throwaway experiment, kept for reference.

## History

The folder is shared over a network, so the git history lives in one file, `git/econ-sim.bundle`.

    ./save.sh "What changed" engine                  # commit one or more paths
    git clone -b main git/econ-sim.bundle my-copy    # get a normal repository, ready to push anywhere
