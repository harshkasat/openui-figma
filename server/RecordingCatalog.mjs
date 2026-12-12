import { existsSync, readFileSync } from "node:fs";

/** The matching used before `recordings/catalog.json` existed; still used when it is absent. */
const BUILT_IN_RECORDINGS = [
  { id: "poll", file: "poll.openui", keywords: ["poll", "vote"] },
  { id: "stats", file: "stats.openui", keywords: ["stat", "chart", "signup"] },
  { id: "form", file: "form.openui", keywords: ["form", "beta", "invite"] },
];

/**
 * Finds the recorded answer for a prompt, following the rules in `recordings/README.md`:
 * a keyword matches when the lower-cased prompt contains it; the follow-ups of the recording on
 * screen are tried first (they are patches), then the recordings in order (whole programs).
 */
export class RecordingCatalog {
  /** @param directory URL of the folder holding `catalog.json` (optional) and the `.openui` files. */
  constructor(directory = new URL("./recordings/", import.meta.url)) {
    this.directory = directory;
  }

  /**
   * @param message The prompt to answer.
   * @param programOnScreen The OpenUI Lang now shown, "" when nothing is. It decides which
   *   recording's follow-ups apply.
   * @returns `{ text, mode: "full" | "patch" }`, or undefined when no recording matches.
   */
  answerFor(message, programOnScreen = "") {
    const recordings = this.#recordings();
    const lowered = message.toLowerCase();
    const matches = (entry) => (entry.keywords ?? []).some((keyword) => lowered.includes(keyword.toLowerCase()));

    const followUp = (this.#onScreen(recordings, programOnScreen)?.followUps ?? []).find(matches);
    if (followUp) return { text: this.#read(followUp.file), mode: "patch" };
    const recording = recordings.find(matches);
    return recording && { text: this.#read(recording.file), mode: "full" };
  }

  /**
   * The recorded answer with this catalog id, whatever is on screen.
   * @param id `"<recording id>"` for a whole program, `"<recording id>/<follow-up id>"` for a patch.
   * @returns `{ text, mode }`, or undefined when the catalog has no such entry.
   */
  byId(id) {
    const [recordingId, followUpId] = id.split("/");
    const recording = this.#recordings().find((entry) => entry.id === recordingId);
    if (followUpId === undefined) return recording && { text: this.#read(recording.file), mode: "full" };
    const followUp = (recording?.followUps ?? []).find((entry) => entry.id === followUpId);
    return followUp && { text: this.#read(followUp.file), mode: "patch" };
  }

  /**
   * The recording the program came from: the one that has the most of its lines in it.
   * ponytail: line overlap, so a program patched until under half of a recording's lines are
   * left is no longer recognised (the answer is then a whole one). Send an id if that matters.
   */
  #onScreen(recordings, program) {
    if (!program.trim()) return undefined;
    const shown = new Set(lines(program));
    let best;
    let bestShare = 0.5;
    for (const recording of recordings) {
      const own = lines(this.#read(recording.file));
      const share = own.filter((line) => shown.has(line)).length / (own.length || 1);
      if (share > bestShare) [best, bestShare] = [recording, share];
    }
    return best;
  }

  /** Read on every request: the files are small, and an edited catalog needs no restart. */
  #recordings() {
    const catalog = new URL("catalog.json", this.directory);
    if (!existsSync(catalog)) return BUILT_IN_RECORDINGS;
    return JSON.parse(readFileSync(catalog, "utf8")).recordings;
  }

  #read(file) {
    return readFileSync(new URL(file, this.directory), "utf8");
  }
}

function lines(program) {
  return program.split("\n").map((line) => line.trim()).filter(Boolean);
}
