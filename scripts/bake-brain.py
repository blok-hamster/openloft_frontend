"""Bake the landing page's particle brain.

Original geometry, no third-party mesh: lobes are a smooth union of
ellipsoids. The grooves people recognise a brain by are drawn in by hand, and
the folds between them are grown by a short-range activation / long-range
inhibition pattern, so they run along the landmarks as real gyri do.

    python scripts/bake-brain.py [preview.png]

Writes public/brain/brain.bin, 12 bytes per particle, shuffled so that any
prefix of the file is an even, thinner brain (phones draw fewer):
    int16 x, y, z   position / 32767 * 1.25
    int8  nx, ny, nz
    uint8 fold      0 = floor of a sulcus, 255 = crown of a gyrus
    uint8 region    0 frontal, 1 parietal + occipital, 2 temporal,
                    3 cerebellum, 4 brainstem
    uint8 pad
Axes: +x right, +y up, +z front.
"""
import sys
import numpy as np
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

rng = np.random.default_rng(14)
N_CORTEX, N_CEREBELLUM, N_STEM = 34000, 5000, 800


def ell(p, c, r, tilt=0.0):
    q = p - np.array(c)
    if tilt:
        s, k = np.sin(tilt), np.cos(tilt)
        q = np.stack([q[:, 0], k * q[:, 1] - s * q[:, 2], s * q[:, 1] + k * q[:, 2]], 1)
    r = np.array(r)
    a = np.linalg.norm(q / r, axis=1)
    b = np.linalg.norm(q / r**2, axis=1) + 1e-9
    return a * (a - 1) / b


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def upper(p):
    d = ell(p, (0.29, 0.21, 0.42), (0.37, 0.41, 0.50))
    d = smin(d, ell(p, (0.32, 0.23, -0.12), (0.40, 0.52, 0.60)), 0.30)
    return smin(d, ell(p, (0.27, 0.04, -0.56), (0.33, 0.36, 0.44)), 0.30)


def temporal(p):
    d = ell(p, (0.45, -0.27, 0.25), (0.23, 0.20, 0.36), -0.10)
    return smin(d, ell(p, (0.43, -0.20, -0.18), (0.25, 0.21, 0.46), -0.22), 0.2)


# The main grooves, as (z, y) lines on the side view.
CENTRAL = [(-0.10, 0.75), (-0.02, 0.52), (0.09, 0.36), (0.12, 0.22), (0.20, 0.07)]
SYLVIAN = [(0.60, -0.17), (0.42, -0.09), (0.20, -0.03), (-0.05, 0.03), (-0.26, 0.11), (-0.36, 0.21)]
SULCI = [
    [(z + 0.19, y) for z, y in CENTRAL[:-1]],
    [(z - 0.18, y) for z, y in CENTRAL[:-1]],
    [(0.27, 0.50), (0.45, 0.47), (0.64, 0.36), (0.80, 0.20)],
    [(0.36, 0.24), (0.52, 0.25), (0.68, 0.15), (0.80, 0.00)],
    [(-0.27, 0.36), (-0.44, 0.42), (-0.62, 0.36), (-0.80, 0.22)],
    [(0.55, -0.30), (0.34, -0.23), (0.10, -0.18), (-0.15, -0.12), (-0.38, -0.03), (-0.50, 0.12)],
    [(0.45, -0.43), (0.20, -0.36), (-0.08, -0.31), (-0.35, -0.24), (-0.62, -0.17)],
    [(-0.64, 0.08), (-0.78, 0.03), (-0.93, 0.03)],
]


def groove(p, line, w):
    """1 along the line, falling to 0 over about w."""
    q, d = p[:, [2, 1]], np.full(len(p), 9.0)
    for a, b in zip(np.array(line)[:-1], np.array(line)[1:]):
        t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        d = np.minimum(d, np.linalg.norm(q - a - t[:, None] * (b - a), axis=1))
    return np.exp(-((d / w) ** 2)) * np.clip((p[:, 0] - 0.05) / 0.1, 0, 1)


def hemi(p):
    # A sharp cleft at the front of the temporal lobe, none where it joins behind.
    k = 0.03 + 0.25 * np.clip((-0.05 - p[:, 2]) / 0.4, 0, 1)
    d = smin(upper(p), temporal(p), k)
    return -smin(-d, p[:, 0] - 0.018, 0.05)      # flat medial wall


def cerebellum(p):
    q = np.abs(p * [1, 0, 0]) + p * [0, 1, 1]
    return ell(q, (0.21, -0.41, -0.60), (0.29, 0.19, 0.27))


def stem(p):
    t = np.clip((-0.25 - p[:, 1]) / 0.72, 0, 1)
    c = np.stack([0 * t, -0.25 - 0.72 * t, -0.20 - 0.17 * t], 1)
    return np.linalg.norm(p - c, axis=1) - (0.135 - 0.05 * t)


def grad(f, p, e=2e-3):
    g = np.stack([f(p + e * d) - f(p - e * d) for d in np.eye(3)], 1)
    return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)


def surface(f, n, lo, hi):
    """n evenly spread points on f = 0."""
    out, want = [], n * 5
    while sum(map(len, out)) < want:
        p = rng.uniform(lo, hi, (want * 3, 3))
        p = p[np.abs(f(p)) < 0.05]
        for _ in range(6):
            p = p - grad(f, p) * f(p)[:, None]
        out.append(p[np.abs(f(p)) < 1e-3])
    p = np.concatenate(out)[:want]
    # Thin by sample elimination, widest radius that still leaves n.
    a, b = 0.001, 0.2
    order = rng.permutation(len(p))
    p = p[order]
    tree = cKDTree(p)
    for _ in range(9):
        r = (a + b) / 2
        keep = np.ones(len(p), bool)
        nb = tree.query_ball_point(p, r)
        for i in range(len(p)):
            if keep[i]:
                j = np.array(nb[i])
                keep[j[j > i]] = False
        if keep.sum() >= n:
            a, best = r, keep
        else:
            b = r
    return p[best]


def smooth_matrix(p, s):
    t = cKDTree(p)
    m = t.sparse_distance_matrix(t, 2.6 * s, output_type="coo_matrix")
    w = np.exp(-(m.data**2) / (2 * s * s))
    m = csr_matrix((w, (m.row, m.col)), m.shape)
    m.setdiag(1)
    return csr_matrix(m.multiply(1 / np.asarray(m.sum(1))))


def folds(p, wave, pull):
    a, b = smooth_matrix(p, wave * 0.18), smooth_matrix(p, wave * 0.38)
    u = rng.normal(size=len(p))
    for _ in range(70):
        u = np.tanh(7 * (a @ u - b @ u) + 0.27 - pull)
    return a @ u


def normals(p, ref, k=14):
    _, i = cKDTree(p).query(p, k)
    q = p[i] - p[i].mean(1, keepdims=True)
    _, v = np.linalg.eigh(np.einsum("nki,nkj->nij", q, q))
    n = v[:, :, 0]
    return n * np.sign((n * ref).sum(1))[:, None]


parts = []
for side in (1, -1):
    p = surface(hemi, N_CORTEX // 2, (-0.05, -0.6, -1.1), (0.85, 0.85, 1.05))
    n = grad(hemi, p)
    # Hidden medial wall: never seen, so not worth particles.
    m = ~((p[:, 0] < 0.035) & (p[:, 1] < 0.42) & (np.abs(p[:, 2]) < 0.75))
    p, n = p[m], n[m]
    deep = np.maximum(groove(p, SYLVIAN, 0.024), groove(p, CENTRAL, 0.017))
    line = np.max([groove(p, l, 0.018) for l in SULCI], axis=0)
    u = folds(p, 0.15, 1.6 * np.maximum(deep, line))
    u = np.clip(u / np.quantile(np.abs(u), 0.97), -1, 1)
    u = np.maximum(-1, u - 1.6 * deep - 0.6 * line)
    fold = np.clip((u + 0.7) / 0.7, 0, 1)
    fold = fold * fold * (3 - 2 * fold)
    # Round crowns, narrow floors.
    depth = 0.075 * (1 - np.sqrt(fold)) + 0.03 * deep
    q = p - n * depth[:, None]
    nn = normals(q, n)
    c = np.array(CENTRAL[::-1])
    region = np.where(temporal(p) < upper(p), 2, np.where(p[:, 2] > np.interp(p[:, 1], c[:, 1], c[:, 0]), 0, 1))
    s = np.array([side, 1, 1])
    parts.append((q * s, nn * s, fold, region))

p = surface(cerebellum, N_CEREBELLUM, (-0.6, -0.7, -0.95), (0.6, -0.15, -0.25))
n = grad(cerebellum, p)
m = hemi(np.abs(p * [1, 0, 0]) + p * [0, 1, 1]) > 0
p, n = p[m], n[m]
wave = np.sin((p[:, 1] + 0.35 * (p[:, 2] + 0.6) ** 2 - 0.12 * np.abs(p[:, 0])) * 2 * np.pi / 0.052)
q = p - n * (0.012 * (1 - wave))[:, None]
parts.append((q, n, wave * 0.5 + 0.5, np.full(len(p), 3)))

p = surface(stem, N_STEM, (-0.2, -1.1, -0.6), (0.2, -0.15, 0.0))
n = grad(stem, p)
m = (hemi(np.abs(p * [1, 0, 0]) + p * [0, 1, 1]) > 0) & (cerebellum(p) > 0) & (p[:, 1] > -0.80)
parts.append((p[m], n[m], np.full(m.sum(), 0.6), np.full(m.sum(), 4)))

P, N, F, R = (np.concatenate(x) for x in zip(*parts))
o = rng.permutation(len(P))
P, N, F, R = P[o] * [1, 1.03, 0.93], N[o], F[o], R[o]


def view(yaw, pitch):
    c, s, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    return np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])


# Dots have no surface between them to hide what is behind. The page only ever
# turns the brain between these angles, so drop what none of them can see.
seen = np.zeros(len(P), bool)
for yaw in (0.9, 1.1, 1.3, 1.5, 1.65):
    a, b = P @ view(yaw, 0.12).T, N @ view(yaw, 0.12).T
    facing = np.where(b[:, 2] > 0.05)[0]
    near = cKDTree(a[facing, :2]).query_ball_point(a[:, :2], 0.022)
    front = np.array([a[facing[j], 2].max() if j else -9 for j in near])
    seen |= (b[:, 2] > -0.05) & (a[:, 2] > front - 0.12)
P, N, F, R = P[seen], N[seen], F[seen], R[seen]
rec = np.zeros(len(P), np.dtype([("p", "<i2", 3), ("n", "i1", 3), ("f", "u1"), ("r", "u1"), ("_", "u1")]))
rec["p"] = np.round(P / 1.25 * 32767)
rec["n"] = np.round(N * 127)
rec["f"] = np.round(F * 255)
rec["r"] = R
assert rec.itemsize == 12
rec.tofile("public/brain/brain.bin")
print(len(P), "particles", rec.nbytes, "bytes", P.min(0).round(2), P.max(0).round(2))

if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    S = 900
    im = Image.new("RGB", (S * 2, S), "#C8CCC8")
    d = ImageDraw.Draw(im)
    for col, (yaw, pitch) in enumerate([(1.38, 0.08), (1.12, 0.14)]):
        M = view(yaw, pitch)
        a, b = P @ M.T, N @ M.T
        L = np.array([-0.45, 0.7, 0.55]) / np.linalg.norm([0.45, 0.7, 0.55])
        lit = np.clip(b @ L * 0.6 + 0.4, 0, 1)
        # The same rule as the shader: bare grooves, smaller dots at the rim.
        ink = np.clip((F - 0.1) / 0.5, 0, 1) * (0.95 - 0.25 * lit) * (0.12 + 0.88 * np.clip(b[:, 2], 0, 1))
        for i in np.where((b[:, 2] > 0.02) & (ink > 0.02))[0]:
            t = 0.4 + 3.1 * ink[i]
            x, y = S * col + S / 2 + a[i, 0] * 430, S / 2 - a[i, 1] * 430 - 30
            d.ellipse([x - t, y - t, x + t, y + t], fill="#F47A4A")
    im.save(sys.argv[1])
