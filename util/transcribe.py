# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["faster-whisper>=1.1", "av<17"]
# ///
"""Timed transcript of the .ogg files in art/audio.

    uv run util/transcribe.py                  # writes art/transcript.tsv
    uv run util/transcribe.py --model medium.en
    uv run util/transcribe.py some/folder -o out.tsv

The first run downloads the model; the audio itself stays on this machine.
"""
import argparse
import csv
from pathlib import Path

from faster_whisper import WhisperModel, decode_audio

root = Path(__file__).resolve().parent.parent  # the project folder
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("folder", nargs="?", type=Path, default=root / "art" / "audio")
ap.add_argument("-o", "--out", type=Path, default=root / "art" / "transcript.tsv")
ap.add_argument("--model", default="small.en", help="tiny.en, base.en, small.en, medium.en, large-v3")
args = ap.parse_args()

files = sorted(args.folder.rglob("*.ogg"))
if not files:
    raise SystemExit(f"No .ogg files in {args.folder}")

# Helps the model spell the role names
HINT = ("Werewolf, Doppelganger, Minion, Mason, Seer, Apprentice Seer, Paranormal Investigator, "
        "Robber, Witch, Troublemaker, Village Idiot, Drunk, Insomniac, Revealer, Curator, Dream Wolf, "
        "Alpha Wolf, Mystic Wolf, Sentinel, Tanner, Aura Seer, Renfield, Squire, Beholder, Thing.")

model = WhisperModel(args.model, device="cpu", compute_type="int8")

with args.out.open("w", newline="", encoding="utf-8") as f:
    out = csv.writer(f, delimiter="\t", lineterminator="\n")
    out.writerow(["file", "duration", "start", "end", "text"])
    for i, path in enumerate(files, 1):
        name = path.relative_to(args.folder).as_posix()
        audio = decode_audio(str(path), sampling_rate=16000)
        duration = len(audio) / 16000
        rows = []
        if duration >= 0.4:  # shorter clips make the model invent words
            segments, _ = model.transcribe(
                audio, language="en", initial_prompt=HINT,
                word_timestamps=True,  # tighter start and end times
                condition_on_previous_text=False,
            )
            rows = [(f"{s.start:.2f}", f"{s.end:.2f}", " ".join(s.text.split())) for s in segments]
        for row in rows or [("", "", "")]:  # list silent files too
            out.writerow([name, f"{duration:.2f}", *row])
        f.flush()
        print(f"[{i}/{len(files)}] {name}: {' '.join(r[2] for r in rows)}")

print(f"\nWritten to {args.out}")
