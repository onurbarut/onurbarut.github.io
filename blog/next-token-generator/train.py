"""A tiny next-token generator that reads minutes on a clock.

Each line of text is three tokens, "a b c", where c = (a + b) mod 60.
The loss is ordinary next-token cross-entropy at both positions: b given a
(unpredictable by construction) and c given a and b. Nothing mentions addition.

    pip install torch
    python3 train.py --seed 1                    # writes run_s1_wd2.pt
    python3 train.py --seed 1 --weight-decay 0   # the control
"""
import argparse
import torch
import torch.nn as nn
import torch.nn.functional as F

P, D, H = 60, 64, 4          # vocabulary, width, attention heads
a, b = (t.flatten() for t in torch.meshgrid(torch.arange(P), torch.arange(P), indexing='ij'))
LINES = torch.stack([a, b, (a + b) % P], 1)


class Net(nn.Module):
    """One transformer block: attention, then a small MLP."""
    def __init__(self):
        super().__init__()
        self.tok = nn.Embedding(P, D)
        self.pos = nn.Parameter(torch.randn(2, D) / D**.5)
        nn.init.normal_(self.tok.weight, std=1 / D**.5)
        self.qkv = nn.Linear(D, 3 * D, bias=False)
        self.out = nn.Linear(D, D, bias=False)
        self.up, self.down = nn.Linear(D, 4 * D), nn.Linear(4 * D, D)
        self.head = nn.Linear(D, P, bias=False)
        self.register_buffer('mask', torch.triu(torch.full((2, 2), float('-inf')), 1))

    def forward(self, x, numbers=None):
        h = (self.tok.weight if numbers is None else numbers)[x] + self.pos
        n, t, _ = h.shape
        q, k, v = self.qkv(h).view(n, t, 3, H, D // H).permute(2, 0, 3, 1, 4)
        w = (q @ k.transpose(-1, -2) / (D // H)**.5 + self.mask).softmax(-1)
        h = h + self.out((w @ v).transpose(1, 2).reshape(n, t, D))
        return self.head(h + self.down(F.relu(self.up(h))))


def start(seed, fraction=0.6):
    """Return the untrained network plus the indices of shown and held-out lines."""
    torch.manual_seed(seed)
    order = torch.randperm(P * P)
    cut = int(fraction * P * P)
    return Net(), order[:cut], order[cut:]


def right(net, idx, numbers=None):
    with torch.no_grad():
        return (net(LINES[idx, :2], numbers)[:, 1].argmax(-1) == LINES[idx, 2]).float()


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--seed', type=int, default=1)
    p.add_argument('--weight-decay', type=float, default=2)
    p.add_argument('--steps', type=int, default=3000)
    args = p.parse_args()
    torch.set_num_threads(1)

    net, shown, held = start(args.seed)
    seen = torch.zeros(P, P, dtype=torch.bool)
    seen[a[shown], b[shown]] = True
    strict = ~seen[b[held], a[held]]      # the swapped line "b a c" was held out too
    opt = torch.optim.AdamW(net.parameters(), lr=3e-3, weight_decay=args.weight_decay, betas=(.9, .98))
    x, y = LINES[shown, :2], LINES[shown, 1:]
    log = []
    for step in range(args.steps + 1):
        if step % 100 == 0:
            r = right(net, held)
            log.append((step, right(net, shown).mean().item(), r.mean().item(), r[strict].mean().item()))
            print('step %d  shown %.4f  held out %.4f  held out both ways round %.4f' % log[-1], flush=True)
        if step == args.steps:
            break
        loss = F.cross_entropy(net(x).reshape(-1, P), y.reshape(-1))
        opt.zero_grad(); loss.backward(); opt.step()
    torch.save(dict(net=net.state_dict(), seed=args.seed, log=log), f'run_s{args.seed}_wd{args.weight_decay:g}.pt')
