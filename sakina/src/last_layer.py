"""Unfreeze the last BERT encoder layer (layer 12) under the linear head.

Professor's follow-up experiment: instead of training only the 768 -> 8 head on frozen BERT,
also train the encoder layer directly below it. Layers 1-11 (and the embeddings) stay frozen.

Speed-up that does not change the result: frozen layers run in eval mode (no dropout), so the
hidden states that leave layer 11 are the same every epoch. They are computed once with
``cache_layer11_states`` and stored on disk; training then runs only layer 12 + mean pooling +
the head on those stored states. ``check_equivalence`` confirms that layer 12 applied to the
stored states reproduces the full model's ``last_hidden_state``.
"""

from __future__ import annotations

import copy
from pathlib import Path

import numpy as np
import torch
from torch import nn
from transformers import BertModel, PreTrainedTokenizerBase
from transformers.masking_utils import create_bidirectional_mask


def _layer_mask(config, hidden: torch.Tensor, attention_mask: torch.Tensor):
    """Build the attention mask exactly as BertModel does for an encoder layer."""
    return create_bidirectional_mask(config=config, inputs_embeds=hidden, attention_mask=attention_mask)


class LastLayerClassifier(nn.Module):
    """BERT layer 12 + attention-masked mean pooling + linear head.

    ``train_layer=False`` keeps layer 12 frozen (and dropout off), which is exactly the frozen-BERT
    mean-pooling baseline: only the 6,152-parameter head learns.
    """

    def __init__(self, bert: BertModel, num_labels: int = 8, train_layer: bool = True) -> None:
        super().__init__()
        self.config = bert.config
        self.train_layer = train_layer
        self.layer = copy.deepcopy(bert.encoder.layer[-1])
        for parameter in self.layer.parameters():
            parameter.requires_grad = train_layer
        self.classifier = nn.Linear(int(bert.config.hidden_size), num_labels)

    def train(self, mode: bool = True) -> "LastLayerClassifier":
        super().train(mode)
        if not self.train_layer:
            self.layer.eval()
        return self

    def forward(self, hidden: torch.Tensor, attention_mask: torch.Tensor) -> torch.Tensor:
        """``hidden`` is the output of layer 11, shape (batch, tokens, 768)."""
        out = self.layer(hidden, attention_mask=_layer_mask(self.config, hidden, attention_mask))
        if isinstance(out, tuple):
            out = out[0]
        mask = attention_mask.unsqueeze(-1).to(out.dtype)
        pooled = (out * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1e-9)
        return self.classifier(pooled)

    def count_trainable_params(self) -> int:
        return sum(p.numel() for p in self.parameters() if p.requires_grad)


@torch.no_grad()
def cache_layer11_states(
    texts: list[str],
    tokenizer: PreTrainedTokenizerBase,
    bert: BertModel,
    out_dir: str | Path,
    max_length: int = 512,
    batch_size: int = 16,
) -> None:
    """Store layer-11 outputs for every real token of every text (float32, memory-mapped).

    Writes ``states.npy`` (all tokens concatenated) and ``offsets.npy`` (row i spans
    ``offsets[i]:offsets[i+1]``), in the order of ``texts``.
    """
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    bert.eval()
    device = next(bert.parameters()).device
    lengths = [
        len(ids)
        for ids in tokenizer(texts, max_length=max_length, truncation=True)["input_ids"]
    ]
    offsets = np.concatenate([[0], np.cumsum(lengths)]).astype(np.int64)
    states = np.lib.format.open_memmap(
        out_dir / "states.partial.npy", mode="w+", dtype=np.float32, shape=(int(offsets[-1]), 768)
    )
    order = np.argsort(lengths)
    for start in range(0, len(order), batch_size):
        idx = order[start : start + batch_size]
        enc = tokenizer(
            [texts[i] for i in idx],
            max_length=max_length,
            truncation=True,
            padding=True,
            return_tensors="pt",
        )
        out = bert(**enc.to(device), output_hidden_states=True, return_dict=True)
        layer11 = out.hidden_states[-2].float().cpu()  # input to the last encoder layer
        for row, i in enumerate(idx):
            states[offsets[i] : offsets[i + 1]] = layer11[row, : lengths[i]].numpy()
        done = min(start + batch_size, len(order))
        if done % (batch_size * 20) < batch_size or done == len(order):
            print(f"  cached {done}/{len(order)} narratives", flush=True)
    states.flush()
    del states
    np.save(out_dir / "offsets.npy", offsets)
    (out_dir / "states.partial.npy").replace(out_dir / "states.npy")


class CachedStates:
    """Read-only view of a cache written by ``cache_layer11_states``."""

    def __init__(self, cache_dir: str | Path) -> None:
        cache_dir = Path(cache_dir)
        self.states = np.load(cache_dir / "states.npy", mmap_mode="r")
        self.offsets = np.load(cache_dir / "offsets.npy")

    def batch(self, rows: list[int] | np.ndarray) -> tuple[torch.Tensor, torch.Tensor]:
        """Pad the selected rows to the longest one; return (hidden, attention_mask)."""
        lengths = [int(self.offsets[r + 1] - self.offsets[r]) for r in rows]
        longest = max(lengths)
        hidden = torch.zeros(len(rows), longest, 768)
        mask = torch.zeros(len(rows), longest, dtype=torch.long)
        for k, (r, n) in enumerate(zip(rows, lengths)):
            hidden[k, :n] = torch.from_numpy(np.array(self.states[self.offsets[r] : self.offsets[r + 1]]))
            mask[k, :n] = 1
        return hidden, mask


@torch.no_grad()
def check_equivalence(texts: list[str], tokenizer, bert: BertModel, max_length: int = 512) -> float:
    """Max abs difference between full-BERT output and layer 12 run on layer-11 states."""
    bert.eval()
    enc = tokenizer(texts, max_length=max_length, truncation=True, padding="max_length", return_tensors="pt")
    out = bert(**enc, output_hidden_states=True, return_dict=True)
    layer = bert.encoder.layer[-1]
    mask = enc["attention_mask"]
    re_run = layer(out.hidden_states[-2], attention_mask=_layer_mask(bert.config, out.hidden_states[-2], mask))
    if isinstance(re_run, tuple):
        re_run = re_run[0]
    real = mask.bool()
    return float((re_run[real] - out.last_hidden_state[real]).abs().max())
