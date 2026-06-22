export function extractReadingContext(fullText, selectedText, start, end) {
  const normalized = normalizeText(fullText);
  const safeStart = Number.isFinite(start) ? start : normalized.indexOf(selectedText);
  const paragraphs = splitParagraphs(normalized);
  let runningIndex = 0;
  let currentParagraph = paragraphs[0] || normalized;
  let paragraphIndex = 0;

  for (let index = 0; index < paragraphs.length; index += 1) {
    const paragraph = paragraphs[index];
    const paragraphStart = runningIndex;
    const paragraphEnd = paragraphStart + paragraph.length;
    if (safeStart >= paragraphStart && safeStart <= paragraphEnd) {
      currentParagraph = paragraph;
      paragraphIndex = index;
      break;
    }
    runningIndex = paragraphEnd + 1;
  }

  const sentences = splitSentences(currentParagraph);
  const containingSentence =
    sentences.find((sentence) => sentence.includes(selectedText)) ||
    findNearestSentence(sentences, selectedText) ||
    currentParagraph;
  const sentenceIndex = sentences.indexOf(containingSentence);

  return {
    selectedText,
    containingSentence,
    previousSentence: sentences[sentenceIndex - 1] || "",
    nextSentence: sentences[sentenceIndex + 1] || "",
    currentParagraph,
    previousParagraph: paragraphs[paragraphIndex - 1] || "",
    nextParagraph: paragraphs[paragraphIndex + 1] || "",
    selectionType: detectSelectionType(selectedText),
  };
}

export function generateCoachResponse(question, context, profile) {
  return {
    answer: buildMissingAiMessage(context, profile),
    check: {
      question: "AI is not configured yet. Add a Gemini API key to get a real context-aware explanation.",
      choices: ["Configure Gemini", "Use static demo only", "Ignore context"],
      expectedAnswer: "Configure Gemini",
    },
    cardDraft: {
      expression: context.selectedText,
      sentence: context.containingSentence,
      meaning: "Real meaning requires AI context analysis.",
      hook: "Configure Gemini so the coach can explain this from the original sentence.",
      related: [],
    },
    visualAid: {
      title: `Visual aid needs AI`,
      type: "diagram",
      description: "No image idea is generated in static mode. Gemini needs to read the context and decide what picture would make the meaning clear.",
      imagePrompt: "",
    },
    suggestedFollowUps: [
      "How do I configure Gemini?",
      "Why is AI required here?",
      "What context is sent to AI?",
    ],
  };
}

export function splitParagraphs(text) {
  return normalizeText(text)
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function splitSentences(text) {
  return text.match(/[^.!?]+[.!?]+["')\]]?|[^.!?]+$/g)?.map((item) => item.trim()) || [text];
}

export function normalizeText(text) {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
}

function findNearestSentence(sentences, selectedText) {
  const lower = selectedText.toLowerCase();
  return sentences.find((sentence) => sentence.toLowerCase().includes(lower.split(/\s+/)[0]));
}

function detectSelectionType(text) {
  if (/[.!?]$/.test(text.trim()) || text.split(/\s+/).length > 8) return "sentence";
  if (text.trim().split(/\s+/).length === 1) return "word";
  return "phrase";
}

function buildMissingAiMessage(context, profile) {
  const language =
    profile?.mode === "native" && profile?.nativeLanguage
      ? ` You can ask for the answer in ${profile.nativeLanguage} after Gemini is configured.`
      : "";

  return `I should not guess the meaning of \`${context.selectedText}\` with a script.

To explain this correctly, the app needs to send the selected text and its surrounding sentence to Gemini, then Gemini should decide the meaning from context.

Selected sentence: "${context.containingSentence}"

Please configure GEMINI_API_KEY in .env and run the local server.${language}`;
}
