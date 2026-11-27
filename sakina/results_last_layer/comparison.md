# Frozen BERT vs. last encoder layer unfrozen

Both use mean pooling and the same splits, seed, batch size, epochs and early stopping.
Frozen: only the 768 -> 8 head is trained (6,152 parameters).
Last layer unfrozen: BERT layer 12 + head are trained (head lr 0.002, layer lr 2e-05).
Scores are on the 458-row test set. Precision and recall are macro averages over the 8 causes.

| Experiment | Model | Trainable params | Accuracy | Macro precision | Macro recall | Macro-F1 | Best val macro-F1 (epoch) |
|---|---|---:|---:|---:|---:|---:|---:|
| experiment_a | Frozen BERT | 6,152 | 0.6026 | 0.5745 | 0.5484 | 0.5532 | 0.5822 (11) |
| experiment_a | Layer 12 unfrozen | 7,094,024 | 0.6507 | 0.6116 | 0.5918 | 0.5942 | 0.6528 (5) |
| experiment_a | **Change** | | +0.0480 | +0.0371 | +0.0434 | +0.0410 | |
| experiment_b | Frozen BERT | 6,152 | 0.6026 | 0.5601 | 0.5193 | 0.5310 | 0.5745 (18) |
| experiment_b | Layer 12 unfrozen | 7,094,024 | 0.6616 | 0.5924 | 0.5846 | 0.5844 | 0.6426 (15) |
| experiment_b | **Change** | | +0.0590 | +0.0323 | +0.0652 | +0.0534 | |

## Per-class F1, experiment_a

| Cause | Frozen | Layer 12 unfrozen | Change |
|---|---:|---:|---:|
| EQUIPMENT FAILURE | 0.7000 | 0.7156 | +0.0156 |
| CORROSION FAILURE | 0.6766 | 0.8020 | +0.1254 |
| MATERIAL FAILURE OF PIPE OR WELD | 0.4626 | 0.5354 | +0.0728 |
| EXCAVATION DAMAGE | 0.7736 | 0.8269 | +0.0533 |
| NATURAL FORCE DAMAGE | 0.5867 | 0.6053 | +0.0186 |
| OTHER OUTSIDE FORCE DAMAGE | 0.5091 | 0.6333 | +0.1242 |
| OTHER INCIDENT CAUSE | 0.2807 | 0.2821 | +0.0013 |
| INCORRECT OPERATION | 0.4364 | 0.3529 | -0.0834 |

## Per-class F1, experiment_b

| Cause | Frozen | Layer 12 unfrozen | Change |
|---|---:|---:|---:|
| EQUIPMENT FAILURE | 0.6967 | 0.7627 | +0.0660 |
| CORROSION FAILURE | 0.6604 | 0.7935 | +0.1331 |
| MATERIAL FAILURE OF PIPE OR WELD | 0.4677 | 0.5538 | +0.0861 |
| EXCAVATION DAMAGE | 0.7679 | 0.8000 | +0.0321 |
| NATURAL FORCE DAMAGE | 0.5679 | 0.5833 | +0.0154 |
| OTHER OUTSIDE FORCE DAMAGE | 0.5000 | 0.5312 | +0.0312 |
| OTHER INCIDENT CAUSE | 0.2128 | 0.2222 | +0.0095 |
| INCORRECT OPERATION | 0.3750 | 0.4286 | +0.0536 |
