# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["unitypy~=1.25.4", "fmod-toolkit~=0.1.3", "pillow"]
# ///
"""Makes the web files in public/assets/ from the One Night app for the Mac. Needs ffmpeg.

    uv run util/build_assets.py ~/Downloads/"One Night.app"
"""
import argparse
import json
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import UnityPy
from fmod_toolkit import raw_to_wav
from PIL import Image
from UnityPy.helpers.ResourceReader import get_resource_data

ASSETS = Path(__file__).resolve().parent.parent / "public" / "assets"

# The app only numbers its pictures: these are SpriteSheet1_0, SpriteSheet1_1 and so on.
PICTURE_SHEET = "SpriteSheet1"
PICTURES = """sentinel doppelganger werewolf alphawolf mysticwolf minion mason seer appseer pi robber witch
    troublemaker vidiot drunk insomniac revealer curator villager hunter tanner dreamwolf bodyguard wiggle""".split()

ROLES_WITH_A_TURN = """sentinel alphawolf mysticwolf seer appseer pi robber witch troublemaker vidiot drunk
    insomniac revealer curator""".split()
ROLES_REPEATED_BY_DOPPELGANGER = ["insomniac", "revealer", "curator"]
OTHER_RECORDINGS = """doppelganger_wake expert_doppelganger_wake doppelganger_verb_wake doppelganger_close
    doppelganger_minion doppelganger_ww_thumb werewolf_wake expert_werewolf_wake
    werewolf_dreamwolf_wake werewolf_lonewolf_option werewolf_dreamwolf_thumb werewolf_close
    minion_wake minion_thumb minion_close mason_wake expert_mason_wake mason_close
    everyone_close everyone_wiggle everyone_wake everyone_timeisup_321vote
    timer_1min timer_30sec random_7""".split()
BACKGROUNDS = "cards crickets disco dramatic fantasy horror pop rock spaghetti tense upbeat wolves".split()

SPEECH = ["-b:a", "64k"]
BACKGROUND = ["-af", "loudnorm=I=-18:TP=-2", "-ar", "22050", "-b:a", "48k"]


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("app", type=Path, help="the One Night app")
    data = parser.parse_args().app / "Contents" / "Resources" / "Data"
    if not data.is_dir():
        raise SystemExit(f"This is not the One Night app for the Mac: {data} does not exist")
    if not shutil.which("ffmpeg"):
        raise SystemExit("Install ffmpeg first")

    app = UnityPy.load(str(data))
    with tempfile.TemporaryDirectory() as folder:
        built = Path(folder) / "assets"
        save_pictures(app, built)
        save_sounds(app, built)
        files = save_list(built)
        replace_assets(built)
    print(f"{len(files)} files in {ASSETS}")


def save_pictures(app, built):
    sheet = find_by_name(app, "Texture2D")[PICTURE_SHEET].image.convert("RGBA")
    sprites = find_by_name(app, "Sprite")
    (built / "roles").mkdir(parents=True)
    for number, name in enumerate(PICTURES):
        picture = cut_out(sheet, sprites[f"{PICTURE_SHEET}_{number}"].m_Rect)
        picture.resize((320, 320), Image.LANCZOS).save(built / "roles" / f"{name}.webp", quality=85)


def cut_out(sheet, rect):
    top = sheet.height - rect.y - rect.height  # Unity measures from the bottom
    return sheet.crop([round(edge) for edge in (rect.x, top, rect.x + rect.width, top + rect.height)])


def save_sounds(app, built):
    sounds = {built / "tap.mp3": ("sfx_tap", SPEECH)}
    for name in recordings():
        sounds[built / "voice" / f"{name}.mp3"] = (f"en_male_{name}", SPEECH)
    for name in BACKGROUNDS:
        sounds[built / "bg" / f"{name}.mp3"] = (f"background_{name}", BACKGROUND)

    clips = find_by_name(app, "AudioClip")
    missing = [clip for clip, _ in sounds.values() if clip not in clips]
    if missing:
        raise SystemExit(f"Not in this version of the app: {', '.join(missing)}")

    wavs = {file: unpack(clips[clip]) for file, (clip, _) in sounds.items()}
    with ThreadPoolExecutor() as pool:
        list(pool.map(lambda file: save_mp3(wavs[file], file, sounds[file][1]), sounds))


def recordings():
    names = list(OTHER_RECORDINGS)
    for role in ROLES_WITH_A_TURN:
        names += [f"{role}_wake", f"expert_{role}_wake", f"{role}_close"]
    for role in ROLES_REPEATED_BY_DOPPELGANGER:
        names += [f"doppelganger_{role}", f"expert_doppelganger_{role}"]
    return names


def unpack(clip):
    stored = clip.m_Resource
    data = get_resource_data(stored.m_Source, clip.object_reader.assets_file, stored.m_Offset, stored.m_Size)
    (wav,) = raw_to_wav(bytes(data), clip.m_Name, clip.m_Channels, clip.m_Frequency, False).values()
    return wav


def save_mp3(wav, file, options):
    file.parent.mkdir(parents=True, exist_ok=True)
    command = ["ffmpeg", "-v", "error", "-i", "-", "-ac", "1", *options, str(file)]
    subprocess.run(command, input=wav, check=True)


def find_by_name(app, kind):
    found = (item.read() for item in app.objects if item.type.name == kind)
    return {item.m_Name: item for item in found}


def save_list(built):
    """The service worker reads this list to make everything available offline."""
    files = sorted(f"assets/{file.relative_to(built).as_posix()}" for file in built.rglob("*") if file.is_file())
    (built / "list.json").write_text(json.dumps(files))
    return files


def replace_assets(built):
    shutil.rmtree(ASSETS, ignore_errors=True)
    shutil.copytree(built, ASSETS)


if __name__ == "__main__":
    main()
