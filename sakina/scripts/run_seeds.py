"""Repeat frozen BERT vs. layer-12-unfrozen with several seeds and report mean +- std.

Both versions run through the same code on the same cached layer-11 states, so the only
differences are which weights train and the seed. Frozen = layer 12 fixed, only the head
learns (this is the frozen mean-pooling baseline). Each finished run is skipped next time,
so the script can be restarted after a Colab disconnect.

    python sakina/scripts/run_seeds.py                       # seeds 42 1 7, both modes, A and B
    python sakina/scripts/run_seeds.py --seeds 42 1 7 13
    python sakina/scripts/run_seeds.py --summary-only
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sakina.scripts.run_last_layer import EXPERIMENTS, prepare, run  # noqa: E402

OUT = ROOT / "sakina" / "results_seeds"
MODES = {"frozen": "Frozen BERT (head only)", "last_layer": "Layer 12 unfrozen + head"}
METRICS = [("accuracy", "Accuracy"), ("macro_precision", "Macro precision"), ("macro_recall", "Macro recall"), ("macro_f1", "Macro-F1")]


def metrics_path(mode: str, seed: int, key: str) -> Path:
    return OUT / mode / f"seed_{seed}" / EXPERIMENTS[key]["name"] / "metrics.json"


def summarize(seeds: list[int]) -> None:
    lines = [
        "# Frozen BERT vs. layer 12 unfrozen, repeated over seeds",
        "",
        f"Seeds: {', '.join(map(str, seeds))}. Test set: 458 rows. Values are mean ± standard deviation over seeds;",
        "precision and recall are macro averages over the 8 causes. Both versions share the same code, data,",
        "cached layer-11 states, batch size, epochs and early stopping; only the trainable weights and the seed differ.",
        "",
    ]
    for key, exp in EXPERIMENTS.items():
        lines += [f"## {exp['name']}", ""]
        found: dict[str, list[dict]] = {}
        for mode in MODES:
            found[mode] = [
                json.loads(p.read_text(encoding="utf-8"))
                for s in seeds
                if (p := metrics_path(mode, s, key)).is_file()
            ]
        lines += ["| Model | Runs | " + " | ".join(n for _, n in METRICS) + " |", "|---|---:|" + "---:|" * len(METRICS)]
        means = {}
        for mode, label in MODES.items():
            runs = found[mode]
            if not runs:
                lines.append(f"| {label} | 0 | " + " | ".join("pending" for _ in METRICS) + " |")
                continue
            cells = []
            for field, _ in METRICS:
                values = np.array([r[field] for r in runs])
                means.setdefault(mode, {})[field] = values
                cells.append(f"{values.mean():.4f} ± {values.std(ddof=1) if len(values) > 1 else 0:.4f}")
            lines.append(f"| {label} | {len(runs)} | " + " | ".join(cells) + " |")
        if len(means) == 2:
            lines.append(
                "| **Change (mean)** | | "
                + " | ".join(f"{means['last_layer'][f].mean() - means['frozen'][f].mean():+.4f}" for f, _ in METRICS)
                + " |"
            )
        lines += ["", "Per seed, macro-F1 (test):", "", "| Seed | Frozen | Layer 12 unfrozen | Change |", "|---:|---:|---:|---:|"]
        for s in seeds:
            vals = {}
            for mode in MODES:
                p = metrics_path(mode, s, key)
                vals[mode] = json.loads(p.read_text(encoding="utf-8"))["macro_f1"] if p.is_file() else None
            f, u = vals["frozen"], vals["last_layer"]
            change = f"{u - f:+.4f}" if f is not None and u is not None else ""
            fmt = lambda v: f"{v:.4f}" if v is not None else "pending"  # noqa: E731
            lines.append(f"| {s} | {fmt(f)} | {fmt(u)} | {change} |")
        lines.append("")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "summary.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seeds", type=int, nargs="+", default=[42, 1, 7])
    parser.add_argument("--modes", nargs="+", choices=list(MODES), default=list(MODES))
    parser.add_argument("--summary-only", action="store_true")
    args = parser.parse_args()
    if not args.summary_only:
        todo = [
            (mode, seed, key)
            for seed in args.seeds
            for mode in args.modes
            for key in EXPERIMENTS
            if not metrics_path(mode, seed, key).is_file()
        ]
        print(f"{len(todo)} runs to do: {todo}")
        if todo:
            bert, cache, rows, labels, label_names = prepare()
            for mode, seed, key in todo:
                run(
                    key, bert, cache, rows, labels, label_names,
                    seed=seed,
                    out_dir=metrics_path(mode, seed, key).parent,
                    train_layer=(mode == "last_layer"),
                )
                summarize(args.seeds)
    summarize(args.seeds)


if __name__ == "__main__":
    main()
