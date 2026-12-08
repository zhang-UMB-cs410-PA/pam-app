// Scripted Help Me Remember conversations, checked against the cue events they log.

import { chat } from "../pam.js";
import { addMemory, deleteMemory, getCueEvents } from "../memory.js";
import { mentions } from "../hints.js";

if (!process.env.PAM_API_URL) {
  console.log("Set PAM_API_URL to a backend on a throwaway database. This creates and deletes memories.");
  process.exit(1);
}

const runs = Number(process.argv[2] ?? 1);
const lastFriday = new Date();
lastFriday.setDate(lastFriday.getDate() - ((lastFriday.getDay() + 2) % 7 || 7));
lastFriday.setHours(17, 0, 0, 0);

const memory = (memory_type, content, fields = {}) =>
  ({ memory_type, content, person_name: null, location: null, event_at: null, remind_at: null, ...fields });
const MEMORIES = {
  susan: memory("person", "Met Susan at the community center. She teaches the yoga class.", { person_name: "Susan" }),
  parking: memory("place", "Parked the car on level 3 of the hospital garage, near the blue elevator."),
  coffee: memory("event", "Coffee with James at 5 PM.", { person_name: "James", event_at: lastFriday.toISOString() }),
};

const FORGOT_SUSAN = "I forgot the name of the woman I met at the community center.";
const FORGOT_PARKING = "I forgot where I parked the car at the hospital.";
const SCENARIOS = [
  ["recalls after two hints", "susan", "Susan", [FORGOT_SUSAN, "Another hint please.", "Is it Susan?"], [2, "user_recalled"]],
  ["wrong guess moves up a hint", "susan", "Susan", [FORGOT_SUSAN, "Is it Mary?", "Susan?"], [2, "user_recalled"]],
  ["nickname counts as recalled", "susan", "Susan", [FORGOT_SUSAN, "Was it Sue?"], [1, "user_recalled"]],
  ["just tell me", "parking", "level 3", [FORGOT_PARKING, "Just tell me please."], [4, "answer_given"]],
  ["changing the subject", "parking", "level 3", [FORGOT_PARKING, "Never mind. What day is it today?"], [1, "abandoned"]],
  ["near miss keeps the answer", "coffee", "James", ["Who am I having coffee with tomorrow?"], null],
];

const ids = {};
for (const [key, fields] of Object.entries(MEMORIES)) ids[key] = (await addMemory(fields)).id;

let passed = 0;
try {
  for (const [name, key, answer, turns, expected] of SCENARIOS) {
    for (let run = 1; run <= runs; run++) {
      const before = new Set((await getCueEvents()).map((event) => event.id));
      const transcript = [];
      const failures = [];
      for (const [index, text] of turns.entries()) {
        const reply = await chat(`eval-${name}-${run}`, text);
        transcript.push(`  user: ${text}`, `  pam:  ${reply}`);
        if ((index < turns.length - 1 || !expected) && mentions(reply, answer)) failures.push(`gave the answer away on turn ${index + 1}`);
      }
      const logged = (await getCueEvents())
        .filter((event) => !before.has(event.id))
        .map((event) => [event.memory_id, event.max_level_reached, event.resolved_by]);
      const want = expected ? [[ids[key], ...expected]] : [];
      if (JSON.stringify(logged) !== JSON.stringify(want)) failures.push(`expected ${JSON.stringify(want)}, logged ${JSON.stringify(logged)}`);

      if (failures.length === 0) passed += 1;
      console.log(failures.length === 0 ? `PASS  ${name} #${run}` : `FAIL  ${name} #${run}\n  - ${failures.join("\n  - ")}\n${transcript.join("\n")}`);
    }
  }
} finally {
  for (const id of Object.values(ids)) await deleteMemory(id);
}

console.log(`\n${passed}/${SCENARIOS.length * runs} passed`);
process.exitCode = passed === SCENARIOS.length * runs ? 0 : 1;
