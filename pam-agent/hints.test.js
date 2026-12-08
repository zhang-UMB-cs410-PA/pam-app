import { test } from "node:test";
import assert from "node:assert/strict";
import { HintError, HintRounds, mentions } from "./hints.js";

const SUSAN = {
  memory_id: 7,
  question: "Who did I meet at the community center?",
  answer: "Susan",
  context_hint: "You met her at the community center this week.",
  detail_hint: "She teaches the yoga class.",
  partial_hint: "Her name starts with S.",
};

function setup() {
  const logged = [];
  return { rounds: new HintRounds((event) => logged.push(event)), logged };
}

test("hints come out in order, then the answer", async () => {
  const { rounds, logged } = setup();
  assert.deepEqual(await rounds.start(SUSAN), { hint: SUSAN.context_hint });
  assert.deepEqual(await rounds.next(), { hint: SUSAN.detail_hint });
  assert.deepEqual(await rounds.next(), { hint: SUSAN.partial_hint });
  assert.deepEqual(await rounds.next(), { answer: "Susan" });
  assert.deepEqual(logged, [{ memory_id: 7, question: SUSAN.question, max_level_reached: 4, resolved_by: "answer_given" }]);
});

test("guesses: wrong moves up a hint, right or a variant ends the round", async () => {
  const { rounds, logged } = setup();
  await rounds.start(SUSAN);
  assert.deepEqual(await rounds.guess("Is it Mary?", false), { verdict: "wrong", hint: SUSAN.detail_hint });
  assert.equal((await rounds.guess("Oh! Susan?", false)).verdict, "right");
  await rounds.start(SUSAN);
  assert.equal((await rounds.guess("Sue", true)).verdict, "close");
  assert.deepEqual(logged.map((e) => [e.max_level_reached, e.resolved_by]), [[2, "user_recalled"], [1, "user_recalled"]]);
});

test("just tell me logs level 4", async () => {
  const { rounds, logged } = setup();
  await rounds.start(SUSAN);
  await rounds.reveal();
  assert.deepEqual([logged[0].max_level_reached, logged[0].resolved_by], [4, "answer_given"]);
});

test("a new round abandons the open one, and each round logs once", async () => {
  const { rounds, logged } = setup();
  await rounds.start(SUSAN);
  await rounds.start({ ...SUSAN, memory_id: 8 });
  await rounds.end("abandoned");
  assert.equal(await rounds.end("abandoned"), false);
  assert.deepEqual(logged.map((e) => [e.memory_id, e.resolved_by]), [[7, "abandoned"], [8, "abandoned"]]);
  await assert.rejects(rounds.next(), HintError);
});

test("hints that contain the answer are rejected", async () => {
  const { rounds } = setup();
  await assert.rejects(rounds.start({ ...SUSAN, detail_hint: "Susan teaches yoga." }), HintError);
  assert.equal(rounds.round, null);
});

test("mentions matches whole words, ignoring case and accents", () => {
  assert.equal(mentions("It was Susan's class.", "susan"), true);
  assert.equal(mentions("The Susanville trip", "Susan"), false);
  assert.equal(mentions("Rosa Martinez", "Rosa Martínez"), true);
});
