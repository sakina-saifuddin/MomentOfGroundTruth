"""Figures for the final report (reports/figures/report/). Every number is read from a saved results file.

    python reports/make_report_figures.py
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "reports" / "figures" / "report"
OUT.mkdir(parents=True, exist_ok=True)
plt.rcParams.update({"font.size": 9, "font.family": "DejaVu Sans", "axes.spines.top": False, "axes.spines.right": False})

CAUSES = ["Equipment failure", "Corrosion failure", "Material/weld failure", "Excavation damage",
          "Natural force damage", "Other outside force", "Other incident cause", "Incorrect operation"]
C = {"gru": "#E69F00", "lstm": "#0072B2", "bert": "#009E73", "last": "#D55E00", "frozen": "#9C9C9C"}


def load(path: str) -> dict:
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def per_class(m: dict, field: str) -> list[float]:
    return [v[field] if field in v else v[field + "-score"] for v in m["per_class"].values()]


RUNS = {
    "BiGRU E1": load("parva/bigru/bigru_exp1_results.json"),
    "BiGRU E2": load("parva/bigru/bigru_exp2_results.json"),
    "BiLSTM+attn E1": load("muhammad/results/experiment_a/metrics.json"),
    "BiLSTM+attn E2": load("muhammad/results/experiment_b/metrics.json"),
    "BERT [CLS] pooler E1": load("sakina/results/experiment_a/metrics.json"),
    "BERT [CLS] pooler E2": load("sakina/results/experiment_b/metrics.json"),
    "Frozen BERT E1": load("sakina/results_mean_pooling/experiment_a/metrics.json"),
    "Frozen BERT E2": load("sakina/results_mean_pooling/experiment_b/metrics.json"),
    "BERT last layer E1": load("sakina/results_last_layer/experiment_a/metrics.json"),
    "BERT last layer E2": load("sakina/results_last_layer/experiment_b/metrics.json"),
}


def fig_architecture() -> None:
    """Four model diagrams side by side, with the hyperparameters of each."""
    fig, axes = plt.subplots(1, 4, figsize=(10, 4.6))
    models = [
        ("(a) BiGRU", C["gru"], [
            ("Narrative (≤300 word tokens)", "#f2f2f2", False),
            ("FastText 300-d embeddings\n(frozen, 50k vocab)", "#dddddd", False),
            ("2-layer BiGRU\n128 units/direction, dropout 0.3", C["gru"], True),
            ("Masked mean pooling → 256-d", "#f2f2f2", False),
            ("Linear 256 → 8", C["gru"], True),
        ], "Adam, lr 1e-3, batch 32\nclip 5, ≤30 epochs, patience 5\n≈629k trainable"),
        ("(b) BiLSTM + attention", C["lstm"], [
            ("Narrative (≤300 word tokens)", "#f2f2f2", False),
            ("FastText 300-d embeddings\n(frozen, 50k vocab)", "#dddddd", False),
            ("2-layer BiLSTM\n128 units/direction", C["lstm"], True),
            ("Additive attention → 256-d", C["lstm"], True),
            ("Dropout 0.3 → Linear 256 → 8", C["lstm"], True),
        ], "AdamW, lr 1e-3, batch 32\nclip 1, ≤30 epochs, patience 5\n903,688 trainable"),
        ("(c) Frozen BERT", C["bert"], [
            ("Narrative (≤512 WordPiece)", "#f2f2f2", False),
            ("bert-base-uncased\nembeddings + layers 1–11", "#dddddd", False),
            ("Layer 12 (frozen)", "#dddddd", False),
            ("Masked mean pooling → 768-d", "#f2f2f2", False),
            ("Linear 768 → 8", C["bert"], True),
        ], "AdamW, lr 2e-3, batch 16\n≤20 epochs, patience 5\n6,152 trainable"),
        ("(d) BERT, last layer trained", C["last"], [
            ("Narrative (≤512 WordPiece)", "#f2f2f2", False),
            ("bert-base-uncased\nembeddings + layers 1–11", "#dddddd", False),
            ("Layer 12 (trained)", C["last"], True),
            ("Masked mean pooling → 768-d", "#f2f2f2", False),
            ("Linear 768 → 8", C["last"], True),
        ], "AdamW, lr 2e-5 layer / 2e-3 head\nbatch 16, ≤20 epochs, patience 5\n7,094,024 trainable"),
    ]
    for ax, (title, color, blocks, hp) in zip(axes, models):
        ax.set_xlim(0, 1)
        ax.set_ylim(0, 1)
        ax.axis("off")
        ax.set_title(title, fontsize=10, fontweight="bold", color=color)
        ys = np.linspace(0.86, 0.30, len(blocks))
        for i, (text, face, trained) in enumerate(blocks):
            y = ys[i]
            box = FancyBboxPatch((0.04, y - 0.055), 0.92, 0.11, boxstyle="round,pad=0.01",
                                 fc=face, ec="black" if trained else "#888888", lw=1.4 if trained else 0.8,
                                 alpha=0.9 if trained else 1)
            ax.add_patch(box)
            ax.text(0.5, y, text, ha="center", va="center", fontsize=7.2,
                    color="white" if trained and face not in ("#f2f2f2",) else "black")
            if i < len(blocks) - 1:
                ax.annotate("", xy=(0.5, ys[i + 1] + 0.058), xytext=(0.5, y - 0.058),
                            arrowprops={"arrowstyle": "->", "lw": 0.9})
        ax.text(0.5, 0.11, hp, ha="center", va="center", fontsize=7, family="DejaVu Sans Mono")
    fig.text(0.5, 0.01, "Coloured boxes with a black border are trained; grey boxes are frozen. All models: cross-entropy "
             "(class-weighted in Exp 1), early stopping on validation macro-F1, seed 42.", ha="center", fontsize=7.5)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    fig.savefig(OUT / "fig1_architectures.png", dpi=220)
    plt.close(fig)


def fig_per_class_heatmap() -> None:
    names = list(RUNS)
    data = np.array([per_class(RUNS[n], "f1") for n in names]).T
    fig, ax = plt.subplots(figsize=(10, 3.6))
    im = ax.imshow(data, cmap="YlGn", vmin=0, vmax=0.85, aspect="auto")
    ax.set_xticks(range(len(names)), [n.replace(" E", "\nExp ").replace(" pooler", "\npooler") for n in names], fontsize=7)
    ax.set_yticks(range(8), CAUSES, fontsize=8)
    for i in range(8):
        for j in range(len(names)):
            ax.text(j, i, f"{data[i, j]:.2f}", ha="center", va="center", fontsize=7.5,
                    color="white" if data[i, j] > 0.6 else "black")
    ax.spines[:].set_visible(False)
    fig.colorbar(im, ax=ax, fraction=0.025, pad=0.01, label="Test F1")
    fig.tight_layout()
    fig.savefig(OUT / "fig3_per_class_f1.png", dpi=220)
    plt.close(fig)


def fig_overall() -> None:
    names = list(RUNS)
    models = ["BiGRU", "BiLSTM+attn", "Frozen BERT", "BERT last layer"]
    colors = [C["gru"], C["lstm"], C["bert"], C["last"]]
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0), sharey=True)
    for ax, field, title in zip(axes, ("macro_f1", "accuracy"), ("Test macro-F1", "Test accuracy")):
        x = np.arange(4)
        for k, exp in enumerate(("E1", "E2")):
            vals = [RUNS[f"{m} {exp}"][field] for m in models]
            bars = ax.bar(x + (k - 0.5) * 0.38, vals, 0.38, color=colors, hatch="//" if k else None,
                          edgecolor="black", lw=0.5)
            for b, v in zip(bars, vals):
                ax.text(b.get_x() + b.get_width() / 2, v + 0.008, f"{v:.3f}", ha="center", fontsize=7)
        ax.set_xticks(x, [m.replace(" last", "\nlast").replace("+", "+\n") for m in models], fontsize=8)
        ax.set_title(title, fontsize=10)
        ax.set_ylim(0, 0.84)
        ax.grid(axis="y", alpha=0.3)
    axes[0].set_ylabel("Score (458 test narratives)")
    from matplotlib.patches import Patch
    axes[1].legend(handles=[Patch(fc="white", ec="black", label="Exp 1: class-weighted loss"),
                            Patch(fc="white", ec="black", hatch="//", label="Exp 2: synthetic oversampling")],
                   fontsize=7.5, loc="upper center", ncol=2, frameon=False)
    fig.tight_layout()
    fig.savefig(OUT / "fig2_overall.png", dpi=220)
    plt.close(fig)


def fig_seeds() -> None:
    base = ROOT / "sakina" / "results_seeds"
    seeds = [42, 1, 7]
    fields = [("accuracy", "Accuracy"), ("macro_precision", "Macro-P"), ("macro_recall", "Macro-R"), ("macro_f1", "Macro-F1")]
    fig, axes = plt.subplots(1, 2, figsize=(9, 2.9), sharey=True)
    for ax, (exp, title) in zip(axes, (("experiment_a", "Exp 1: class-weighted loss"), ("experiment_b", "Exp 2: synthetic oversampling"))):
        x = np.arange(len(fields))
        for k, (mode, label, color) in enumerate((("frozen", "Frozen BERT", C["frozen"]), ("last_layer", "Last layer trained", C["last"]))):
            vals = np.array([[json.loads((base / mode / f"seed_{s}" / exp / "metrics.json").read_text())[f] for s in seeds] for f, _ in fields])
            mu, sd = vals.mean(1), vals.std(1, ddof=1)
            ax.bar(x + (k - 0.5) * 0.38, mu, 0.38, yerr=sd, capsize=3, color=color, label=label, edgecolor="black", lw=0.5)
            for i in range(len(fields)):
                ax.scatter(np.full(3, x[i] + (k - 0.5) * 0.38), vals[i], s=7, color="black", zorder=3)
                ax.text(x[i] + (k - 0.5) * 0.38, mu[i] + sd[i] + 0.012, f"{mu[i]:.3f}", ha="center", fontsize=6.8)
        ax.set_xticks(x, [n for _, n in fields])
        ax.set_title(title, fontsize=10)
        ax.set_ylim(0.4, 0.72)
        ax.grid(axis="y", alpha=0.3)
    axes[0].set_ylabel("Test score (mean ± SD, 3 seeds)")
    axes[0].legend(fontsize=7.5, loc="upper right")
    fig.tight_layout()
    fig.savefig(OUT / "fig4_last_layer_seeds.png", dpi=220)
    plt.close(fig)


def fig_confusion() -> None:
    short = ["Equip.", "Corros.", "Mat./weld", "Excav.", "Natural", "Oth. outside", "Oth. cause", "Incorr. op."]
    pairs = [("Frozen BERT, Exp 1", RUNS["Frozen BERT E1"]), ("BERT last layer trained, Exp 1", RUNS["BERT last layer E1"])]
    fig, axes = plt.subplots(1, 2, figsize=(9, 4.0))
    for ax, (title, m) in zip(axes, pairs):
        cm = np.asarray(m["confusion_matrix"], dtype=float)
        pct = cm / cm.sum(1, keepdims=True) * 100
        ax.imshow(pct, cmap="Blues", vmin=0, vmax=100)
        for i in range(8):
            for j in range(8):
                ax.text(j, i, f"{pct[i, j]:.0f}%", ha="center", va="center", fontsize=6.8,
                        color="white" if pct[i, j] > 55 else "black")
        ax.set_xticks(range(8), short, rotation=45, ha="right", fontsize=7.5)
        ax.set_yticks(range(8), short, fontsize=7.5)
        ax.set_xlabel("Predicted cause")
        ax.set_title(f"{title} (macro-F1 {m['macro_f1']:.3f})", fontsize=9)
    axes[0].set_ylabel("True cause")
    fig.tight_layout()
    fig.savefig(OUT / "fig5_confusion.png", dpi=220)
    plt.close(fig)


if __name__ == "__main__":
    fig_architecture()
    fig_overall()
    fig_per_class_heatmap()
    fig_seeds()
    fig_confusion()
    print("wrote", sorted(p.name for p in OUT.glob("*.png")))
