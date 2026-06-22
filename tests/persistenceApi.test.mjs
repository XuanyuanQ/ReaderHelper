import assert from "node:assert/strict";
import http from "node:http";
import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const port = 5299;
const repoDir = fileURLToPath(new URL("..", import.meta.url));
const dbPath = fileURLToPath(new URL("../data/test-readcoach-db.json", import.meta.url));
const node = process.execPath;
const child = (await import("node:child_process")).spawn(node, ["server.mjs"], {
  cwd: repoDir,
  env: {
    ...process.env,
    PORT: String(port),
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "",
    READCOACH_DB_PATH: dbPath,
  },
  stdio: "ignore",
});

try {
  await wait(700);
  const passagePayload = {
    title: "My pasted article",
    content: "This is my own pasted article. It should survive refresh.",
  };
  const savedPassage = await requestJson(port, "POST", "/api/passages", passagePayload);
  assert.equal(savedPassage.passage.content, passagePayload.content);

  const latestPassage = await requestJson(port, "GET", "/api/passages/latest");
  assert.equal(latestPassage.passage.content, passagePayload.content);

  const settingsPayload = {
    level: "Advanced",
    mode: "mixed",
    nativeLanguage: "Spanish",
    voiceOutputEnabled: false,
    transcriptVisible: false,
  };
  const savedSettings = await requestJson(port, "PATCH", "/api/settings", settingsPayload);
  assert.equal(savedSettings.settings.mode, "mixed");
  assert.equal(savedSettings.settings.voiceOutputEnabled, false);

  const loadedSettings = await requestJson(port, "GET", "/api/settings");
  assert.equal(loadedSettings.settings.nativeLanguage, "Spanish");
  assert.equal(loadedSettings.settings.transcriptVisible, false);

  const coachPayload = {
    question: "What does this mean?",
    context: {
      selectedText: "article",
      containingSentence: "This is my own pasted article.",
      selectionType: "word",
    },
    passage: passagePayload,
    profile: { level: "Intermediate", mode: "english" },
    inputMode: "text",
  };
  const coach = await requestJson(port, "POST", "/api/coach", coachPayload);
  assert.ok(coach.helpSessionId);

  const latestSession = await requestJson(port, "GET", "/api/help-sessions/latest");
  assert.equal(latestSession.session.id, coach.helpSessionId);
  assert.equal(latestSession.messages[0].role, "user");
  assert.equal(latestSession.messages[1].role, "assistant");

  const cardPayload = {
    expression: "accusation",
    sentence: "He wore a blank stare, as if the accusation had not reached him yet.",
    meaning: "A claim that someone did something wrong.",
    hook: "Someone is being blamed.",
    related: ["accuse someone of something"],
  };

  const created = await requestJson(port, "POST", "/api/cards", cardPayload);
  assert.equal(created.card.expression, "accusation");

  const listed = await requestJson(port, "GET", "/api/cards");
  assert.ok(listed.cards.some((card) => card.id === created.card.id));
} finally {
  child.kill();
  await wait(200);
  await rm(dbPath, { force: true });
}

console.log("persistence API tests passed");

function requestJson(port, method, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : "";
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: pathname,
        method,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    req.on("error", reject);
    req.end(payload);
  });
}
