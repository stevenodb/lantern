# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "fmod-toolkit"]
# ///
"""Turns the originals in art/ into the web files in public/assets/. Needs ffmpeg.

    uv run util/build_assets.py
"""
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from fmod_toolkit import raw_to_wav
from PIL import Image

root = Path(__file__).resolve().parent.parent  # the project folder
web = root / "public"  # what gets served
art, out = root / "art", web / "assets"

# night role -> also the name of its picture
ROLES = ["sentinel", "alphawolf", "mysticwolf", "seer", "appseer", "pi", "robber", "witch",
         "troublemaker", "vidiot", "drunk", "insomniac", "revealer", "curator"]
LATE = ["insomniac", "revealer", "curator"]  # the Doppelgänger's own turns at the end
IMAGES = ROLES + ["doppelganger", "werewolf", "minion", "mason", "dreamwolf", "hunter", "tanner",
                  "villager", "bodyguard", "wiggle"]

VOICE = [f"{p}{r}_wake" for r in ROLES for p in ("", "expert_")] + [f"{r}_close" for r in ROLES]
VOICE += [f"{p}doppelganger_{r}" for r in LATE for p in ("", "expert_")]
VOICE += """doppelganger_wake expert_doppelganger_wake doppelganger_verb_wake doppelganger_close
    doppelganger_minion doppelganger_ww_thumb werewolf_wake expert_werewolf_wake
    werewolf_dreamwolf_wake werewolf_lonewolf_option werewolf_dreamwolf_thumb werewolf_close
    minion_wake minion_thumb minion_close mason_wake expert_mason_wake mason_close
    everyone_close everyone_wiggle everyone_wake everyone_timeisup_321vote
    timer_1min timer_30sec random_7""".split()


def mp3(src, dst, *opts):
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-ac", "1", *opts, str(dst)], check=True)


def source(name):
    # en_male_<name>_<number>.ogg
    found = [p for p in (art / "audio").glob(f"en_male_{name}_*.ogg")
             if p.stem.removeprefix(f"en_male_{name}_").isdigit()]
    if len(found) != 1:
        raise SystemExit(f"Expected one recording for {name!r}, found {len(found)}")
    return found[0]


# check the originals are there before throwing away the current assets/
if not (art / "images").is_dir() or not (art / "audio" / "background").is_dir():
    raise SystemExit(f"Originals not found in {art} (copy the original artwork and recordings there first)")
for name in VOICE:
    source(name)

shutil.rmtree(out, ignore_errors=True)

for name in VOICE:
    mp3(source(name), out / "voice" / f"{name}.mp3", "-b:a", "64k")

mp3(art / "audio" / "sfx_tap_106.ogg", out / "tap.mp3", "-b:a", "64k")

with tempfile.TemporaryDirectory() as tmp:
    for bank in sorted((art / "audio" / "background").glob("*.fsb")):  # FMOD sound banks
        name = bank.stem.removeprefix("background_")
        (wav,) = raw_to_wav(bank.read_bytes(), name, 1, 22050, False).values()
        (Path(tmp) / "bg.wav").write_bytes(wav)
        mp3(Path(tmp) / "bg.wav", out / "bg" / f"{name}.mp3",
            "-af", "loudnorm=I=-18:TP=-2", "-ar", "22050", "-b:a", "48k")

(out / "roles").mkdir()
for name in IMAGES:
    im = Image.open(art / "images" / f"{name}.png").convert("RGBA")
    im.resize((320, 320), Image.LANCZOS).save(out / "roles" / f"{name}.webp", quality=85)

# the service worker reads this to keep everything available offline
files = sorted(p.relative_to(web).as_posix() for p in out.rglob("*") if p.is_file() and not p.name.startswith("."))
(out / "list.json").write_text(json.dumps(files))
print(f"{len(files)} files, {sum((web / f).stat().st_size for f in files) / 1e6:.1f} MB")
