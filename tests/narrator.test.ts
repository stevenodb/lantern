import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadSound, playSound } from "../src/audio/engine";
import { Narrator } from "../src/audio/narrator";
import { AUTOMATIC_VOICE, availableVoices, labelOf } from "../src/audio/phoneVoices";

vi.mock("../src/audio/engine", () => ({ loadSound: vi.fn(), playSound: vi.fn() }));

const LINE = "Seer, close your eyes.";

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, voiceURI: `uri:${name}:${lang}` }) as SpeechSynthesisVoice;

const DANIEL = voice("Daniel", "en-GB");
const ENHANCED_DANIEL = voice("Daniel (Enhanced)", "en-GB");
const ENHANCED_BY_URI = {
  ...DANIEL,
  voiceURI: "com.apple.voice.enhanced.en-GB.Daniel",
} as SpeechSynthesisVoice;
const ANDROID_BRITISH = voice("English United Kingdom", "en_GB");
const SAMANTHA = voice("Samantha", "en-US");

interface SpokenLine {
  text: string;
  voice?: SpeechSynthesisVoice;
  lang?: string;
  onend?: () => void;
}

let heard: string[];
let voices: SpeechSynthesisVoice[];
let spokenWith: SpokenLine | undefined;

beforeEach(() => {
  heard = [];
  voices = [];
  spokenWith = undefined;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      onend?: () => void;
      constructor(readonly text: string) {}
    },
  );
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => voices,
    speak: (utterance: SpokenLine) => {
      spokenWith = utterance;
      heard.push(`backup voice: ${utterance.text}`);
      queueMicrotask(() => utterance.onend?.());
    },
    cancel: () => {},
  });
  vi.mocked(loadSound).mockImplementation(async (url) => ({ url, duration: 1 }) as unknown as AudioBuffer);
  vi.mocked(playSound).mockImplementation((buffer) => {
    heard.push((buffer as unknown as { url: string }).url);
    const source = { stop: () => {}, onended: undefined as (() => void) | undefined };
    queueMicrotask(() => source.onended?.());
    return source as unknown as AudioBufferSourceNode;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const neverAborted = () => new AbortController().signal;

it("plays the recordings one after another, without the backup voice", async () => {
  await new Narrator({ backupVoice: AUTOMATIC_VOICE }).say(LINE, ["first.mp3", "second.mp3"], neverAborted());
  expect(heard).toEqual(["first.mp3", "second.mp3"]);
});

it("reads the line with the backup voice when a recording cannot be loaded", async () => {
  vi.mocked(loadSound).mockRejectedValue(new Error("offline"));
  await new Narrator({ backupVoice: AUTOMATIC_VOICE }).say(LINE, ["first.mp3"], neverAborted());
  expect(heard).toEqual([`backup voice: ${LINE}`]);
});

it("stays silent when stopped halfway", async () => {
  const playback = new AbortController();
  const saying = new Narrator({ backupVoice: AUTOMATIC_VOICE }).say(
    LINE,
    ["first.mp3", "second.mp3"],
    playback.signal,
  );
  playback.abort();
  await expect(saying).rejects.toThrow();
  expect(heard).toEqual([]);
});

it.each([
  ["the chosen voice", SAMANTHA.voiceURI, [DANIEL, SAMANTHA], SAMANTHA],
  ["the enhanced Daniel by default", AUTOMATIC_VOICE, [DANIEL, SAMANTHA, ENHANCED_DANIEL], ENHANCED_DANIEL],
  [
    "an enhanced Daniel only recognisable by its URI",
    AUTOMATIC_VOICE,
    [DANIEL, ENHANCED_BY_URI],
    ENHANCED_BY_URI,
  ],
  ["the normal Daniel when chosen", DANIEL.voiceURI, [DANIEL, ENHANCED_DANIEL], DANIEL],
  ["the normal Daniel when there is no enhanced one", AUTOMATIC_VOICE, [SAMANTHA, DANIEL], DANIEL],
  ["Daniel when the chosen voice is gone", "uri:gone", [SAMANTHA, DANIEL], DANIEL],
  ["the English Daniel", AUTOMATIC_VOICE, [voice("Daniel", "fr-FR"), DANIEL], DANIEL],
  ["a British voice when there is no Daniel", AUTOMATIC_VOICE, [SAMANTHA, ANDROID_BRITISH], ANDROID_BRITISH],
  ["the phone's default when there is no British voice", AUTOMATIC_VOICE, [SAMANTHA], undefined],
  ["the phone's default when chosen", "", [SAMANTHA, DANIEL], undefined],
  ["no voice that needs a connection", AUTOMATIC_VOICE, [voice("Daniel", "en-GB", false)], undefined],
])("uses %s", async (_, backupVoice, installed, expected) => {
  voices = installed;
  await new Narrator({ backupVoice }).sayWithBackupVoice(LINE, neverAborted());
  expect(spokenWith?.voice).toBe(expected);
  expect(spokenWith?.lang).toBe(expected?.lang ?? "en-US");
});

it("lists a voice once when the browser repeats it, but keeps its enhanced version", () => {
  const otherSamantha = { ...SAMANTHA, voiceURI: `${SAMANTHA.voiceURI}:other` } as SpeechSynthesisVoice;
  voices = [otherSamantha, DANIEL, SAMANTHA, ENHANCED_BY_URI, DANIEL, SAMANTHA];
  expect(availableVoices().map(labelOf)).toEqual(["Daniel (Enhanced)", "Daniel", "Samantha"]);
  expect(availableVoices()).toContain(SAMANTHA);
});
