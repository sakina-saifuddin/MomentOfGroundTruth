# Frozen BERT vs. layer 12 unfrozen, repeated over seeds

Seeds: 42, 1, 7. Test set: 458 rows. Values are mean ± standard deviation over seeds;
precision and recall are macro averages over the 8 causes. Both versions share the same code, data,
cached layer-11 states, batch size, epochs and early stopping; only the trainable weights and the seed differ.

## experiment_a

| Model | Runs | Accuracy | Macro precision | Macro recall | Macro-F1 |
|---|---:|---:|---:|---:|---:|
| Frozen BERT (head only) | 3 | 0.5735 ± 0.0033 | 0.5490 ± 0.0086 | 0.5260 ± 0.0262 | 0.5236 ± 0.0137 |
| Layer 12 unfrozen + head | 3 | 0.6550 ± 0.0038 | 0.6225 ± 0.0127 | 0.5972 ± 0.0083 | 0.5989 ± 0.0088 |
| **Change (mean)** | | +0.0815 | +0.0736 | +0.0712 | +0.0753 |

Per seed, macro-F1 (test):

| Seed | Frozen | Layer 12 unfrozen | Change |
|---:|---:|---:|---:|
| 42 | 0.5084 | 0.5942 | +0.0858 |
| 1 | 0.5350 | 0.5935 | +0.0586 |
| 7 | 0.5275 | 0.6091 | +0.0816 |

## experiment_b

| Model | Runs | Accuracy | Macro precision | Macro recall | Macro-F1 |
|---|---:|---:|---:|---:|---:|
| Frozen BERT (head only) | 3 | 0.5771 ± 0.0120 | 0.5293 ± 0.0251 | 0.4924 ± 0.0202 | 0.5029 ± 0.0231 |
| Layer 12 unfrozen + head | 3 | 0.6718 ± 0.0124 | 0.6008 ± 0.0122 | 0.5892 ± 0.0124 | 0.5914 ± 0.0146 |
| **Change (mean)** | | +0.0946 | +0.0715 | +0.0969 | +0.0885 |

Per seed, macro-F1 (test):

| Seed | Frozen | Layer 12 unfrozen | Change |
|---:|---:|---:|---:|
| 42 | 0.5202 | 0.5844 | +0.0643 |
| 1 | 0.5120 | 0.6082 | +0.0962 |
| 7 | 0.4766 | 0.5815 | +0.1049 |
