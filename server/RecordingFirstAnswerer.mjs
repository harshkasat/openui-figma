/**
 * The answerer of a live server. A request that names a recording (an example chip in the
 * widget) is played from the recordings at once; every other request goes to the model.
 */
export class RecordingFirstAnswerer {
  /** @param recorded, live Answerers: `answer(chat, signal)` resolving to `{ mode, source, chunks }`. */
  constructor(recorded, live) {
    this.recorded = recorded;
    this.live = live;
  }

  answer(chat, signal) {
    return chat.recording ? this.recorded.answer(chat, signal) : this.live.answer(chat, signal);
  }
}
