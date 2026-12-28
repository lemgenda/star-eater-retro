/**
 * Two volumes for one player: a new piece of music gets a deck of its own that
 * comes in while the deck of the last one fades out. A deck that has faded is
 * unplugged at the next change.
 */
export class MusicDecks {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #seconds: number;
  #deck: GainNode | null = null;
  #fading: { readonly deck: GainNode; readonly end: number }[] = [];

  constructor(ctx: BaseAudioContext, out: AudioNode, seconds: number) {
    this.#ctx = ctx;
    this.#out = out;
    this.#seconds = seconds;
  }

  /** Where the notes of the present piece go. */
  get input(): AudioNode {
    return this.#deck ?? this.change();
  }

  /** How long the last piece still sounds beside the new one. */
  get seconds(): number {
    return this.#seconds;
  }

  /** Fade the present piece out and make room for the next; the first piece starts at full level. */
  change(at = this.#ctx.currentTime): GainNode {
    const now = this.#ctx.currentTime;
    const end = at + this.#seconds;
    this.#fading = this.#fading.filter((old) => {
      if (old.end > now) return true;
      old.deck.disconnect();
      return false;
    });
    const deck = this.#ctx.createGain();
    deck.connect(this.#out);
    if (this.#deck !== null) {
      this.#deck.gain.cancelScheduledValues(at);
      this.#deck.gain.setTargetAtTime(0, at, this.#seconds / 3);
      this.#fading.push({ deck: this.#deck, end });
      deck.gain.value = 0;
      deck.gain.setTargetAtTime(1, at, this.#seconds / 3);
    }
    this.#deck = deck;
    return deck;
  }
}
