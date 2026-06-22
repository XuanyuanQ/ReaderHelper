import assert from "node:assert/strict";
import { extractReadingContext, generateCoachResponse } from "../src/coachCore.js";

const passage = `When Clara opened the letter, she gave her brother a sharp look before turning back to the window. He had promised not to tell anyone about the plan, but somehow everyone at dinner already knew.

For a moment, he wore a blank stare, as if the accusation had not reached him yet. Then he shrugged and said that secrets rarely survive in a house where every door is half open.`;

const start = passage.indexOf("sharp look");
const context = extractReadingContext(passage, "sharp look", start, start + "sharp look".length);

assert.equal(context.selectedText, "sharp look");
assert.equal(context.selectionType, "phrase");
assert.match(context.containingSentence, /sharp look/);
assert.match(context.nextSentence, /promised/);

const response = generateCoachResponse("What does this mean here?", context, {
  level: "Intermediate",
  mode: "english",
  nativeLanguage: "Spanish",
});

assert.match(response.answer, /should not guess/);
assert.match(response.answer, /GEMINI_API_KEY/);
assert.equal(response.check.expectedAnswer, "Configure Gemini");
assert.equal(response.cardDraft.expression, "sharp look");
assert.equal(response.visualAid.type, "diagram");
assert.ok(response.suggestedFollowUps.length >= 3);

const speakingResponse = generateCoachResponse("Why sharp means angry here?", context, {
  level: "Intermediate",
  mode: "english",
  nativeLanguage: "Spanish",
});

assert.doesNotMatch(speakingResponse.answer, /A more natural question/);

const accusationStart = passage.indexOf("accusation");
const accusationContext = extractReadingContext(passage, "accusation", accusationStart, accusationStart + "accusation".length);
const accusationResponse = generateCoachResponse("What does this mean?", accusationContext, {
  level: "Intermediate",
  mode: "english",
  nativeLanguage: "Spanish",
});

assert.match(accusationResponse.answer, /should not guess/);
assert.equal(accusationResponse.check.expectedAnswer, "Configure Gemini");

console.log("coachCore tests passed");
