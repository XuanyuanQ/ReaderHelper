import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateCoachResponse } from "./src/coachCore.js";
import { createLocalDb, newId } from "./src/localDb.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = __dirname;

await loadDotEnv(path.join(rootDir, ".env"));

const port = Number(process.env.PORT || 5177);
const db = createLocalDb(process.env.READCOACH_DB_PATH || path.join(rootDir, "data", "readcoach-db.json"));

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);

    if (req.method === "GET" && url.pathname === "/api/health") {
      const provider = getProvider();
      return sendJson(res, 200, {
        ok: true,
        provider,
        aiConfigured: isProviderConfigured(provider),
        model: getProviderModel(provider),
      });
    }

    if (req.method === "POST" && url.pathname === "/api/coach") {
      return handleCoachRequest(req, res);
    }

    if (req.method === "GET" && url.pathname === "/api/settings") {
      return handleSettingsGet(req, res);
    }

    if (req.method === "PATCH" && url.pathname === "/api/settings") {
      return handleSettingsPatch(req, res);
    }

    if (req.method === "GET" && url.pathname === "/api/help-sessions/latest") {
      return handleLatestHelpSession(req, res);
    }

    if (req.method === "PATCH" && url.pathname.startsWith("/api/messages/")) {
      return handleMessagePatch(req, res, url.pathname);
    }

    if (req.method === "GET" && url.pathname === "/api/passages/latest") {
      return handleLatestPassage(req, res);
    }

    if (req.method === "POST" && url.pathname === "/api/passages") {
      return handlePassageSave(req, res);
    }

    if (req.method === "GET" && url.pathname === "/api/cards") {
      return handleCardsList(req, res);
    }

    if (req.method === "POST" && url.pathname === "/api/cards") {
      return handleCardCreate(req, res);
    }

    if (req.method === "DELETE" && url.pathname === "/api/cards") {
      return handleCardsClear(req, res);
    }

    if (req.method === "POST" && url.pathname === "/api/visual/generate") {
      return handleVisualGenerateRequest(req, res);
    }

    if (req.method !== "GET") {
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    console.error(error);
    return sendJson(res, 500, { error: "Internal server error" });
  }
});

if (process.argv[1] === __filename) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`ReadCoach is running at http://127.0.0.1:${port}`);
    const provider = getProvider();
    console.log(`AI provider: ${provider}`);
    if (!isProviderConfigured(provider)) {
      console.log(`${provider} is not configured. Add the API key in .env to enable AI responses.`);
    }
  });
}

async function handleCoachRequest(req, res) {
  const body = await readJson(req);
  const { question, context, profile, conversationHistory = [], passage, inputMode = "text" } = body;

  if (!question || !context?.selectedText) {
    return sendJson(res, 400, { error: "Missing question or reading context" });
  }

  const ids = await persistUserQuestion({ question, context, profile, passage, inputMode });

  const provider = getProvider();

  if (!isProviderConfigured(provider)) {
    const fallbackResponse = generateCoachResponse(question, context, profile || defaultProfile());
    const persisted = await persistAssistantResponse({ ...ids, response: fallbackResponse, source: "not_configured" });
    return sendJson(res, 200, {
      source: "not_configured",
      warning: `${provider} is not configured. Add the API key in .env to get real context-aware explanations.`,
      ...ids,
      ...persisted,
      ...fallbackResponse,
    });
  }

  try {
    const aiResponse =
      provider === "gemini"
        ? await callGemini({ question, context, profile: profile || defaultProfile(), conversationHistory })
        : await callOpenAI({ question, context, profile: profile || defaultProfile(), conversationHistory });
    const persisted = await persistAssistantResponse({ ...ids, response: aiResponse, source: provider });
    return sendJson(res, 200, { source: provider, ...ids, ...persisted, ...aiResponse });
  } catch (error) {
    console.error(`${provider} request failed:`, error);
    const fallbackResponse = generateCoachResponse(question, context, profile || defaultProfile());
    const persisted = await persistAssistantResponse({ ...ids, response: fallbackResponse, source: "ai_error" });
    return sendJson(res, 200, {
      source: "ai_error",
      warning: "AI request failed. No scripted explanation was used.",
      ...ids,
      ...persisted,
      ...fallbackResponse,
    });
  }
}

async function handleSettingsGet(req, res) {
  const data = await db.read();
  return sendJson(res, 200, { settings: normalizeSettings(data.settings) });
}

async function handleSettingsPatch(req, res) {
  const body = await readJson(req);
  const settings = await db.mutate((data) => {
    data.settings = normalizeSettings({
      ...data.settings,
      ...body,
    });
    data.settings.updatedAt = new Date().toISOString();
    return data.settings;
  });

  return sendJson(res, 200, { settings });
}

async function handleLatestPassage(req, res) {
  const data = await db.read();
  const latest = [...data.passages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] || null;
  return sendJson(res, 200, { passage: latest });
}

async function handleLatestHelpSession(req, res) {
  const data = await db.read();
  const session = [...data.helpSessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] || null;
  if (!session) {
    return sendJson(res, 200, { session: null, messages: [] });
  }

  const messages = data.messages
    .filter((message) => message.helpSessionId === session.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const checks = data.understandingChecks.filter((check) => check.helpSessionId === session.id);

  return sendJson(res, 200, {
    session,
    messages,
    checks,
  });
}

async function handleMessagePatch(req, res, pathname) {
  const messageId = decodeURIComponent(pathname.replace("/api/messages/", ""));
  const body = await readJson(req);
  const updated = await db.mutate((data) => {
    const message = data.messages.find((item) => item.id === messageId);
    if (!message) return null;
    if (body.visualAid && message.visualAid) {
      message.visualAid = {
        ...message.visualAid,
        ...body.visualAid,
      };
    }
    message.updatedAt = new Date().toISOString();
    return message;
  });

  if (!updated) {
    return sendJson(res, 404, { error: "Message not found" });
  }

  return sendJson(res, 200, { message: updated });
}

async function handlePassageSave(req, res) {
  const body = await readJson(req);
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!content) {
    return sendJson(res, 400, { error: "Missing passage content" });
  }

  const passage = await upsertPassage({
    title: body.title || "Current reading",
    content,
  });

  return sendJson(res, 200, { passage });
}

async function handleCardsList(req, res) {
  const data = await db.read();
  return sendJson(res, 200, {
    cards: data.memoryCards.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
}

async function handleCardCreate(req, res) {
  const body = await readJson(req);
  const now = new Date().toISOString();
  const card = {
    id: newId("card"),
    helpSessionId: body.helpSessionId || null,
    passageId: body.passageId || null,
    expression: body.expression || body.target_expression || "",
    sentence: body.sentence || body.original_sentence || "",
    meaning: body.meaning || "",
    hook: body.hook || body.memory_hook || "",
    related: Array.isArray(body.related) ? body.related : [],
    imageDataUrl: body.imageDataUrl || "",
    createdAt: now,
    updatedAt: now,
  };

  await db.mutate((data) => {
    data.memoryCards.unshift(card);
  });

  return sendJson(res, 201, { card });
}

async function handleCardsClear(req, res) {
  await db.mutate((data) => {
    data.memoryCards = [];
  });
  return sendJson(res, 200, { ok: true });
}

async function handleVisualGenerateRequest(req, res) {
  const body = await readJson(req);
  const { prompt, title } = body;

  if (!prompt || typeof prompt !== "string") {
    return sendJson(res, 400, { error: "Missing image prompt" });
  }

  if (!process.env.GEMINI_API_KEY) {
    return sendJson(res, 400, {
      error: "GEMINI_API_KEY is required for image generation",
    });
  }

  try {
    const image = await callGeminiImage({ prompt, title });
    await persistImage({ prompt, title, image });
    return sendJson(res, 200, image);
  } catch (error) {
    console.error("Gemini image request failed:", error);
    return sendJson(res, 500, {
      error: error.message || "Image generation failed",
    });
  }
}

async function persistUserQuestion({ question, context, profile, passage, inputMode }) {
  const now = new Date().toISOString();
  return db.mutate((data) => {
    const passageContent = passage?.content || "";
    let passageRecord = null;
    if (passageContent) {
      passageRecord =
        data.passages.find((item) => item.content === passageContent) ||
        {
          id: newId("passage"),
          title: passage?.title || "Untitled passage",
          sourceType: "pasted",
          content: passageContent,
          createdAt: now,
          updatedAt: now,
        };
      if (!data.passages.some((item) => item.id === passageRecord.id)) {
        data.passages.push(passageRecord);
      } else {
        passageRecord.updatedAt = now;
      }
    }

    const helpSession = {
      id: newId("help"),
      passageId: passageRecord?.id || null,
      selectedText: context.selectedText,
      readingContext: context,
      state: "explaining",
      profile: profile || defaultProfile(),
      createdAt: now,
      updatedAt: now,
    };
    data.helpSessions.push(helpSession);

    const message = {
      id: newId("msg"),
      helpSessionId: helpSession.id,
      role: "user",
      content: question,
      inputMode,
      createdAt: now,
    };
    data.messages.push(message);

    return {
      passageId: passageRecord?.id || null,
      helpSessionId: helpSession.id,
    };
  });
}

async function upsertPassage({ title, content }) {
  const now = new Date().toISOString();
  return db.mutate((data) => {
    let passage = data.passages.find((item) => item.content === content);
    if (!passage) {
      passage = {
        id: newId("passage"),
        title,
        sourceType: "pasted",
        content,
        createdAt: now,
        updatedAt: now,
      };
      data.passages.push(passage);
    } else {
      passage.title = title || passage.title;
      passage.updatedAt = now;
    }
    return passage;
  });
}

async function persistAssistantResponse({ helpSessionId, response, source }) {
  const now = new Date().toISOString();
  return db.mutate((data) => {
    const messageId = newId("msg");
    data.messages.push({
      id: messageId,
      helpSessionId,
      role: "assistant",
      content: response.answer || "",
      source,
      visualAid: response.visualAid || null,
      cardDraft: response.cardDraft || null,
      createdAt: now,
    });

    if (response.check?.question) {
      data.understandingChecks.push({
        id: newId("check"),
        helpSessionId,
        question: response.check.question,
        type: "multiple_choice",
        choices: response.check.choices || [],
        expectedAnswer: response.check.expectedAnswer || "",
        createdAt: now,
      });
    }

    const session = data.helpSessions.find((item) => item.id === helpSessionId);
    if (session) {
      session.state = "awaiting_check_answer";
      session.updatedAt = now;
    }

    return { messageId };
  });
}

async function persistImage({ prompt, title, image }) {
  const now = new Date().toISOString();
  await db.mutate((data) => {
    data.images.unshift({
      id: newId("image"),
      title: title || "",
      prompt,
      model: image.model,
      mimeType: image.mimeType,
      dataUrl: image.dataUrl,
      createdAt: now,
    });
  });
}

async function callOpenAI({ question, context, profile, conversationHistory }) {
  const model = process.env.OPENAI_MODEL || "gpt-5.5";
  const input = [
    {
      role: "developer",
      content: buildDeveloperPrompt(),
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          userProfile: profile,
          readingContext: context,
          userQuestion: question,
          recentConversation: conversationHistory.slice(-8),
        },
        null,
        2,
      ),
    },
  ];

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      instructions:
        "Return only valid JSON matching the requested schema. Do not wrap it in markdown.",
      input,
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.message || `OpenAI API error ${response.status}`);
  }

  const text = extractOutputText(payload);
  const parsed = parseJsonResponse(text);
  return normalizeAiResponse(parsed, context, question);
}

async function callGemini({ question, context, profile, conversationHistory }) {
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt = JSON.stringify(
    {
      userProfile: profile,
      readingContext: context,
      userQuestion: question,
      recentConversation: conversationHistory.slice(-8),
    },
    null,
    2,
  );

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: buildDeveloperPrompt() }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        response_mime_type: "application/json",
      },
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Gemini API error ${response.status}`);
  }

  const text = extractGeminiText(payload);
  const parsed = parseJsonResponse(text);
  return normalizeAiResponse(parsed, context, question);
}

async function callGeminiImage({ prompt, title }) {
  const model = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const url = `https://generativelanguage.googleapis.com/v1/models/${encodeURIComponent(model)}:generateContent`;
  const finalPrompt = buildImagePrompt(prompt, title);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: finalPrompt }],
        },
      ],
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Gemini image API error ${response.status}`);
  }

  const imagePart = findGeminiImagePart(payload);
  if (!imagePart) {
    throw new Error("Gemini did not return an image");
  }

  const mimeType = imagePart.mimeType || imagePart.mime_type || "image/png";
  const data = imagePart.data;
  return {
    model,
    mimeType,
    dataUrl: `data:${mimeType};base64,${data}`,
  };
}

function buildImagePrompt(prompt, title) {
  return `Create one clear educational image for an English learner.

Purpose: help the learner understand and remember the selected English expression through a concrete visual scene.

Visual title: ${title || "English meaning visual"}

Image requirements:
- Make the meaning obvious at a glance.
- Use a vivid, simple scene, not an abstract poster.
- Show facial expression, body language, action, and setting when relevant.
- Use warm, friendly educational illustration style.
- Avoid long text in the image. If text is necessary, use at most 1-3 short words.
- Do not include watermarks, UI, captions, or explanation paragraphs.
- Square composition.

Prompt from reading context:
${prompt}`;
}

function buildDeveloperPrompt() {
  return `You are ReadCoach, a patient English reading coach for English learners.

Task:
- Explain the selected English word, phrase, sentence, or paragraph based on the original context.
- Help the learner understand meaning, scene, tone, grammar, and memory hooks.
- Keep the first answer concise, concrete, and easy to understand.
- Start with the direct meaning in plain learner-friendly language.
- For a single word, give a simple meaning first, then explain the scene in the original sentence.
- Avoid abstract filler such as "it depends on context", "it contributes to logic", or "selected part".
- Never list unrelated dictionary meanings.
- If conversationMode is "english", answer in simple English.
- Do not correct the user's wording by default in text chat.
- Do not correct the user's wording by default in voice chat.
- Give speaking or wording feedback only if the user explicitly asks for correction, or if the question is clearly about how to say something naturally in English.
- If conversationMode is "native", explain in the user's native language, but keep useful English examples.
- If conversationMode is "mixed", explain mostly in the native language and include one small English practice step.
- Always include one understanding check.
- Include one visual aid idea that can help the learner form a mental image.
- The visual aid must be vivid and concrete, like a small movie still or simple teaching diagram.
- For concrete words, use a realistic scene.
- For emotions, gestures, tone, idioms, or abstract words, use a clear metaphor or mini-scene.
- Do not use generic prompts such as "visualize the word" or "link to context".
- The image prompt must describe who/what is visible, what action happens, facial expression/body language, setting, composition, and what visual detail teaches the meaning.
- Avoid putting long text in the image. If text is useful, use at most 1-3 short words.
- Generate a memory card draft only when useful.

Return JSON with this exact shape:
{
  "answer": {
    "text": "string",
    "language": "string",
    "shortSummary": "string"
  },
  "speakingFeedback": {
    "original": "string",
    "improved": "string",
    "note": "string"
  },
  "visualAid": {
    "title": "string",
    "type": "scene | diagram | contrast | metaphor",
    "description": "one or two learner-friendly sentences explaining the visual idea",
    "imagePrompt": "a vivid image generation prompt with subject, action, expression, setting, composition, and learning focus"
  },
  "understandingCheck": {
    "question": "string",
    "type": "multiple_choice",
    "choices": ["string", "string", "string"],
    "expectedAnswer": "string"
  },
  "suggestedFollowUps": ["string", "string", "string"],
  "cardDraft": {
    "expression": "string",
    "sentence": "string",
    "meaning": "string",
    "hook": "string",
    "related": ["string", "string", "string"]
  }
}`;
}

function normalizeAiResponse(parsed, context, userQuestion = "") {
  const clean = validateAiResponse(parsed);
  const answerText =
    clean.answer.text ||
    "I could not form a clear explanation. Try asking with a little more context.";
  const allowCorrection = userAskedForCorrection(userQuestion);
  const speakingNote = allowCorrection ? clean.speakingFeedback.note : "";

  return {
    answer: speakingNote ? `Speaking note: ${speakingNote}\n\n${answerText}` : answerText,
    check: {
      question:
        clean.understandingCheck.question ||
        `Quick check: What does \`${context.selectedText}\` mean in this sentence?`,
      choices: clean.understandingCheck.choices.length
        ? clean.understandingCheck.choices
        : ["meaning in context", "unrelated meaning", "not sure"],
      expectedAnswer: clean.understandingCheck.expectedAnswer || "meaning in context",
    },
    cardDraft: {
      expression: clean.cardDraft.expression || context.selectedText,
      sentence: clean.cardDraft.sentence || context.containingSentence,
      meaning: clean.cardDraft.meaning || clean.answer.shortSummary || answerText,
      hook: clean.cardDraft.hook || "Connect the expression to the original sentence and scene.",
      related: clean.cardDraft.related,
    },
    visualAid: {
      title: clean.visualAid.title || `Visualize ${context.selectedText}`,
      type: clean.visualAid.type || "scene",
      description:
        clean.visualAid.description ||
        "Create a simple mental image from the original sentence and the expression's feeling.",
      imagePrompt:
        clean.visualAid.imagePrompt ||
        `A simple educational illustration showing the meaning of "${context.selectedText}" in the sentence: ${context.containingSentence}`,
    },
    suggestedFollowUps: clean.suggestedFollowUps.length
      ? clean.suggestedFollowUps
      : ["Can you explain it more simply?", "Give me another example.", "How can I remember this?"],
  };
}

function validateAiResponse(value) {
  const root = isObject(value) ? value : {};
  const answer = isObject(root.answer) ? root.answer : { text: asString(root.answer) };
  const speakingFeedback = isObject(root.speakingFeedback) ? root.speakingFeedback : {};
  const visualAid = isObject(root.visualAid) ? root.visualAid : {};
  const understandingCheck = isObject(root.understandingCheck) ? root.understandingCheck : {};
  const cardDraft = isObject(root.cardDraft) ? root.cardDraft : {};
  const visualType = asString(visualAid.type);

  return {
    answer: {
      text: asString(answer.text),
      language: asString(answer.language),
      shortSummary: asString(answer.shortSummary),
    },
    speakingFeedback: {
      original: asString(speakingFeedback.original),
      improved: asString(speakingFeedback.improved),
      note: asString(speakingFeedback.note),
    },
    visualAid: {
      title: asString(visualAid.title),
      type: ["scene", "diagram", "contrast", "metaphor"].includes(visualType) ? visualType : "scene",
      description: asString(visualAid.description),
      imagePrompt: asString(visualAid.imagePrompt),
    },
    understandingCheck: {
      question: asString(understandingCheck.question),
      type: asString(understandingCheck.type) || "multiple_choice",
      choices: asStringArray(understandingCheck.choices).slice(0, 4),
      expectedAnswer: asString(understandingCheck.expectedAnswer),
    },
    suggestedFollowUps: asStringArray(root.suggestedFollowUps).slice(0, 4),
    cardDraft: {
      expression: asString(cardDraft.expression),
      sentence: asString(cardDraft.sentence),
      meaning: asString(cardDraft.meaning),
      hook: asString(cardDraft.hook),
      related: asStringArray(cardDraft.related).slice(0, 6),
    },
  };
}

function asString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value) {
  return Array.isArray(value) ? value.map(asString).filter(Boolean) : [];
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function userAskedForCorrection(question) {
  return /\b(correct|correction|fix my|improve my|natural way to say|more natural|how (do|should|can) i say|is my english|grammar|pronunciation|wording)\b/i.test(
    question || "",
  );
}

export const __testHooks = {
  normalizeAiResponse,
  userAskedForCorrection,
  validateAiResponse,
};

function extractOutputText(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;
  const parts = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        parts.push(content.text);
      }
    }
  }
  return parts.join("\n").trim();
}

function extractGeminiText(payload) {
  const parts = [];
  for (const candidate of payload.candidates || []) {
    for (const part of candidate.content?.parts || []) {
      if (part.text) parts.push(part.text);
    }
  }
  return parts.join("\n").trim();
}

function findGeminiImagePart(payload) {
  for (const candidate of payload.candidates || []) {
    for (const part of candidate.content?.parts || []) {
      const inlineData = part.inlineData || part.inline_data;
      if (inlineData?.data) return inlineData;
    }
  }
  return null;
}

function parseJsonResponse(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error("Model did not return valid JSON");
  }
}

async function serveStatic(pathname, res) {
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(rootDir, safePath));

  if (!filePath.startsWith(rootDir)) {
    return sendText(res, 403, "Forbidden");
  }

  try {
    const content = await readFile(filePath);
    const contentType = mimeTypes[path.extname(filePath)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  } catch {
    sendText(res, 404, "Not found");
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

async function loadDotEnv(filePath) {
  try {
    const text = await readFile(filePath, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const [key, ...valueParts] = trimmed.split("=");
      if (!key || process.env[key]) continue;
      process.env[key] = valueParts.join("=").replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env is optional.
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function defaultProfile() {
  return {
    level: "Intermediate",
    mode: "english",
    nativeLanguage: "",
  };
}

function normalizeSettings(settings = {}) {
  return {
    level: asSettingString(settings.level, "Intermediate"),
    mode: ["native", "english", "mixed"].includes(settings.mode) ? settings.mode : "english",
    nativeLanguage: asSettingString(settings.nativeLanguage, "Chinese"),
    voiceOutputEnabled:
      typeof settings.voiceOutputEnabled === "boolean" ? settings.voiceOutputEnabled : true,
    transcriptVisible:
      typeof settings.transcriptVisible === "boolean" ? settings.transcriptVisible : true,
    updatedAt: asSettingString(settings.updatedAt, ""),
  };
}

function asSettingString(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function getProvider() {
  return (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? "gemini" : "openai")).toLowerCase();
}

function isProviderConfigured(provider) {
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY);
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  return false;
}

function getProviderModel(provider) {
  if (provider === "gemini") return process.env.GEMINI_MODEL || "gemini-3.5-flash";
  if (provider === "openai") return process.env.OPENAI_MODEL || "gpt-5.5";
  return "local";
}
