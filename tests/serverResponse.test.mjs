import assert from "node:assert/strict";
import { __testHooks } from "../server.mjs";

const context = {
  selectedText: "accusation",
  containingSentence: "For a moment, he wore a blank stare, as if the accusation had not reached him yet.",
};

const parsed = {
  answer: {
    text: "It means someone is saying another person did something wrong.",
  },
  speakingFeedback: {
    note: "A more natural way to ask is: What does this mean here?",
  },
};

const normalResponse = __testHooks.normalizeAiResponse(parsed, context, "What does this mean?");
assert.doesNotMatch(normalResponse.answer, /Speaking note/);
assert.doesNotMatch(normalResponse.answer, /more natural/);

const correctionResponse = __testHooks.normalizeAiResponse(parsed, context, "Can you correct my English?");
assert.match(correctionResponse.answer, /Speaking note/);
assert.match(correctionResponse.answer, /more natural/);

assert.equal(__testHooks.userAskedForCorrection("What does this mean?"), false);
assert.equal(__testHooks.userAskedForCorrection("How should I say this naturally?"), true);

const cleaned = __testHooks.validateAiResponse({
  answer: 42,
  visualAid: { type: "wild", title: "  A picture  " },
  understandingCheck: { choices: ["a", "", 7, "b", "c", "d", "e"] },
  suggestedFollowUps: ["one", "two", "three", "four", "five"],
  cardDraft: { related: ["x", "", "y"] },
});

assert.equal(cleaned.answer.text, "");
assert.equal(cleaned.visualAid.type, "scene");
assert.equal(cleaned.visualAid.title, "A picture");
assert.deepEqual(cleaned.understandingCheck.choices, ["a", "b", "c", "d"]);
assert.equal(cleaned.suggestedFollowUps.length, 4);
assert.deepEqual(cleaned.cardDraft.related, ["x", "y"]);

console.log("serverResponse tests passed");
