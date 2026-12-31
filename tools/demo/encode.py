# Crop each move's rendered frames to the figure, then encode a looping mp4 and a still jpg.
import glob
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageChops

F, OUT = sys.argv[1], sys.argv[2]
BG = (0xee, 0xf6, 0xf0)
MOVES = {"march": (["f_march"], 6), "raise": (["f_raise"], 0), "squat": (["f_sq1", "f_sq2"], 53),
         "punch": (["f_punch"], 10), "step": (["f_st1", "f_st2"], 10), "jacks": (["f_jk1", "f_jk2"], 0),
         "bend": (["f_bend"], 18), "hinge": (["f_bow"], 31), "stand": (["f_bow"], 0),
         "press": (["f_press"], 28), "hamcurl": (["f_hamcurl"], 13), "open": (["f_open"], 33), "lunge": (["f_lunge"], 20), "balance": (["f_balance"], 24),
         "uppercut": (["f_uppercut"], 12), "cross": (["f_cross"], 14), "sumo": (["f_sumo"], 30), "abduct": (["f_abduct"], 14),
         "calf": (["f_calf"], 24), "circles": (["f_circles"], 14), "twist": (["f_twist"], 16), "kickback": (["f_kickback"], 14),
         "wallangel": (["f_wallangel"], 32), "kneeext": (["f_kneeext"], 15), "highreach": (["f_highreach"], 14),
         "shrug": (["f_shrug"], 26), "tandem": (["f_tandem"], 20), "chairmarch": (["f_chairmarch"], 12), "widesqueeze": (["f_widesqueeze"], 28)}
only = set(sys.argv[3:])
for mid, (dirs, key) in MOVES.items():
    if only and mid not in only:
        continue
    fs = [f for d in dirs for f in sorted(glob.glob(f"{F}/{d}/*.png"))]
    box = None
    for f in fs[::3]:
        im = Image.open(f).convert("RGB")
        b = ImageChops.difference(im, Image.new("RGB", im.size, BG)).point(lambda v: 255 if v > 18 else 0).getbbox()
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    W = Image.open(fs[0]).size[0]
    side = min(W, int(max(box[2] - box[0], box[3] - box[1]) * 1.12))
    cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
    x0, y0 = max(0, min(W - side, cx - side // 2)), max(0, min(W - side, cy - side // 2))
    with tempfile.TemporaryDirectory() as t:
        for i, f in enumerate(fs):
            os.symlink(os.path.abspath(f), f"{t}/{i:05d}.png")
        crop = f"crop={side}:{side}:{x0}:{y0},scale=720:720:flags=lanczos"
        subprocess.run(["nice", "ffmpeg", "-y", "-v", "error", "-threads", "2", "-framerate", "24", "-i", f"{t}/%05d.png",
                        "-vf", crop + ",format=yuv420p", "-c:v", "libx264", "-crf", "27", "-preset", "slow",
                        "-movflags", "+faststart", "-an", f"{OUT}/{mid}.mp4"], check=True)
        Image.open(fs[key]).convert("RGB").crop((x0, y0, x0 + side, y0 + side)).resize((320, 320), Image.LANCZOS).save(f"{OUT}/{mid}.jpg", quality=86)
    print(mid, len(fs), "frames", side, "px crop", os.path.getsize(f"{OUT}/{mid}.mp4") // 1024, "KB")
