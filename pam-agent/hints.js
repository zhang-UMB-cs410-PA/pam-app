// Help Me Remember: hint rounds, tracked here instead of by the model.

export class HintError extends Error {}

function normalize(text) {
  return text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function mentions(text, answer) {
  return ` ${normalize(text)} `.includes(` ${normalize(answer)} `);
}

export class HintRounds {
  constructor(log) {
    this.log = log;
    this.round = null;
  }

  async start({ memory_id, question, answer, context_hint, detail_hint, partial_hint }) {
    const hints = [context_hint, detail_hint, partial_hint];
    if (hints.some((hint) => mentions(hint, answer))) throw new HintError("A hint contains the answer. Rewrite the hints without it.");
    await this.end("abandoned");
    this.round = { memory_id, question, answer, hints, level: 0 };
    return this.next();
  }

  async next() {
    const round = this.current();
    if (round.level === 3) return this.reveal();
    round.level += 1;
    return { hint: round.hints[round.level - 1] };
  }

  async guess(guess, isVariant) {
    const round = this.current();
    const right = mentions(guess, round.answer);
    if (!right && !isVariant) return { verdict: "wrong", ...(await this.next()) };
    await this.end("user_recalled");
    return { verdict: right ? "right" : "close", answer: round.answer };
  }

  async reveal() {
    const round = this.current();
    round.level = 4;
    await this.end("answer_given");
    return { answer: round.answer };
  }

  async end(resolved_by) {
    const round = this.round;
    if (!round) return false;
    this.round = null;
    try {
      await this.log({ memory_id: round.memory_id, question: round.question, max_level_reached: round.level, resolved_by });
    } catch (error) {
      console.error(`\n[cue log error] ${error.message}`);
    }
    return true;
  }

  current() {
    if (!this.round) throw new HintError("No hint round is open.");
    return this.round;
  }
}
