"""Score a counting generator on the same lines, then operate on the networks.

    python3 analyze.py run_s*_wd2.pt      (after train.py)
"""
import math
import sys
from collections import Counter, defaultdict
import torch
from train import LINES, P, Net, right, start


def counting(shown, held):
    """Recall what followed "a b". For a new pair, back off to what usually followed b."""
    pair, single = {}, defaultdict(Counter)
    for a, b, c in LINES[shown].tolist():
        pair[a, b] = c
        single[b][c] += 1
    guess = lambda a, b: pair.get((a, b), single[b].most_common(1)[0][0])
    return [sum(guess(a, b) == c for a, b, c in LINES[i].tolist()) / len(i) for i in (shown, held)]


def wave(k):
    """The two coordinates of a hand that moves k minutes per minute."""
    t = 2 * math.pi * k * torch.arange(P) / P
    return torch.stack([t.cos(), t.sin()])


def part(E, k):
    """The piece of the (centred) number table that follows wave k."""
    return wave(k).T @ (wave(k) @ E) / (P if k == P // 2 else P / 2)


for f in sys.argv[1:]:
    run = torch.load(f)
    _, shown, held = start(run['seed'])
    net = Net()
    net.load_state_dict(run['net'])
    mean = net.tok.weight.detach().mean(0)
    E = net.tok.weight.detach() - mean
    share = {k: (part(E, k).norm()**2 / E.norm()**2).item() for k in range(1, P // 2 + 1)}
    top = sorted(share, key=share.get, reverse=True)[:5]
    five = sum(part(E, k) for k in top)
    score = lambda numbers=None: 100 * right(net, held, numbers).mean().item()
    print(f, 'counting: shown %.0f%%, held out %.0f%%' % tuple(100 * v for v in counting(shown, held)))
    print('  waves', [(k, round(share[k], 3)) for k in top], 'together %.3f' % sum(share[k] for k in top))
    print('  held out: intact %.1f%%  only those five %.1f%%  everything else %.1f%%'
          % (score(), score(mean + five), score(mean + E - five)))
