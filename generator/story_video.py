#!/usr/bin/env python3
"""
Story-Videos (gezeichnete Kino-Szenen, Wort-Untertitel, eigene Soundeffekte und Musik).

  python3 generator/story_video.py skripte/stories/27_fell_from_the_sky.json            # ganzes Video
  python3 generator/story_video.py skripte/stories/27_fell_from_the_sky.json --stills 1,5 /tmp/bild  # nur Testbilder
  python3 generator/story_video.py skripte/stories/27_fell_from_the_sky.json --audio  # nur Ton neu mischen

Mit Sprecher: in der JSON "voice" (Audiodatei) und "words" ([[start, ende], ...] je Wort) eintragen.
Ohne "words" werden die Wortzeiten geschätzt.
"""
import json, os, re, subprocess, sys, tempfile, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, "generator", "story")
SR, FPS = 48000, 30


def timing(cfg):
    lines, t, k = [], 0.25, 0
    for ln in cfg["lines"]:
        ws = []
        for raw in ln.split():
            txt = raw.replace("*", "")
            if cfg.get("words"):
                s, e = cfg["words"][k]
            else:
                syl = max(1, len(re.findall(r"[aeiouy]+", re.sub(r"e\b", "", txt.lower()))))
                if txt.startswith("1971"):
                    syl = 5
                s, e = t, t + 0.095 + 0.125 * syl
                t = e + (0.38 if txt[-1] in ".:" else 0.16 if txt[-1] == "," else 0.02)
            ws.append({"t": txt, "hl": "*" in raw, "s": round(s, 3), "e": round(e, 3)})
            k += 1
        t += 0.12
        lines.append({"s": ws[0]["s"], "e": ws[-1]["e"], "words": ws})
    return {"lines": lines, "dur": round(lines[-1]["e"] + 2.0, 2), "watermark": cfg.get("watermark", "")}


# ---------- Klang ----------
def band(n, lo, hi, seed, tilt=0.0):
    r = np.random.default_rng(seed)
    f = np.fft.rfftfreq(n, 1 / SR)
    X = np.fft.rfft(r.standard_normal(n))
    g = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4) * np.maximum(f, 20) ** -tilt
    x = np.fft.irfft(X * g, n)
    return x / (np.abs(x).max() + 1e-9)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)


class Mix:
    def __init__(self, dur):
        self.n = int(dur * SR)
        self.b = np.zeros((self.n, 2))

    def add(self, x, t, g=1.0, pan=0.0):
        i = int(t * SR)
        if i < 0:
            x, i = x[-i:], 0
        x = x[: max(0, self.n - i)]
        self.b[i:i + len(x)] += x[:, None] * g * np.array([min(1, 1 - pan), min(1, 1 + pan)])

    def bed(self, a, b, lo, hi, g, seed, fade=0.25, wob=0.3, tilt=0.0):
        n = int((b - a + fade) * SR)
        t = np.arange(n) / SR
        e = np.clip(np.minimum(t / fade, (n / SR - t) / fade), 0, 1)
        for ch in (0, 1):
            x = band(n, lo, hi, seed + ch, tilt) * e * (1 + wob * np.sin(2 * np.pi * 0.37 * t + ch))
            self.add(x, a, g, -1 if ch == 0 else 1)


def thunder(seed, d=1.4):
    n = int(3.5 * SR)
    return np.tanh(3 * (band(n, 30, 160, seed, .3) * env(n, .02, d) + .5 * band(n, 300, 3500, seed + 1) * env(n, .003, .12)))


def boom(f=46, d=.7):
    n = int(2.5 * SR)
    t = np.arange(n) / SR
    return np.tanh(2 * np.sin(2 * np.pi * (f * t + 9 * (1 - np.exp(-t * 14)))) * env(n, .004, d))


def whoosh(seed, d=.55):
    n = int(d * SR)
    return band(n, 400, 5000, seed) * np.sin(np.pi * np.linspace(0, 1, n)) ** 3


def riser(d, seed):
    n = int(d * SR)
    u = np.linspace(0, 1, n)
    return band(n, 500, 7000, seed) * u ** 3 * .6 + np.sin(2 * np.pi * np.cumsum(90 + 420 * u ** 2) / SR) * u ** 3 * .3


def note(m, d, kind="pad"):
    f = 440 * 2 ** ((m - 69) / 12)
    n = int((d + (1.2 if kind == "pad" else 2.5)) * SR)
    t = np.arange(n) / SR
    if kind == "piano":
        return sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) * t) * np.exp(-t * (1.0 + .8 * h)) / h ** 1.5 for h in range(1, 7)) * np.minimum(1, t / .005)
    e = np.minimum(1, t / .8) * np.clip((n / SR - t) / 1.2, 0, 1)
    return sum(np.sin(2 * np.pi * f * (1 + dt) * h * t + h) / h ** 1.8 for dt in (-.003, 0, .003) for h in range(1, 5)) / 3 * e


def reverb(x, sec=2.0, wet=.3):
    n = int(sec * SR)
    out = x.copy()
    for ch in (0, 1):
        ir = band(n, 200, 5000, 900 + ch) * np.exp(-np.arange(n) / SR * 3.2)
        ir /= np.sqrt((ir ** 2).sum())
        m = len(x) + n
        out[:, ch] += wet * np.fft.irfft(np.fft.rfft(x[:, ch], m) * np.fft.rfft(ir, m), m)[:len(x)]
    return out


def soundtrack(T):
    """Effekte und Musik für die Juliane-Story, an die Wortzeiten gekoppelt."""
    w = lambda l, i: T["lines"][l]["words"][i]["s"]
    S = [0] + [l["s"] - .12 for l in T["lines"][1:]] + [T["dur"]]
    fx, mu = Mix(T["dur"]), Mix(T["dur"])
    cut, hit, brk = w(1, 4) - .08, w(1, 10), w(2, 2) - .12
    # Sturm, Flugzeug, Sturz
    fx.bed(0, S[1], 250, 1800, .33, 1); fx.add(thunder(10), .03, .85, -.3); fx.add(thunder(12), 1.7, .4, .4); fx.add(boom(), w(0, 13), .7)
    fx.bed(S[1], cut, 60, 260, .22, 3, .1); fx.bed(cut, brk, 60, 420, .4, 5, .1); fx.bed(S[1], S[3], 2500, 9000, .07, 7)
    t = np.arange(int((brk - S[1]) * SR)) / SR
    fx.add(np.sin(2 * np.pi * 68 * t) * (.6 + .4 * np.sin(2 * np.pi * 9 * t)) * np.minimum(1, t * 4), S[1], .1)
    fx.add(thunder(14), cut + .7, .3, .5); fx.add(thunder(16, 2), hit, 1.0); fx.add(boom(55), hit, .6)
    fx.add(thunder(18, 1.6), brk, 1.0); fx.add(boom(38, 1.1), brk, .9)
    n = SR * 2
    fx.add(sum(np.sin(2 * np.pi * f * np.arange(n) / SR * (1 - .04 * np.arange(n) / n)) for f in (311, 463, 787, 1213)) * band(n, 1, 40, 20) * env(n, .02, .5), brk, .18)
    fx.bed(S[3], S[4] - .25, 350, 3200, .4, 22, .15, .5)
    fx.add(riser(S[4] - .3 - S[3], 24), S[3], .55); fx.add(boom(36, .9), S[4] - .28, 1.0); fx.add(band(SR, 800, 6000, 25) * env(SR, .005, .16), S[4] - .3, .5)
    # Dschungel: Grillen, Vögel, Wasser
    ja, jb = S[4] + .5, S[8]
    n = int((jb - ja) * SR); t = np.arange(n) / SR; e = np.clip(np.minimum(t / 1.2, (n / SR - t) / .6), 0, 1)
    fx.add(np.sin(2 * np.pi * 4300 * t) * np.maximum(0, np.sin(2 * np.pi * 17 * t)) ** 2 * (.5 + .5 * np.sin(2 * np.pi * .7 * t)) * e, ja, .018, -.5)
    fx.add(np.sin(2 * np.pi * 5100 * t) * np.maximum(0, np.sin(2 * np.pi * 23 * t)) ** 2 * (.5 + .5 * np.sin(2 * np.pi * .5 * t + 2)) * e, ja, .014, .5)
    fx.bed(ja, jb, 200, 1200, .05, 30)
    r = np.random.default_rng(4); q = ja + .6
    while q < jb - .5:
        f0, n = r.uniform(1500, 2900), int(.16 * SR)
        for j in range(r.integers(2, 5)):
            u = np.linspace(0, 1, n)
            fx.add(np.sin(2 * np.pi * np.cumsum(f0 * (1 + .25 * np.sin(np.pi * u))) / SR) * np.sin(np.pi * u), q + j * .2, .035, r.uniform(-.8, .8))
        q += r.uniform(.9, 2.2)
    fx.bed(w(5, 9), S[8] - .2, 500, 3500, .11, 33, .6, .4)
    fx.bed(w(6, 3) - .1, w(6, 6) - .1, 300, 2500, .2, 35, .15, .8)
    q = S[6] + .1
    while q < w(6, 9) - .15:   # Schritte im Wasser
        n = int(.22 * SR); fx.add(band(n, 500, 4500, int(q * 100)) * env(n, .015, .05), q, .16, .2 * np.sin(q * 9)); q += .33
    for i in range(4):          # Herzschlag beim Aufwachen
        for o, g in ((0, .6), (.2, .4)):
            fx.add(boom(50, .08), S[4] - .1 + i * .85 + o, g)
    for x in (cut, w(4, 4) - .1, w(4, 6) - .1, S[5], S[6], w(6, 3) - .1, w(6, 6) - .1, w(6, 9) - .1, S[7]):
        fx.add(whoosh(int(x * 50)), x - .3, .22)
    fx.add(boom(44, 1.0), w(8, 5) - .05, .75)
    # Musik: düsteres a-Moll, ab dem Fluss heller (F-Dur / C-Dur)
    prog = [(0, S[3], (33, 45, 52, 57), .5), (S[3], S[4] - .3, (32, 44, 51, 56), .55), (S[4] + .3, S[5], (33, 45, 52, 60), .34),
            (S[5], w(5, 11), (29, 41, 53, 60, 64), .42), (w(5, 11), S[6], (36, 48, 55, 64), .45), (S[6], w(6, 6), (33, 45, 57, 60, 64), .45),
            (w(6, 6), S[7], (29, 41, 57, 60, 65), .45), (S[7], w(7, 9), (31, 43, 55, 59, 62), .48), (w(7, 9), S[8], (36, 48, 60, 64, 67), .55), (S[8], T["dur"], (33, 45, 57, 60, 64), .5)]
    for a, b, ms, g in prog:
        for i, m in enumerate(ms):
            mu.add(note(m, b - a), a, g * .16, (i - 2) * .2)
    q = S[1]                    # Puls im Sturm
    while q < S[4] - .5:
        n = int(.3 * SR); mu.add(np.sin(2 * np.pi * 55 * np.arange(n) / SR) * env(n, .005, .09), q, .4); q += .25
    seq, q, i = (69, 72, 76, 81, 79, 76, 72, 76), S[5], 0
    while q < T["dur"] - 1.6:   # Klavier trägt die Hoffnung
        mu.add(note(seq[i % 8] - (0 if i % 16 < 8 else 5), .4, "piano"), q, .085 + .05 * (q > w(7, 9)), .3 * np.sin(i)); q += .42; i += 1
    return fx.b + reverb(mu.b, 2.4, .5)


def pcm(cmd):
    raw = subprocess.run(["ffmpeg", "-v", "error"] + cmd + ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").astype(float)


def mix_voice(T, bed, voice, loud=(), gap=13.0, gap_loud=8.0):
    """Stimme säubern und das Klangbett wortgenau darunter halten.
    gap = Mindestabstand in dB während der Wörter, gap_loud = an Effektstellen (Donner), zwischen den Wörtern volle Lautstärke."""
    v = pcm(["-i", voice, "-af", "highpass=f=80,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2.5,equalizer=f=9000:t=h:w=4000:g=1.5,"
             "acompressor=threshold=-20dB:ratio=3:attack=6:release=110:makeup=2"])
    n = len(bed)
    v = np.pad(v, (0, max(0, n - len(v))))[:n]
    words = [(w["s"], w["e"], gap_loud if (i, j) in loud else gap) for i, l in enumerate(T["lines"]) for j, w in enumerate(l["words"])]
    mask = np.zeros(n, bool)
    for a, b, _ in words:
        mask[int(a * SR):int(b * SR)] = True
    lv = 20 * np.log10(np.sqrt((v[mask] ** 2).mean()))
    hop = SR // 50
    m = n // hop + 1
    p = np.pad((bed ** 2).mean(1), (0, m * hop - n)).reshape(m, hop).mean(1)
    lb = 10 * np.log10(np.convolve(p, np.ones(5) / 5, "same") + 1e-9)
    g = np.full(m, 0.0)
    for (_, e, _), (st, _, _) in zip(words, words[1:]):    # kurze Pausen: Musik kommt nur wenig hoch
        if st - e < .45:
            i, j = int(e * 50), int(st * 50) + 1
            g[i:j] = np.minimum(g[i:j], lv - 9 - lb[i:j])
    for a, b, d in words:           # 80 ms vor bis 60 ms nach jedem Wort absenken
        i, j = max(0, int((a - .08) * 50)), int((b + .06) * 50) + 1
        g[i:j] = np.minimum(g[i:j], lv - d - lb[i:j])
    g = np.convolve(np.pad(np.array([g[max(0, i - 2):i + 3].min() for i in range(m)]), 2, "edge"), np.ones(5) / 5, "valid")
    gain = 10 ** (np.interp(np.arange(n), np.arange(m) * hop + hop / 2, g) / 20)
    return v[:, None] + bed * gain[:, None], v, bed * gain[:, None]


# Wörter, auf denen ein Effekt knallen darf: (Zeile, Wort)
LOUD = {(1, 10), (1, 11), (2, 2)}


def main():
    path = sys.argv[1]
    cfg = json.load(open(path, encoding="utf-8"))
    name = os.path.splitext(os.path.basename(path))[0]
    T, js, R = timing(cfg), cfg["scenes_js"], os.path.join(HERE, "render.js")
    out = os.path.join(ROOT, "videos", name)
    tmp = tempfile.mkdtemp()
    tj = os.path.join(tmp, "t.json"); json.dump(T, open(tj, "w"))
    print("Dauer", T["dur"], "s | Zeilen:", [l["s"] for l in T["lines"]])
    if "--stills" in sys.argv:
        i = sys.argv.index("--stills")
        subprocess.run(["node", R, tj, js, "still", sys.argv[i + 1], sys.argv[i + 2]], check=True); return
    N, k = int(T["dur"] * FPS), os.cpu_count() or 2
    cuts = [N * i // k for i in range(k + 1)]
    only_audio = "--audio" in sys.argv    # nur den Ton neu mischen, Bild bleibt
    ps = [] if only_audio else [subprocess.Popen(["node", R, tj, js, str(cuts[i]), str(cuts[i + 1]), f"{tmp}/{i}.mp4"]) for i in range(k)]
    if any([p.wait() for p in ps]):
        sys.exit("Rendern fehlgeschlagen")
    open(f"{tmp}/l.txt", "w").write("".join(f"file '{tmp}/{i}.mp4'\n" for i in range(k)))
    x = soundtrack(T)
    x = np.tanh(x / np.abs(x).max() * 1.5) * .8
    if cfg.get("voice"):
        x = mix_voice(T, x * .7, os.path.join(ROOT, cfg["voice"]), LOUD)[0]
        x *= .95 / np.abs(x).max()
    with wave.open(f"{tmp}/bed.wav", "wb") as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype("<i2").tobytes())
    v = ["-f", "concat", "-safe", "0", "-i", f"{tmp}/l.txt"]
    enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "22", "-maxrate", "9M", "-bufsize", "18M", "-pix_fmt", "yuv420p"]
    if only_audio:
        os.replace(out + ".mp4", f"{tmp}/old.mp4")
        v, enc = ["-i", f"{tmp}/old.mp4"], ["-c:v", "copy"]
    subprocess.run(["ffmpeg", "-v", "error", "-y"] + v + ["-i", f"{tmp}/bed.wav", "-map", "0:v", "-map", "1:a"] + enc +
                   ["-af", f"loudnorm=I={-14 if cfg.get('voice') else -17}:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-t", str(N / FPS), "-movflags", "+faststart", out + ".mp4"], check=True)
    if only_audio:
        return
    subprocess.run(["node", R, tj, js, "still", "0.12", out + "_cover", "cover"], check=True)
    open(out + "_caption.txt", "w", encoding="utf-8").write(cfg["caption"] + "\n")
    print("Fertig:", out + ".mp4")


if __name__ == "__main__":
    main()
