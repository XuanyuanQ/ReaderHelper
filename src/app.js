const sampleText = `When Clara opened the letter, she gave her brother a sharp look before turning back to the window. He had promised not to tell anyone about the plan, but somehow everyone at dinner already knew.

For a moment, he wore a blank stare, as if the accusation had not reached him yet. Then he shrugged and said that secrets rarely survive in a house where every door is half open.

Clara wanted to argue, but the words caught in her throat. What bothered her most was not that the plan had failed, but that her brother seemed completely unaware of why it mattered.`;

const state = {
  passage: sampleText,
  selection: null,
  messages: [],
  cards: loadCards(),
  lastCheck: null,
  recognition: null,
  isListening: false,
  shouldKeepListening: false,
  voiceDraft: "",
  voiceOutputEnabled: true,
  transcriptVisible: true,
  savePassageTimer: null,
};

const els = {
  passageInput: document.querySelector("#passageInput"),
  readingSurface: document.querySelector("#readingSurface"),
  selectionToolbar: document.querySelector("#selectionToolbar"),
  selectedPreview: document.querySelector("#selectedPreview"),
  questionForm: document.querySelector("#questionForm"),
  questionInput: document.querySelector("#questionInput"),
  conversation: document.querySelector("#conversation"),
  quickActions: document.querySelector("#quickActions"),
  contextBox: document.querySelector("#contextBox"),
  focusTitle: document.querySelector("#focusTitle"),
  sessionState: document.querySelector("#sessionState"),
  cardsList: document.querySelector("#cardsList"),
  resetTextButton: document.querySelector("#resetTextButton"),
  clearCardsButton: document.querySelector("#clearCardsButton"),
  levelSelect: document.querySelector("#levelSelect"),
  modeSelect: document.querySelector("#modeSelect"),
  nativeLanguageInput: document.querySelector("#nativeLanguageInput"),
  voiceInputButton: document.querySelector("#voiceInputButton"),
  voiceOutputButton: document.querySelector("#voiceOutputButton"),
  transcriptToggleButton: document.querySelector("#transcriptToggleButton"),
  voiceStatus: document.querySelector("#voiceStatus"),
  askButton: document.querySelector("#askButton"),
};

async function init() {
  els.passageInput.value = state.passage;
  renderReadingText();
  renderConversation();
  renderCards();
  bindEvents();
  setupSpeechRecognition();
  await loadSettings();
  checkServerStatus();
  await loadCardsFromServer();
  await loadLatestPassage();
  await loadLatestHelpSession();
}

function bindEvents() {
  els.passageInput.addEventListener("input", () => {
    state.passage = els.passageInput.value;
    state.selection = null;
    state.messages = [];
    state.lastCheck = null;
    renderReadingText();
    renderSelection();
    renderConversation();
    schedulePassageSave();
  });

  els.readingSurface.addEventListener("mouseup", captureSelection);
  els.readingSurface.addEventListener("keyup", captureSelection);
  els.readingSurface.addEventListener("touchend", () => setTimeout(captureSelection, 20));

  els.selectionToolbar.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || !state.selection) return;
    const action = button.dataset.action;
    const questionByAction = {
      explain: "What does this mean here?",
      structure: "What is the sentence structure?",
      remember: "How can I remember this?",
    };
    askCoach(questionByAction[action], "quick_action");
  });

  els.questionForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const question = els.questionInput.value.trim();
    if (!question) return;
    askCoach(question, "text");
    els.questionInput.value = "";
  });

  els.quickActions.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-question]");
    if (!button) return;
    askCoach(button.dataset.question, "quick_action");
  });

  els.resetTextButton.addEventListener("click", () => {
    state.passage = sampleText;
    els.passageInput.value = sampleText;
    state.selection = null;
    state.messages = [];
    state.lastCheck = null;
    renderReadingText();
    renderSelection();
    renderConversation();
    saveCurrentPassage();
  });

  els.clearCardsButton.addEventListener("click", () => {
    state.cards = [];
    saveCards();
    renderCards();
    clearCardsOnServer();
  });

  els.voiceInputButton.addEventListener("click", toggleVoiceInput);
  els.voiceOutputButton.addEventListener("click", toggleVoiceOutput);
  els.transcriptToggleButton.addEventListener("click", toggleTranscriptVisibility);
  els.levelSelect.addEventListener("change", saveSettings);
  els.modeSelect.addEventListener("change", saveSettings);
  els.nativeLanguageInput.addEventListener("change", saveSettings);
}

function renderReadingText() {
  const paragraphs = splitParagraphs(state.passage);
  els.readingSurface.innerHTML = paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");
}

function captureSelection() {
  const selection = window.getSelection();
  const selectedText = selection?.toString().trim();

  if (!selection || !selectedText || !els.readingSurface.contains(selection.anchorNode)) {
    return;
  }

  const offsets = getSelectionOffsets(els.readingSurface, selection);
  const context = extractReadingContext(state.passage, selectedText, offsets.start, offsets.end);

  state.selection = {
    selectedText,
    selectionStart: offsets.start,
    selectionEnd: offsets.end,
    context,
  };
  state.messages = [];
  state.lastCheck = null;
  renderSelection();
  renderConversation();
}

function getSelectionOffsets(root, selection) {
  const range = selection.getRangeAt(0);
  const preSelectionRange = document.createRange();
  preSelectionRange.selectNodeContents(root);
  preSelectionRange.setEnd(range.startContainer, range.startOffset);
  const start = normalizeText(preSelectionRange.toString()).length;
  const selectedLength = normalizeText(selection.toString()).length;
  return { start, end: start + selectedLength };
}

function extractReadingContext(fullText, selectedText, start, end) {
  const normalized = normalizeText(fullText);
  const safeStart = Number.isFinite(start) ? start : normalized.indexOf(selectedText);
  const safeEnd = Number.isFinite(end) ? end : safeStart + selectedText.length;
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

function splitParagraphs(text) {
  return normalizeText(text)
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function splitSentences(text) {
  if (window.Intl?.Segmenter) {
    const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
    return [...segmenter.segment(text)].map((item) => item.segment.trim()).filter(Boolean);
  }
  return text.match(/[^.!?]+[.!?]+["')\]]?|[^.!?]+$/g)?.map((item) => item.trim()) || [text];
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

function renderSelection() {
  if (!state.selection) {
    els.selectionToolbar.hidden = true;
    els.contextBox.textContent = "Your selected text and surrounding context will appear here.";
    els.focusTitle.textContent = "Select text to start";
    els.sessionState.textContent = "Idle";
    return;
  }

  const { selectedText, context } = state.selection;
  els.selectionToolbar.hidden = false;
  els.selectedPreview.textContent = `Selected: ${selectedText}`;
  els.focusTitle.textContent = selectedText;
  els.sessionState.textContent = context.selectionType;
  els.contextBox.innerHTML = `
    <strong>Sentence:</strong> ${escapeHtml(context.containingSentence)}
    <br />
    <strong>Selection type:</strong> ${escapeHtml(context.selectionType)}
  `;
}

async function askCoach(question, inputMode) {
  if (!state.selection) {
    addMessage("assistant", "Select text in the reading area first. I need the original context before I can help.", {
      tag: "Coach",
    });
    return;
  }

  addMessage("user", question, { inputMode });
  setCoachBusy(true);
  const response = await getCoachResponse(question, inputMode);
  setCoachBusy(false);
  state.lastCheck = response.check;
  const assistantMessageId = addMessage("assistant", response.answer, {
    serverMessageId: response.messageId,
    tag: response.source === "gemini" || response.source === "openai" ? "AI Coach" : "Setup Needed",
    helpSessionId: response.helpSessionId,
    passageId: response.passageId,
    check: response.check,
    cardDraft: response.cardDraft,
    visualAid: response.visualAid,
    suggestedFollowUps: response.suggestedFollowUps,
  });
  speakAssistantAnswer(response.answer);
  renderConversation();

  if (response.visualAid?.imagePrompt && (response.source === "gemini" || response.source === "openai")) {
    generateVisualImage(assistantMessageId, response.visualAid);
  }
}

async function getCoachResponse(question, inputMode) {
  try {
    const result = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        context: state.selection.context,
        profile: getProfile(),
        passage: {
          title: "Current reading",
          content: state.passage,
        },
        conversationHistory: state.messages.map((message) => ({
          role: message.role,
          content: message.content,
          inputMode: message.metadata?.inputMode,
        })),
        inputMode,
      }),
    });

    if (!result.ok) {
      throw new Error(`Coach API returned ${result.status}`);
    }

    return await result.json();
  } catch {
    return {
      source: "local",
      ...generateCoachResponse(question, state.selection.context, getProfile()),
    };
  }
}

async function checkServerStatus() {
  try {
  const response = await fetch("/api/health");
  if (!response.ok) throw new Error("No server");
  const data = await response.json();
    els.sessionState.textContent = data.aiConfigured ? `${data.provider} ready` : "Demo mode";
  } catch {
    els.sessionState.textContent = "Local file";
  }
}

function setCoachBusy(isBusy) {
  els.sessionState.textContent = isBusy ? "Thinking" : state.selection?.context.selectionType || "Idle";
  els.questionInput.disabled = isBusy;
  els.askButton.disabled = isBusy;
  els.voiceInputButton.disabled = isBusy || !state.recognition;
}

function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    state.recognition = null;
    els.voiceInputButton.disabled = true;
    els.voiceStatus.textContent = "Voice input is not supported in this browser. You can still type questions.";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = getRecognitionLanguage();

  recognition.onstart = () => {
    state.isListening = true;
    state.shouldKeepListening = true;
    state.voiceDraft = "";
    els.voiceInputButton.classList.add("listening");
    els.voiceInputButton.textContent = "Stop";
    els.voiceStatus.textContent = "Listening... click Stop when you finish.";
  };

  recognition.onresult = (event) => {
    let finalText = "";
    let interimText = "";

    for (let index = 0; index < event.results.length; index += 1) {
      const text = event.results[index][0]?.transcript || "";
      if (event.results[index].isFinal) {
        finalText += `${text} `;
      } else {
        interimText += `${text} `;
      }
    }

    state.voiceDraft = finalText.trim() || state.voiceDraft;
    els.questionInput.value = `${state.voiceDraft} ${interimText}`.trim();
  };

  recognition.onerror = (event) => {
    state.isListening = false;
    state.shouldKeepListening = false;
    els.voiceInputButton.classList.remove("listening");
    els.voiceInputButton.textContent = "Mic";
    els.voiceStatus.textContent = `Voice input failed: ${event.error}. You can type instead.`;
  };

  recognition.onend = () => {
    state.isListening = false;
    els.voiceInputButton.classList.remove("listening");
    els.voiceInputButton.textContent = "Mic";

    if (state.shouldKeepListening) {
      try {
        recognition.start();
      } catch {
        els.voiceStatus.textContent = "Voice input paused. Click Mic again to continue.";
      }
      return;
    }

    els.voiceStatus.textContent = "Voice input ready.";
  };

  state.recognition = recognition;
  els.voiceStatus.textContent = "Voice input ready.";
}

function toggleVoiceInput() {
  if (!state.recognition) return;
  if (state.isListening) {
    stopVoiceInput({ send: true });
    return;
  }
  if (!state.selection) {
    els.voiceStatus.textContent = "Select text first, then ask by voice.";
    return;
  }
  state.recognition.lang = getRecognitionLanguage();
  try {
    state.voiceDraft = "";
    els.questionInput.value = "";
    state.recognition.start();
  } catch {
    els.voiceStatus.textContent = "Voice input is already starting. Try again in a moment.";
  }
}

function stopVoiceInput({ send = false } = {}) {
  if (!state.recognition) return;
  state.shouldKeepListening = false;
  const transcript = els.questionInput.value.trim();
  state.recognition.stop();

  if (send && transcript) {
    els.voiceStatus.textContent = "Sending your voice question...";
    askCoach(transcript, "voice");
    els.questionInput.value = "";
    state.voiceDraft = "";
  } else {
    els.voiceStatus.textContent = "Voice input ready.";
  }
}

function toggleVoiceOutput() {
  state.voiceOutputEnabled = !state.voiceOutputEnabled;
  applyVoiceOutputUi();
  if (!state.voiceOutputEnabled && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  saveSettings();
}

function toggleTranscriptVisibility() {
  state.transcriptVisible = !state.transcriptVisible;
  applyTranscriptUi();
  renderConversation();
  saveSettings();
}

function speakAssistantAnswer(text, options = {}) {
  if ((!state.voiceOutputEnabled && !options.force) || !window.speechSynthesis) return;
  const cleanText = text
    .replace(/`/g, "")
    .replace(/\n+/g, " ")
    .replace(/Image prompt.*$/is, "")
    .trim();
  if (!cleanText) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = getSpeechLanguage();
  utterance.rate = 0.95;
  utterance.pitch = 1;
  utterance.onstart = () => {
    els.voiceStatus.textContent = "Reading answer aloud...";
  };
  utterance.onend = () => {
    els.voiceStatus.textContent = "Voice input ready.";
  };
  utterance.onerror = () => {
    els.voiceStatus.textContent = "Voice playback failed. The text answer is still available.";
  };
  window.speechSynthesis.speak(utterance);
}

function getRecognitionLanguage() {
  const mode = els.modeSelect.value;
  if (mode === "english") return "en-US";
  const native = els.nativeLanguageInput.value.trim().toLowerCase();
  if (native.includes("chinese") || native.includes("中文")) return "zh-CN";
  if (native.includes("spanish")) return "es-ES";
  if (native.includes("japanese")) return "ja-JP";
  if (native.includes("korean")) return "ko-KR";
  if (native.includes("french")) return "fr-FR";
  if (native.includes("german")) return "de-DE";
  return "en-US";
}

function getSpeechLanguage() {
  const mode = els.modeSelect.value;
  if (mode === "english") return "en-US";
  return getRecognitionLanguage();
}

function generateCoachResponse(question, context, profile) {
  const lowerQuestion = question.toLowerCase();
  const analysis = analyzeExpression(context.selectedText, context);
  const wantsStructure = lowerQuestion.includes("structure") || lowerQuestion.includes("sentence");
  const wantsMemory = lowerQuestion.includes("remember") || lowerQuestion.includes("memory");
  const wantsSimpler = lowerQuestion.includes("simple");
  const wantsExample = lowerQuestion.includes("example");
  const speakingFeedback = getSpeakingFeedback(question, profile);

  const parts = [];

  if (speakingFeedback) {
    parts.push(`Speaking note: ${speakingFeedback}`);
  }

  if (wantsStructure || context.selectionType === "sentence") {
    parts.push(buildStructureExplanation(context, profile));
  } else if (wantsMemory) {
    parts.push(buildMemoryExplanation(analysis, context, profile));
  } else if (wantsExample) {
    parts.push(buildExampleExplanation(analysis, context, profile));
  } else if (wantsSimpler) {
    parts.push(buildSimpleExplanation(analysis, context, profile));
  } else {
    parts.push(buildMeaningExplanation(analysis, context, profile));
  }

  const check = buildUnderstandingCheck(analysis, context);
  const cardDraft = buildCardDraft(analysis, context);
  const suggestedFollowUps = [
    "Can you explain it more simply?",
    "Give me another example.",
    "How can I remember this?",
  ];

  return {
    answer: parts.join("\n\n"),
    check,
    cardDraft,
    suggestedFollowUps,
  };
}

function analyzeExpression(selectedText, context) {
  const expression = selectedText.trim();
  const lower = expression.toLowerCase();
  const sentence = context.containingSentence;
  const sentenceLower = sentence.toLowerCase();

  const known = [
    {
      test: () => lower.includes("sharp look") || (lower === "sharp" && sentenceLower.includes("look")),
      meaning: "a strict, warning, critical, or unhappy look",
      why: "`sharp` describes the feeling of the look. It feels direct and a little painful, not gentle.",
      scene: "Imagine someone's eyes feeling like a pointed needle: quick, direct, and uncomfortable.",
      related: ["sharp tone", "sharp reply", "sharp criticism"],
      choices: ["gentle", "unhappy or warning", "sleepy"],
      expected: "unhappy or warning",
    },
    {
      test: () => lower.includes("blank stare") || (lower === "blank" && sentenceLower.includes("stare")),
      meaning: "a look with no clear reaction, often because someone is confused or shocked",
      why: "`blank` suggests the face looks empty, as if no thought or response has appeared yet.",
      scene: "Picture someone hearing surprising news and looking back with an empty, frozen face.",
      related: ["blank expression", "blank face", "stare blankly"],
      choices: ["clear understanding", "no reaction or confusion", "strong anger"],
      expected: "no reaction or confusion",
    },
    {
      test: () => lower.includes("shrug") || sentenceLower.includes("shrug"),
      meaning: "to raise your shoulders to show you do not know, do not care, or do not want to explain",
      why: "The gesture carries attitude. In this sentence, it makes him seem casual or unconcerned.",
      scene: "Imagine someone lifting both shoulders as if saying, 'I don't know' or 'What can I do?'",
      related: ["shrug off", "give a shrug", "shrug and say"],
      choices: ["show confidence", "show uncertainty or indifference", "show panic"],
      expected: "show uncertainty or indifference",
    },
    {
      test: () => lower.includes("caught in her throat") || sentenceLower.includes("caught in her throat"),
      meaning: "she wanted to speak, but emotion stopped her words from coming out",
      why: "The phrase connects speech with a physical feeling in the throat when someone is upset.",
      scene: "Picture words getting stuck before they can leave someone's mouth.",
      related: ["voice caught", "choke back words", "at a loss for words"],
      choices: ["she spoke loudly", "she could not speak easily", "she forgot the language"],
      expected: "she could not speak easily",
    },
  ];

  const match = known.find((item) => item.test());
  if (match) return { expression, ...match };

  const fallbackMeaning =
    context.selectionType === "word"
      ? "the meaning depends on this sentence, so focus on how the word changes the scene or logic"
      : "this expression should be understood as a unit inside the sentence, not as isolated words";

  return {
    expression,
    meaning: fallbackMeaning,
    why: `In the sentence "${context.containingSentence}", the selected part contributes to the author's exact scene, tone, or logic.`,
    scene: "Link the expression to the original sentence first, then remember the feeling or function it creates there.",
    related: ["context meaning", "natural usage", "original sentence"],
    choices: ["isolated dictionary meaning", "meaning in this sentence", "unrelated meaning"],
    expected: "meaning in this sentence",
  };
}

function buildMeaningExplanation(analysis, context, profile) {
  const prefix = modePrefix(profile);
  return `${prefix}${wrapExpression(analysis.expression)} means ${analysis.meaning} here.\n\nWhy: ${analysis.why}\n\nOriginal sentence: "${context.containingSentence}"`;
}

function buildSimpleExplanation(analysis, context, profile) {
  return `${modePrefix(profile)}Simple version: ${wrapExpression(analysis.expression)} means ${analysis.meaning}.\n\nDo not memorize it as isolated words. Connect it to this sentence: "${context.containingSentence}"`;
}

function buildMemoryExplanation(analysis, context, profile) {
  return `${modePrefix(profile)}Memory hook: ${analysis.scene}\n\nWhen you meet ${wrapExpression(analysis.expression)} again, first recall the scene, then recall the translation or definition.`;
}

function buildExampleExplanation(analysis, context, profile) {
  const related = analysis.related.join(", ");
  return `${modePrefix(profile)}Another example: "His ${analysis.related[0] || analysis.expression} made the room go quiet."\n\nRelated expressions: ${related}.\n\nUse these as a small family, not separate facts.`;
}

function buildStructureExplanation(context, profile) {
  const sentence = context.containingSentence;
  const subject = sentence.match(/^([^,]+?)\s+(gave|wore|shrugged|wanted|opened|had|seemed|said)\b/i)?.[1] || "the main subject";
  const verb = sentence.match(/\b(gave|wore|shrugged|wanted|opened|promised|knew|said|bothered|seemed)\b/i)?.[1] || "the main verb";
  return `${modePrefix(profile)}Sentence structure:\n\nMain subject: ${subject}\nMain verb: ${verb}\nSelected part: ${context.selectedText}\n\nSimpler rewrite: ${simplifySentence(sentence)}`;
}

function simplifySentence(sentence) {
  return sentence
    .replace("before turning back to the window", "and then turned back to the window")
    .replace("as if the accusation had not reached him yet", "as if he had not understood the accusation yet")
    .replace("What bothered her most was not that", "The main thing that bothered her was not that");
}

function getSpeakingFeedback(question, profile) {
  if (profile.mode === "native") return "";
  if (/why\s+\w+\s+means\b/i.test(question)) {
    return `A more natural question is: "Why does ${question.match(/why\s+(\w+)/i)?.[1] || "this"} mean that here?"`;
  }
  if (/what means/i.test(question)) {
    return `A more natural question is: "What does this mean?"`;
  }
  return "";
}

function modePrefix(profile) {
  if (profile.mode === "native") {
    return `Answering in ${profile.nativeLanguage || "your native language"} mode. `;
  }
  if (profile.mode === "mixed") {
    return "Mixed mode: I will explain clearly and keep one small English practice step. ";
  }
  return "";
}

function buildUnderstandingCheck(analysis) {
  return {
    question: `Quick check: In this sentence, does ${wrapExpression(analysis.expression)} suggest ${analysis.choices.join(", or ")}?`,
    choices: analysis.choices,
    expectedAnswer: analysis.expected,
  };
}

function buildCardDraft(analysis, context) {
  return {
    expression: analysis.expression,
    sentence: context.containingSentence,
    meaning: analysis.meaning,
    hook: analysis.scene,
    related: analysis.related,
  };
}

function addMessage(role, content, metadata = {}) {
  const message = {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
    metadata,
  };
  state.messages.push(message);
  renderConversation();
  return message.id;
}

function renderConversation() {
  if (!state.selection) {
    els.conversation.innerHTML = `<div class="empty-state">Select text in the reading area to begin a coaching session.</div>`;
    return;
  }

  if (state.messages.length === 0) {
    els.conversation.innerHTML = `<div class="empty-state">Ask a question or choose an action. The coach will use the original sentence, not just the selected words.</div>`;
    return;
  }

  els.conversation.innerHTML = state.messages.map(renderMessage).join("");
  els.conversation.scrollTop = els.conversation.scrollHeight;
  bindDynamicButtons();
}

function renderMessage(message) {
  const tag = message.role === "assistant" ? message.metadata.tag || "Coach" : "You";
  const checkHtml = message.metadata.check ? renderCheck(message.metadata.check) : "";
  const visualHtml = message.metadata.visualAid ? renderVisualAid(message.metadata.visualAid) : "";
  const cardHtml = message.metadata.cardDraft ? renderCardAction(message.metadata.cardDraft) : "";
  const contentHtml =
    message.role === "assistant" && !state.transcriptVisible
      ? renderHiddenTranscript(message)
      : formatText(message.content);
  return `
    <article class="message ${message.role}">
      <div class="meta">${escapeHtml(tag)}</div>
      ${contentHtml}
      ${visualHtml}
      ${checkHtml}
      ${cardHtml}
    </article>
  `;
}

function renderHiddenTranscript(message) {
  return `
    <div class="hidden-transcript">
      <strong>Transcript hidden</strong>
      <p>Listen first. Turn Text On when you want to read the answer.</p>
      <button type="button" data-replay-message="${escapeHtml(message.id)}">Replay audio</button>
    </div>
  `;
}

function renderVisualAid(visualAid) {
  const imageHtml = visualAid.imageDataUrl
    ? `<img class="generated-image" src="${escapeHtml(visualAid.imageDataUrl)}" alt="${escapeHtml(visualAid.title || "Generated visual aid")}" />`
    : `<div class="visual-placeholder">
        <span>${visualAid.isGenerating ? "Generating" : "Image"}</span>
        <small>${visualAid.error ? "failed" : visualAid.isGenerating ? "please wait" : "not generated yet"}</small>
      </div>`;

  return `
    <div class="visual-aid">
      <div class="visual-thumb">
        ${imageHtml}
      </div>
      <div>
        <strong>${escapeHtml(visualAid.title || "Visual aid")}</strong>
        <p>${escapeHtml(visualAid.description || "")}</p>
        ${visualAid.error ? `<p class="visual-error">${escapeHtml(visualAid.error)}</p>` : ""}
        <details>
          <summary>Image prompt</summary>
          <p>${escapeHtml(visualAid.imagePrompt || "")}</p>
        </details>
      </div>
    </div>
  `;
}

async function generateVisualImage(messageId, visualAid) {
  updateMessageVisualAid(messageId, { isGenerating: true, error: "" });

  try {
    const response = await fetch("/api/visual/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: visualAid.title,
        prompt: visualAid.imagePrompt,
      }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || `Image generation failed with ${response.status}`);
    }

    updateMessageVisualAid(messageId, {
      isGenerating: false,
      imageDataUrl: payload.dataUrl,
      error: "",
    });
    persistMessageVisualAid(messageId);
  } catch (error) {
    updateMessageVisualAid(messageId, {
      isGenerating: false,
      error: error.message || "Image generation failed.",
    });
  }
}

function updateMessageVisualAid(messageId, patch) {
  const message = state.messages.find((item) => item.id === messageId);
  if (!message?.metadata?.visualAid) return;
  message.metadata.visualAid = {
    ...message.metadata.visualAid,
    ...patch,
  };
  renderConversation();
}

async function persistMessageVisualAid(messageId) {
  const message = state.messages.find((item) => item.id === messageId);
  const serverMessageId = message?.metadata?.serverMessageId;
  if (!serverMessageId || !message.metadata.visualAid) return;

  try {
    await fetch(`/api/messages/${encodeURIComponent(serverMessageId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visualAid: message.metadata.visualAid,
      }),
    });
  } catch {
    // Static page mode cannot persist message image updates.
  }
}

function renderCheck(check) {
  return `
    <div class="check-box">
      <strong>${escapeHtml(check.question)}</strong>
      <div class="check-options">
        ${check.choices
          .map((choice) => `<button type="button" data-check-answer="${escapeHtml(choice)}">${escapeHtml(choice)}</button>`)
          .join("")}
      </div>
    </div>
  `;
}

function renderCardAction(cardDraft) {
  return `
    <div class="check-box">
      <strong>Ready to save as a memory card?</strong>
      <div class="check-options">
        <button type="button" data-save-card='${escapeHtml(JSON.stringify(cardDraft))}'>Save card</button>
      </div>
    </div>
  `;
}

function bindDynamicButtons() {
  els.conversation.querySelectorAll("[data-check-answer]").forEach((button) => {
    button.addEventListener("click", () => {
      const answer = button.dataset.checkAnswer;
      evaluateCheck(answer);
    });
  });

  els.conversation.querySelectorAll("[data-save-card]").forEach((button) => {
    button.addEventListener("click", () => {
      const draft = JSON.parse(button.dataset.saveCard);
      saveCardDraft(draft);
    });
  });

  els.conversation.querySelectorAll("[data-replay-message]").forEach((button) => {
    button.addEventListener("click", () => {
      const message = state.messages.find((item) => item.id === button.dataset.replayMessage);
      if (message) speakAssistantAnswer(message.content, { force: true });
    });
  });
}

function evaluateCheck(answer) {
  if (!state.lastCheck) return;
  const expected = state.lastCheck.expectedAnswer.toLowerCase();
  const isCorrect = answer.toLowerCase() === expected;
  addMessage("user", answer, { inputMode: "quick_action" });
  addMessage(
    "assistant",
    isCorrect
      ? `Yes. You caught the meaning in context. Now try to remember the scene, not just the translation.`
      : `Not quite. In this sentence, the better answer is "${state.lastCheck.expectedAnswer}". Look back at the original sentence and notice the tone around the expression.`,
    { tag: "Check" },
  );
}

async function saveCardDraft(draft) {
  const lastAssistantMessage = [...state.messages].reverse().find((item) => item.role === "assistant");
  const localCard = {
    id: crypto.randomUUID(),
    helpSessionId: lastAssistantMessage?.metadata?.helpSessionId || null,
    passageId: lastAssistantMessage?.metadata?.passageId || null,
    ...draft,
    createdAt: new Date().toISOString(),
  };

  state.cards.unshift(localCard);
  saveCards();
  renderCards();
  addMessage("assistant", `Saved ${wrapExpression(draft.expression)} as a memory card.`, { tag: "Card" });

  try {
    const response = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(localCard),
    });
    if (response.ok) {
      const payload = await response.json();
      if (payload.card) {
        state.cards = [payload.card, ...state.cards.filter((card) => card.id !== localCard.id)];
        saveCards();
        renderCards();
      }
    }
  } catch {
    // Static page mode keeps localStorage as a fallback.
  }
}

function renderCards() {
  if (state.cards.length === 0) {
    els.cardsList.innerHTML = `<div class="empty-state">No cards yet. Save one from a coaching response.</div>`;
    return;
  }

  els.cardsList.innerHTML = state.cards
    .map(
      (card) => `
        <article class="memory-card">
          <h3>${escapeHtml(card.expression)}</h3>
          <dl>
            <dt>Original sentence</dt>
            <dd>${escapeHtml(card.sentence)}</dd>
            <dt>Meaning here</dt>
            <dd>${escapeHtml(card.meaning)}</dd>
            <dt>Memory hook</dt>
            <dd>${escapeHtml(card.hook)}</dd>
            <dt>Related</dt>
            <dd>${escapeHtml(card.related.join(", "))}</dd>
          </dl>
        </article>
      `,
    )
    .join("");
}

function getProfile() {
  return {
    level: els.levelSelect.value,
    mode: els.modeSelect.value,
    nativeLanguage: els.nativeLanguageInput.value.trim(),
  };
}

async function loadSettings() {
  try {
    const response = await fetch("/api/settings");
    if (!response.ok) return;
    const payload = await response.json();
    applySettings(payload.settings);
  } catch {
    const local = loadLocalSettings();
    if (local) applySettings(local);
  }
}

function applySettings(settings = {}) {
  if (settings.level) els.levelSelect.value = settings.level;
  if (settings.mode) els.modeSelect.value = settings.mode;
  if (settings.nativeLanguage) els.nativeLanguageInput.value = settings.nativeLanguage;
  if (typeof settings.voiceOutputEnabled === "boolean") {
    state.voiceOutputEnabled = settings.voiceOutputEnabled;
  }
  if (typeof settings.transcriptVisible === "boolean") {
    state.transcriptVisible = settings.transcriptVisible;
  }
  applyVoiceOutputUi();
  applyTranscriptUi();
}

function applyVoiceOutputUi() {
  els.voiceOutputButton.setAttribute("aria-pressed", String(state.voiceOutputEnabled));
  els.voiceOutputButton.classList.toggle("muted", !state.voiceOutputEnabled);
  els.voiceOutputButton.textContent = state.voiceOutputEnabled ? "Speak" : "Muted";
}

function applyTranscriptUi() {
  els.transcriptToggleButton.setAttribute("aria-pressed", String(state.transcriptVisible));
  els.transcriptToggleButton.classList.toggle("muted", !state.transcriptVisible);
  els.transcriptToggleButton.textContent = state.transcriptVisible ? "Text On" : "Hidden";
}

async function saveSettings() {
  const settings = {
    level: els.levelSelect.value,
    mode: els.modeSelect.value,
    nativeLanguage: els.nativeLanguageInput.value.trim(),
    voiceOutputEnabled: state.voiceOutputEnabled,
    transcriptVisible: state.transcriptVisible,
  };
  localStorage.setItem("readcoach.settings", JSON.stringify(settings));
  try {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
  } catch {
    // Static page mode uses localStorage.
  }
}

function loadLocalSettings() {
  try {
    return JSON.parse(localStorage.getItem("readcoach.settings") || "null");
  } catch {
    return null;
  }
}

function loadCards() {
  try {
    return JSON.parse(localStorage.getItem("readcoach.cards") || "[]");
  } catch {
    return [];
  }
}

function saveCards() {
  localStorage.setItem("readcoach.cards", JSON.stringify(state.cards));
}

async function loadCardsFromServer() {
  try {
    const response = await fetch("/api/cards");
    if (!response.ok) return;
    const payload = await response.json();
    if (Array.isArray(payload.cards)) {
      state.cards = payload.cards;
      saveCards();
      renderCards();
    }
  } catch {
    // Static page mode uses localStorage.
  }
}

async function loadLatestPassage() {
  try {
    const response = await fetch("/api/passages/latest");
    if (!response.ok) return;
    const payload = await response.json();
    if (payload.passage?.content) {
      state.passage = payload.passage.content;
      els.passageInput.value = state.passage;
      state.selection = null;
      state.messages = [];
      state.lastCheck = null;
      renderReadingText();
      renderSelection();
      renderConversation();
    }
  } catch {
    // Static page mode keeps the built-in sample.
  }
}

async function loadLatestHelpSession() {
  try {
    const response = await fetch("/api/help-sessions/latest");
    if (!response.ok) return;
    const payload = await response.json();
    if (!payload.session || !Array.isArray(payload.messages) || payload.messages.length === 0) return;

    state.selection = {
      selectedText: payload.session.selectedText,
      context: payload.session.readingContext,
      selectionStart: 0,
      selectionEnd: 0,
    };
    state.messages = payload.messages.map((message) => serverMessageToUiMessage(message, payload.checks || []));
    const latestCheck = [...(payload.checks || [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (latestCheck) {
      state.lastCheck = {
        question: latestCheck.question,
        choices: latestCheck.choices || [],
        expectedAnswer: latestCheck.expectedAnswer || "",
      };
    }
    renderSelection();
    renderConversation();
  } catch {
    // Static page mode has no persisted help session.
  }
}

function serverMessageToUiMessage(message, checks) {
  const isAssistant = message.role === "assistant";
  const latestCheck = isAssistant
    ? [...checks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    : null;

  return {
    id: crypto.randomUUID(),
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
    metadata: isAssistant
      ? {
          serverMessageId: message.id,
          tag: message.source === "gemini" || message.source === "openai" ? "AI Coach" : "Setup Needed",
          helpSessionId: message.helpSessionId,
          check: latestCheck
            ? {
                question: latestCheck.question,
                choices: latestCheck.choices || [],
                expectedAnswer: latestCheck.expectedAnswer || "",
              }
            : null,
          visualAid: message.visualAid || null,
          cardDraft: message.cardDraft || null,
        }
      : {
          inputMode: message.inputMode || "text",
        },
  };
}

function schedulePassageSave() {
  clearTimeout(state.savePassageTimer);
  state.savePassageTimer = setTimeout(saveCurrentPassage, 500);
}

async function saveCurrentPassage() {
  const content = state.passage.trim();
  if (!content) return;
  try {
    await fetch("/api/passages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Current reading",
        content,
      }),
    });
  } catch {
    // Static page mode does not persist passages.
  }
}

async function clearCardsOnServer() {
  try {
    await fetch("/api/cards", { method: "DELETE" });
  } catch {
    // Static page mode uses localStorage.
  }
}

function normalizeText(text) {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
}

function wrapExpression(expression) {
  return `\`${expression}\``;
}

function formatText(text) {
  return text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br />").replace(/`([^`]+)`/g, "<strong>$1</strong>")}</p>`)
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

init();
