import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";
import { getMemories, addMemory, updateMemory, deleteMemory, addCueEvent, InvalidInput } from "./memory.js";
import { HintError, HintRounds } from "./hints.js";

const MODEL = process.env.PAM_MODEL ?? "gpt-5.6";
const REQUIRED_ENV = ["OPENAI_API_KEY"];

export const USER_ID = "local";

export function requireEnv() {
  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.log(`Missing ${missing.join(", ")}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

// ---------- Tools ----------

function toolError(_context, error) {
  if (error instanceof InvalidInput) return error.message;
  console.error(`\n[tool error] ${error instanceof Error ? error.message : error}`);
  return "The memory store is unavailable right now. Tell the user and ask them to try again shortly.";
}

const memoryFields = {
  memory_type: z.enum(["event", "person", "place", "task", "fact"]),
  content: z.string().describe("Short plain-language summary. Also used as the reminder text."),
  person_name: z.string().nullable().describe('People involved, e.g. "Amy (daughter)" or "Amy (daughter), Tom"'),
  location: z.string().nullable(),
  event_at: z.string().nullable().describe("ISO 8601 with UTC offset, e.g. 2026-11-13T12:00:00-05:00, if any"),
  remind_at: z.string().nullable().describe("ISO 8601 with UTC offset to send a reminder, if any"),
};

const saveMemoryTool = tool({
  name: "save_memory",
  description: "Store a new memory.",
  parameters: z.object(memoryFields),
  execute: async (fields) => addMemory(fields),
  errorFunction: toolError,
});

const listMemoriesTool = tool({
  name: "list_memories",
  description: "Get all stored memories.",
  parameters: z.object({}),
  execute: async () => getMemories(),
  errorFunction: toolError,
});

const updateMemoryTool = tool({
  name: "update_memory",
  description: "Correct a stored memory. Send the full corrected memory.",
  parameters: z.object({ id: z.number().int(), ...memoryFields }),
  execute: async ({ id, ...fields }) => (await updateMemory(id, fields)) ?? "No memory with that id.",
  errorFunction: toolError,
});

const deleteMemoryTool = tool({
  name: "delete_memory",
  description: "Delete a stored memory.",
  parameters: z.object({ id: z.number().int() }),
  execute: async ({ id }) => ((await deleteMemory(id)) ? "Deleted." : "No memory with that id."),
  errorFunction: toolError,
});

function hintTool(name, description, parameters, execute) {
  return tool({
    name,
    description,
    parameters,
    execute: (fields, runContext) => execute(runContext.context.hints, fields),
    errorFunction: (context, error) => (error instanceof HintError ? error.message : toolError(context, error)),
  });
}

const hintTools = [
  hintTool(
    "start_hint_round",
    "The user forgot something. Starts a round of hints and returns the first one.",
    z.object({
      memory_id: z.number().int().describe("The stored memory that holds the answer"),
      question: z.string().describe('What they are trying to remember, e.g. "Who did I meet at the community center?"'),
      answer: z.string().min(1).describe('The exact thing they forgot, as stored, e.g. "Susan"'),
      context_hint: z.string().describe("Hint 1: when or where, without the answer"),
      detail_hint: z.string().describe("Hint 2: a related detail, without the answer"),
      partial_hint: z.string().describe('Hint 3: part of the answer, e.g. "Her name starts with S."'),
    }),
    async (hints, fields) => {
      const memories = await getMemories();
      return memories.some((memory) => memory.id === fields.memory_id) ? hints.start(fields) : "No memory with that id.";
    },
  ),
  hintTool("next_hint", "The user wants another hint or still does not know.", z.object({}), (hints) => hints.next()),
  hintTool(
    "check_guess",
    "The user guessed.",
    z.object({
      guess: z.string(),
      is_variant: z.boolean().describe('True if the guess is a nickname or misspelling of the answer, e.g. "Sue" for "Susan"'),
    }),
    (hints, { guess, is_variant }) => hints.guess(guess, is_variant),
  ),
  hintTool("reveal_answer", 'The user said "just tell me" or is frustrated.', z.object({}), (hints) => hints.reveal()),
  hintTool("end_hint_round", "The user moved on to something else.", z.object({}), async (hints) =>
    (await hints.end("abandoned")) ? "Ended." : "No round was open.",
  ),
];

// ---------- Agent ----------

const agent = new Agent({
  name: "PAM",
  model: MODEL,
  modelSettings: { reasoning: { effort: "low" } },
  // A function, so the current time is fresh on every turn.
  instructions: () => `You are PAM, a warm, patient memory companion for an older adult.
Keep replies short and simple. The current local time is ${new Date().toString()}
(time zone ${Intl.DateTimeFormat().resolvedOptions().timeZone}).
Replies may be read aloud: use plain spoken sentences, with no markdown, lists, emoji, or ISO times.
Say times the way a person would ("Friday at noon").

REMEMBER FOR ME
- When the user tells you something worth remembering, save it with save_memory.
- Turn relative dates ("Friday", "tomorrow") into exact ISO times with the UTC offset.
- For events and tasks, set remind_at (default: 1 hour before). The reminder reads out the
  content, so write content that works as a reminder ("Lunch with Amy at noon. Bring her birthday card.").
- If an important detail is unclear, ask before saving.
- After saving, say back what you saved.

HELP ME REMEMBER
- To answer a direct question, call list_memories and answer from what is stored.
- If nothing matches exactly, say so. If something close exists, ask whether they mean it
  ("Do you mean your coffee last Friday?") without saying the detail they are asking for.
- If the user says they forgot something, call start_hint_round. While a round is open, never say
  the answer unless a tool returns it, and answer every message with a tool:
  another hint or "I don't know" -> next_hint; a guess -> check_guess;
  "just tell me" -> reveal_answer; a different topic -> end_hint_round, then answer it.
- Say what the tool returns in your own words. A guess verdict of "close" means say the exact answer.

REVIEW
- If asked what is saved, list the memories plainly.
- Use update_memory or delete_memory to correct or remove a memory.`,
  tools: [saveMemoryTool, listMemoriesTool, updateMemoryTool, deleteMemoryTool, ...hintTools],
});

// ---------- Conversations ----------

const conversations = new Map();
const MAX_TURNS_KEPT = 10;

// Every turn resends the whole history, so cap it to keep replies fast in long sessions.
// Cut only at a user message, so a tool call is never separated from its result.
function trimHistory(history) {
  const userTurns = history.flatMap((item, index) => (item.role === "user" ? [index] : []));
  if (userTurns.length <= MAX_TURNS_KEPT) return history;
  return history.slice(userTurns[userTurns.length - MAX_TURNS_KEPT]);
}

export function chat(userId, text) {
  const conversation = conversations.get(userId) ?? {
    history: [],
    queue: Promise.resolve(),
    hints: new HintRounds(addCueEvent),
  };
  conversations.set(userId, conversation);

  const turn = conversation.queue.then(async () => {
    const result = await run(agent, [...conversation.history, { role: "user", content: text }], { context: conversation });
    conversation.history = trimHistory(result.history);
    return result.finalOutput;
  });
  conversation.queue = turn.catch(() => {});
  return turn;
}
