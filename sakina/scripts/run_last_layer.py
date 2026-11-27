"""Fine-tune BERT's last encoder layer (layer 12) + the linear head, then compare with frozen BERT.

Same settings as the frozen mean-pooling runs (``run_experiment_a.py`` / ``run_experiment_b.py``):
mean pooling, 512 tokens, batch 16, AdamW, up to 20 epochs, early stopping (patience 5) on
validation macro-F1, seed 42. The only change is that layer 12 is trainable too, at a small
fine-tuning learning rate (2e-5); the head keeps 2e-3.

Runs on CPU: layer-11 outputs are cached once (see ``sakina/src/last_layer.py``).

    python sakina/scripts/run_last_layer.py               # Experiments A and B
    python sakina/scripts/run_last_layer.py --experiment a
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from sklearn.metrics import f1_score
from torch import nn
from transformers import AutoTokenizer, BertModel

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sakina.src.evaluate import save_results  # noqa: E402
from sakina.src.last_layer import CachedStates, LastLayerClassifier, cache_layer11_states  # noqa: E402
from sakina.src.train import set_seed  # noqa: E402

from sklearn.metrics import accuracy_score, classification_report, confusion_matrix  # noqa: E402

DATA = ROOT / "data"
CACHE = ROOT / "sakina" / "checkpoints" / "layer11_cache"
RESULTS = ROOT / "sakina" / "results_last_layer"
BASELINE = ROOT / "sakina" / "results_mean_pooling"
EXPERIMENTS = {
    "a": {"name": "experiment_a", "train": DATA / "processed" / "train.csv", "class_weights": True},
    "b": {"name": "experiment_b", "train": DATA / "experiment2" / "train.csv", "class_weights": False},
}
CONFIG = {
    "model_name": "bert-base-uncased",
    "max_length": 512,
    "batch_size": 16,
    "head_lr": 2e-3,
    "layer_lr": 2e-5,
    "epochs": 20,
    "patience": 5,
    "seed": 42,
    "num_labels": 8,
    "pooling": "mean",
    "trainable_encoder_layers": "layer 12 (last)",
}


def build_cache(splits: dict[str, pd.DataFrame], tokenizer, bert) -> dict[str, np.ndarray]:
    """Cache each unique narrative once; return, per split, the cache row of each of its rows."""
    texts = sorted({t for df in splits.values() for t in df["narrative_clean"].astype(str)})
    index = {t: i for i, t in enumerate(texts)}
    manifest = CACHE / "texts.json"
    if not (CACHE / "states.npy").is_file() or json.loads(manifest.read_text(encoding="utf-8")) != texts:
        print(f"Caching layer-11 states for {len(texts)} unique narratives (one-time, CPU)...")
        start = time.time()
        cache_layer11_states(texts, tokenizer, bert, CACHE, max_length=CONFIG["max_length"])
        manifest.write_text(json.dumps(texts), encoding="utf-8")
        print(f"Cache built in {(time.time() - start) / 60:.1f} min.")
    return {name: np.array([index[t] for t in df["narrative_clean"].astype(str)]) for name, df in splits.items()}


DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


@torch.no_grad()
def predict(model, cache: CachedStates, rows: np.ndarray, batch_size: int) -> np.ndarray:
    model.eval()
    order = np.argsort([cache.offsets[r + 1] - cache.offsets[r] for r in rows])
    preds = np.empty(len(rows), dtype=np.int64)
    for s in range(0, len(order), batch_size):
        idx = order[s : s + batch_size]
        hidden, mask = cache.batch(rows[idx])
        preds[idx] = model(hidden.to(DEVICE), mask.to(DEVICE)).argmax(dim=1).cpu().numpy()
    return preds


def run(
    key: str,
    bert,
    cache: CachedStates,
    rows: dict,
    labels: dict,
    label_names: list[str],
    seed: int | None = None,
    out_dir: Path | None = None,
    train_layer: bool = True,
) -> dict:
    exp = EXPERIMENTS[key]
    seed = CONFIG["seed"] if seed is None else seed
    out_dir = RESULTS / exp["name"] if out_dir is None else out_dir
    set_seed(seed)
    model = LastLayerClassifier(bert, CONFIG["num_labels"], train_layer=train_layer).to(DEVICE)
    weight = None
    if exp["class_weights"]:
        w = json.loads((DATA / "processed" / "class_weights_train.json").read_text(encoding="utf-8"))
        weight = torch.tensor(w["ordered_by_label"], dtype=torch.float32, device=DEVICE)
    loss_fn = nn.CrossEntropyLoss(weight=weight)
    groups = [{"params": model.classifier.parameters(), "lr": CONFIG["head_lr"]}]
    if train_layer:
        groups.insert(0, {"params": model.layer.parameters(), "lr": CONFIG["layer_lr"]})
    optimizer = torch.optim.AdamW(groups)
    train_rows, y_train = rows["train_" + key], labels["train_" + key]
    rng = np.random.default_rng(seed)
    bs = CONFIG["batch_size"]
    best_f1, best_epoch, bad, history = -1.0, 0, 0, []
    mode = "last_layer" if train_layer else "frozen"
    ckpt = CACHE.parent / f"best_{mode}_seed{seed}_{exp['name']}.pt"
    print(
        f"\n=== {exp['name']} | {mode} | seed {seed}: {model.count_trainable_params():,} trainable parameters, "
        f"{len(train_rows)} training rows"
    )

    for epoch in range(1, CONFIG["epochs"] + 1):
        start = time.time()
        model.train()
        perm = rng.permutation(len(train_rows))
        total = 0.0
        for s in range(0, len(perm), bs):
            idx = perm[s : s + bs]
            hidden, mask = cache.batch(train_rows[idx])
            optimizer.zero_grad(set_to_none=True)
            loss = loss_fn(model(hidden.to(DEVICE), mask.to(DEVICE)), torch.from_numpy(y_train[idx]).to(DEVICE))
            loss.backward()
            optimizer.step()
            total += loss.item() * len(idx)
        val_pred = predict(model, cache, rows["val"], bs)
        val_f1 = float(f1_score(labels["val"], val_pred, average="macro", zero_division=0))
        history.append({"epoch": epoch, "train_loss": total / len(perm), "val_macro_f1": val_f1})
        print(
            f"Epoch {epoch:02d} | train loss {total / len(perm):.4f} | val macro-F1 {val_f1:.4f} "
            f"| {time.time() - start:.0f}s",
            flush=True,
        )
        if val_f1 > best_f1:
            best_f1, best_epoch, bad = val_f1, epoch, 0
            torch.save(model.state_dict(), ckpt)
        else:
            bad += 1
            if bad >= CONFIG["patience"]:
                print(f"Early stopping after {CONFIG['patience']} epochs without improvement.")
                break

    model.load_state_dict(torch.load(ckpt, map_location=DEVICE, weights_only=True))
    y_test = labels["test"]
    pred = predict(model, cache, rows["test"], bs)
    ids = list(range(len(label_names)))
    report = classification_report(y_test, pred, labels=ids, target_names=label_names, output_dict=True, zero_division=0)
    results = {
        "accuracy": float(accuracy_score(y_test, pred)),
        "macro_f1": float(f1_score(y_test, pred, labels=ids, average="macro", zero_division=0)),
        "micro_f1": float(f1_score(y_test, pred, labels=ids, average="micro", zero_division=0)),
        "macro_precision": float(report["macro avg"]["precision"]),
        "macro_recall": float(report["macro avg"]["recall"]),
        "per_class": {
            n: {
                "precision": float(report[n]["precision"]),
                "recall": float(report[n]["recall"]),
                "f1": float(report[n]["f1-score"]),
                "support": int(report[n]["support"]),
            }
            for n in label_names
        },
        "confusion_matrix": confusion_matrix(y_test, pred, labels=ids),
        "best_val_f1": best_f1,
        "best_epoch": best_epoch,
        "trainable_parameters": model.count_trainable_params(),
        "config": {**CONFIG, "seed": seed, "mode": mode},
        "training_history": history,
    }
    label = "last layer unfrozen" if train_layer else "frozen BERT"
    save_results(results, out_dir, f"{exp['name']} ({label}, seed {seed})")
    print(f"{exp['name']} {mode} seed {seed}: test accuracy {results['accuracy']:.4f}, macro-F1 {results['macro_f1']:.4f}")
    return results


def macro(metrics: dict, field: str) -> float:
    if f"macro_{field}" in metrics:
        return metrics[f"macro_{field}"]
    return float(np.mean([c[field] for c in metrics["per_class"].values()]))


def write_comparison() -> None:
    lines = [
        "# Frozen BERT vs. last encoder layer unfrozen",
        "",
        "Both use mean pooling and the same splits, seed, batch size, epochs and early stopping.",
        "Frozen: only the 768 -> 8 head is trained (6,152 parameters).",
        f"Last layer unfrozen: BERT layer 12 + head are trained (head lr {CONFIG['head_lr']}, layer lr {CONFIG['layer_lr']}).",
        "Scores are on the 458-row test set. Precision and recall are macro averages over the 8 causes.",
        "",
        "| Experiment | Model | Trainable params | Accuracy | Macro precision | Macro recall | Macro-F1 | Best val macro-F1 (epoch) |",
        "|---|---|---:|---:|---:|---:|---:|---:|",
    ]
    per_class_rows = []
    for key, exp in EXPERIMENTS.items():
        pair = []
        for label, root in (("Frozen BERT", BASELINE), ("Layer 12 unfrozen", RESULTS)):
            path = root / exp["name"] / "metrics.json"
            if not path.is_file():
                lines.append(f"| {exp['name']} | {label} | | pending | | | | |")
                pair.append(None)
                continue
            m = json.loads(path.read_text(encoding="utf-8"))
            pair.append(m)
            lines.append(
                f"| {exp['name']} | {label} | {m.get('trainable_parameters', 6152):,} | {m['accuracy']:.4f} | "
                f"{macro(m, 'precision'):.4f} | {macro(m, 'recall'):.4f} | {m['macro_f1']:.4f} | "
                f"{m['best_val_f1']:.4f} ({m['best_epoch']}) |"
            )
        if all(pair):
            f, u = pair
            lines.append(
                f"| {exp['name']} | **Change** | | {u['accuracy'] - f['accuracy']:+.4f} | "
                f"{macro(u, 'precision') - macro(f, 'precision'):+.4f} | {macro(u, 'recall') - macro(f, 'recall'):+.4f} | "
                f"{u['macro_f1'] - f['macro_f1']:+.4f} | |"
            )
            per_class_rows.append((exp["name"], f, u))
    for name, f, u in per_class_rows:
        lines += ["", f"## Per-class F1, {name}", "", "| Cause | Frozen | Layer 12 unfrozen | Change |", "|---|---:|---:|---:|"]
        for cause in f["per_class"]:
            a, b = f["per_class"][cause]["f1"], u["per_class"][cause]["f1"]
            lines.append(f"| {cause} | {a:.4f} | {b:.4f} | {b - a:+.4f} |")
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "comparison.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n" + "\n".join(lines))


def prepare():
    """Load data and BERT, build or reuse the layer-11 cache; return what ``run`` needs."""
    label_map = json.loads((DATA / "processed" / "label_map.json").read_text(encoding="utf-8"))
    label_names = [label_map["id2label"][str(i)] for i in range(CONFIG["num_labels"])]
    splits = {
        "train_a": pd.read_csv(EXPERIMENTS["a"]["train"]),
        "train_b": pd.read_csv(EXPERIMENTS["b"]["train"]),
        "val": pd.read_csv(DATA / "processed" / "val.csv"),
        "test": pd.read_csv(DATA / "processed" / "test.csv"),
    }
    tokenizer = AutoTokenizer.from_pretrained(CONFIG["model_name"])
    bert = BertModel.from_pretrained(CONFIG["model_name"]).to(DEVICE)
    bert.eval()
    print(f"Device: {DEVICE}")
    rows = build_cache(splits, tokenizer, bert)
    labels = {name: df["label"].to_numpy(dtype=np.int64) for name, df in splits.items()}
    return bert, CachedStates(CACHE), rows, labels, label_names


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--experiment", choices=("a", "b", "both"), default="both")
    choice = parser.parse_args().experiment
    which = ["a", "b"] if choice == "both" else [choice]
    bert, cache, rows, labels, label_names = prepare()
    for key in which:
        run(key, bert, cache, rows, labels, label_names)
    write_comparison()


if __name__ == "__main__":
    main()
