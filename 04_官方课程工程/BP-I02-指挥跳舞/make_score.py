"""Original miniature dance arrangements for BP-I02. Render once with NumPy and ffmpeg."""

import json
import subprocess
import concurrent.futures
from pathlib import Path
import numpy as np

dst = Path(__file__).parent / "src" / "music"
dst.mkdir(exist_ok=True)
# Scale degrees. One four-symbol group accompanies one instruction (two pulses).
themes = [
    (60, "135- 865- 3212 5-3- 456- 531- 2325 1---", "14516451"),
    (62, "1515 38-5 6-42 53-- 31-3 56-8 7652 1---", "11654151"),
    (65, "3-51 6-54 3-12 5--- 2-42 5-76 5-32 1---", "14612451"),
    (60, "5-35 6-86 5-32 3-1- 4-64 5-35 2-52 1---", "14164151"),
    (64, "8653 2-31 5-65 3--- 1356 8-65 32-5 1---", "16451451"),
    (62, "1-23 565- 8-65 2-3- 4-54 32-1 2-75 8---", "15154651"),
    (60, "35-3 68-6 35-3 2-51 24-2 57-5 86-5 3---", "14162151"),
    (63, "1-35 6-46 5-32 15-3 46-4 3-15 2-57 8---", "14164151"),
    (62, "68-6 5-35 46-4 5--- 35-8 65-4 32-7 8---", "61451451"),
    (65, "1-5- 3-8- 2-6- 4-5- 6-86 53-1 25-7 8---", "11256451"),
    (64, "8-53 46-4 53-1 2-5- 36-8 53-5 24-7 8---", "14156151"),
    (60, "1358 6-54 3-56 8531 2468 7-52 35-6 8---", "14612551"),
]
sr = 32000
unit = [0, 2, 4, 5, 7, 9, 11, 12]


def render(pair):
    idx, (root, phrase, harmony) = pair
    rng = np.random.default_rng(97 + idx)
    beats = []
    for bar in range(16):
        track = np.zeros(int(sr * 0.8))

        def play(offset, duration, degree, octave, vol, kind):
            start = round(sr * offset)
            t = np.arange(min(round(sr * duration), len(track) - start)) / sr
            if len(t) < 2:
                return
            pitch = root + unit[(degree - 1) % 7] + 12 * ((degree - 1) // 7 + octave)
            a = 2 * np.pi * 440 * 2 ** ((pitch - 69) / 12) * t
            if kind == "bass":
                v = np.sin(a) + 0.28 * np.sin(2 * a) + 0.13 * np.sin(3 * a)
            elif kind == "bell":
                v = (
                    np.sin(a)
                    + 0.26 * np.sin(3 * a) * np.exp(-16 * t)
                    + 0.12 * np.sin(4.01 * a)
                )
            elif kind == "reed":
                v = (
                    np.sin(a + 0.15 * np.sin(34 * t))
                    + 0.23 * np.sin(2 * a)
                    + 0.1 * np.sin(3 * a)
                )
            elif kind == "marimba":
                v = np.sin(a) + 0.32 * np.sin(4 * a) * np.exp(-30 * t)
            elif kind == "guitar":
                v = (
                    np.sin(a)
                    + 0.44 * np.sin(2 * a) * np.exp(-15 * t)
                    + 0.18 * np.sin(3 * a)
                )
            elif kind == "kick":
                v = np.sin(2 * np.pi * (51 * t + 2.8 * (1 - np.exp(-42 * t))))
            elif kind == "rim":
                v = 0.55 * rng.normal(size=len(t)) + 0.5 * np.sin(2 * np.pi * 218 * t)
            else:
                v = np.diff(rng.normal(size=len(t) + 1))
            attack = 0.014 if kind == "reed" else 0.003
            decay = {
                "bass": 3.5,
                "bell": 6,
                "marimba": 8,
                "guitar": 9,
                "reed": 3,
                "kick": 17,
                "rim": 28,
                "hat": 55,
            }[kind]
            track[start : start + len(t)] += (
                v
                * vol
                * np.minimum(1, t / attack)
                * np.exp(-t * decay)
                * np.minimum(1, (t[-1] - t) / 0.032)
            )

        chord = int(harmony[bar % 8])
        end = bar % 8 == 7
        swing = 0.034 if idx in (2, 4, 8, 10) else 0
        for i in [0, 1]:
            at = 0.4 * i
            if end and i:
                continue
            play(
                at,
                0.34,
                chord if not i else chord + 4,
                -2,
                0.34 if not i else 0.24,
                "bass",
            )
            play(at, 0.20, 1, 0, 0.36 if not i else 0.2, "kick")
            if i:
                play(at, 0.13, 1, 0, 0.135, "rim")
            for k in [0, 1]:
                play(at + 0.2 * k + k * swing, 0.076, 1, 0, 0.033 + 0.009 * k, "hat")
            for j in [0, 2, 4]:
                play(
                    at + (0.02 if end else 0.19 + swing) + 0.004 * j,
                    0.28,
                    chord + j,
                    -1,
                    0.09,
                    "guitar",
                )
            if (idx >= 7 or bar >= 8) and i == 0:
                play(at + 0.3, 0.07, 1, 0, 0.05, "rim")
        melody = phrase.split()[bar % 8]
        lead = ["marimba", "bell", "reed", "guitar"][(idx + (bar // 8)) % 4]
        for step, c in enumerate(melody):
            if c == "-":
                continue
            hold = next((j for j in range(step + 1, 4) if melody[j] != "-"), 4) - step
            at = step * 0.2 + (swing if step % 2 else 0)
            play(at, hold * 0.19, int(c), 0, 0.315, lead)
            if bar >= 8 and step % 2 == 0:
                play(at + 0.01, 0.24, int(c), 1, 0.067, "bell")
            if idx % 3 == 0 and step == 0:
                play(0.102, 0.16, int(c), -1, 0.09, "marimba")
        beats.append(track)
    scale = 0.82 / max(abs(x).max() for x in beats)

    def encode(label, data):
        subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "s16le",
                "-ar",
                str(sr),
                "-ac",
                "1",
                "-i",
                "pipe:0",
                "-b:a",
                "80k",
                str(dst / (label + ".mp3")),
            ],
            input=(data * scale * 32767).astype("<i2").tobytes(),
            check=True,
        )

    tag = "dance%02d" % idx
    encode(tag, np.concatenate(beats))
    # First eight measures are used by the step clock. On short dances cadence at the last beat.
    count = counts[idx]
    for i in range(count):
        encode(tag + "b" + str(i + 1), beats[(15 if count>8 else 7) if i == count - 1 else i])
    return [tag + "b" + str(i + 1) for i in range(count)]


levels = json.loads((dst.parent / "levels.json").read_text())["levels"]
counts = {l["number"]: l["beats"] for l in levels}
counts.update({l["number"]: l["beats"] for l in json.loads((dst.parent / "festival.json").read_text())})
arrangements = dict(enumerate(themes, 1))
arrangements[13] = (62, "1535 6262 3757 8-53 2464 3686 5787 8---", "14561451")
arrangements[15] = (65, "8535 6523 4531 2356 8753 6853 2475 8---", "16451451")
arrangements[14] = (63, "1585 35-1 2-46 8531 641- 2585 3-25 8---", "14165451")
arrangements[16] = (65, "1385 5-38 6-56 3-51 1235 6-86 52-7 8---", "11564151")
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    tracks = [
        name for track in pool.map(render, arrangements.items()) for name in track
    ]
(dst / "bank.js").write_text(
    "// Generated by make_score.py\n"
    + "".join("import %s from './%s.mp3';\n" % (k, k) for k in tracks)
    + "export default {"
    + ", ".join(tracks)
    + "};\n"
)
print(len(tracks), "clips")
