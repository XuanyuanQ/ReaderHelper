# AI English Reading Coach Product Requirements

## 1. Product Summary

This product is an AI reading assistant for English learners. It helps users understand unfamiliar words, phrases, sentence structures, and implied meanings while reading English content.

The core experience is:

> During reading, the user selects a word, phrase, sentence, or paragraph, asks a question by voice, and the AI answers based on the original context. The user can keep asking follow-up questions until they understand. At the end, the system can save the explanation as a context-based memory card.

The product is not a dictionary, translation plugin, or generic AI chatbot. Its purpose is to help learners build understanding and memory through context.

## 2. Target Users

Primary users:

- English learners reading English materials.
- High school and university students.
- Learners preparing for English exams such as IELTS, TOEFL, GRE, Cambridge English, Duolingo English Test, or school exams.
- Learners reading English novels, articles, textbooks, graded readers, or exam passages.
- Learners who want to use English conversation while reading to improve speaking confidence.

Common user pain points:

- They know the dictionary meaning of a word but still cannot understand the sentence.
- They can translate every word but cannot understand the author's real meaning.
- They forget new words because they memorize isolated translations instead of understanding usage in context.
- They are confused by phrases, idioms, tone, collocations, pronouns, long sentences, and implied meanings.
- They do not know how to ask a teacher when reading alone.

## 3. Product Positioning

Positioning:

> A voice-based AI reading coach that helps English learners understand and remember expressions in context.

Differentiation:

- Not just word translation.
- Not just flashcard generation.
- Not just AI voice chat.
- The key value is context-aware explanation plus follow-up dialogue plus understanding verification.

Core promise:

> Help learners understand why an expression means what it means in this sentence, and help them remember it through context, scene, tone, and usage.

The user can choose how to communicate with the AI:

- Use their native language when they need fast, low-friction understanding.
- Use English when they want extra speaking practice while reading.
- Mix English and their native language when they are not confident enough for full English conversation.

## 4. Core Concept

The product is built around four ideas:

### 4.1 During Reading

The assistant works inside or next to the user's reading flow.

Users should not need to copy text into another app manually. The product should support selecting text directly from the reading content.

MVP reading sources:

- A web reading page inside the product.
- Pasted English text.

Future reading sources:

- Browser extension for webpages.
- PDF documents.
- EPUB files.
- Online exam passages.

### 4.2 Based on Original Context

The AI must not explain only the selected word. It must use the surrounding context.

When a user selects text, the system should collect:

- Selected text.
- Full sentence containing the selected text.
- Previous and next sentences.
- Current paragraph.
- Optional previous and next paragraphs.
- Article title if available.
- User's English level and learning goal.

Example:

If the user selects `sharp`, the AI must distinguish:

- `sharp knife`: physically sharp.
- `sharp look`: strict, angry, warning, or unfriendly look.
- `sharp increase`: sudden and large increase.
- `sharp mind`: intelligent and quick-thinking.
- `sharp pain`: intense pain.

### 4.3 Voice-Based Dialogue

The user can ask questions naturally by voice.

Example questions:

- What does this mean?
- Why does this word mean that here?
- Can you explain it more simply?
- What is the sentence structure?
- What does this pronoun refer to?
- Is this formal or casual?
- What emotion does this phrase carry?
- How can I remember this?
- Give me another example.
- I still do not understand.

The AI should answer by voice and show a short text transcript.

Voice is used to reduce friction and make the experience feel like asking a teacher while reading.

Users should be able to choose their conversation language:

- Native-language mode: AI explains in the user's native language while preserving useful English examples.
- English mode: AI explains in simple English and encourages the user to answer in English.
- Mixed mode: AI primarily explains in the native language but asks short English follow-up questions.

English mode should support speaking practice without turning the product into a general speaking app. The conversation must stay anchored to the reading content.

### 4.4 Understanding Loop

The product should not end after one answer.

The intended loop:

1. User selects text.
2. User asks a question.
3. AI explains based on context.
4. AI asks a short check question.
5. User answers by voice or tap.
6. AI judges whether the user understood.
7. If not understood, AI explains again using a different method.
8. If understood, AI summarizes and optionally saves a memory card.

The goal is a closed understanding loop, not a one-time answer.

## 5. MVP Scope

The MVP should validate whether users find voice-based contextual explanation more helpful than normal dictionary lookup or translation.

### 5.1 MVP Features

#### Text Reading Area

Users can paste or load an English passage.

Requirements:

- Show readable English text.
- Allow users to select a word, phrase, sentence, or paragraph.
- Preserve paragraph structure.

#### Selection Toolbar

After text selection, show a small floating toolbar.

Actions:

- Ask AI.
- Explain meaning.
- Break down sentence.
- Help me remember.

#### Voice Question Input

Users can press a microphone button and ask a question.

Requirements:

- Convert speech to text.
- Show recognized question before or during AI response.
- Allow text input fallback.
- In English mode, give wording or speaking feedback only when the user explicitly asks for correction.

#### Context-Aware AI Answer

The AI answer should include:

- Meaning in this context.
- Simple explanation in the user's chosen explanation language.
- Optional simple English explanation.
- Why this expression is used here.
- Common misunderstanding if relevant.
- Scene, tone, or image-based memory hook if relevant.
- Visual aid suggestion, such as a scene image, diagram, contrast image, or metaphor image. The visual suggestion must be generated by AI from context, not keyword rules.

#### Follow-Up Dialogue

Users can continue asking follow-up questions.

Requirements:

- Keep conversation state for the selected text.
- Use previous AI answers and user questions.
- Provide quick follow-up buttons:
  - Simpler
  - Example
  - Sentence structure
  - Similar words
  - How to remember
  - I still do not understand

#### English Speaking Practice

When users choose English mode or mixed mode, the product should help them practice spoken English while staying focused on reading comprehension.

Requirements:

- Encourage the user to ask follow-up questions in English.
- Accept imperfect English and infer the user's intent.
- Give short corrections only when helpful.
- Do not correct typed wording by default.
- Give corrections only when the user asks for wording feedback.
- Prefer natural alternatives over formal grammar lectures.
- Ask short spoken check questions that the user can answer in English.
- Avoid turning the session into unrelated free conversation.

Example:

User says:

```text
Why sharp means angry here?
```

AI may briefly respond:

```text
Good question. A more natural way to ask is: "Why does sharp mean angry here?"

Now, about the phrase: in `sharp look`, sharp describes the feeling of the look. It feels direct, critical, or unfriendly.
```

#### Understanding Check

After an explanation, AI should ask a small check question.

Examples:

- In this sentence, does `sharp look` mean a kind look, an angry look, or a sleepy look?
- What does `it` refer to here?
- Which part is the main verb?
- If you had to explain this phrase in your own words, how would you say it?

Requirements:

- User can answer by voice or tap.
- AI gives feedback.
- AI should not shame the user for wrong answers.
- AI should explain again if the user is wrong or unsure.

#### Memory Card

After the user understands, the system can generate a memory card.

Card fields:

- Original sentence.
- Target word or phrase.
- Meaning in this context.
- Memory scene or hook.
- Common collocations or related expressions.
- One new example sentence.
- User's own note, optional.

Example:

Target:

```text
sharp look
```

Original sentence:

```text
She gave him a sharp look.
```

Meaning:

```text
A strict, warning, or angry look.
```

Memory hook:

```text
Think of the look as something sharp, like a needle. It feels unfriendly and a little painful.
```

Related expressions:

```text
sharp tone, sharp reply, sharp criticism
```

### 5.2 Out of Scope for MVP

The first version should not include:

- Full spaced repetition system.
- Full Anki replacement.
- Multi-language learning.
- Netflix or YouTube support.
- PDF parsing.
- EPUB reader.
- Large vocabulary database.
- Social features.
- Course marketplace.
- AI image generation.
- Complex user analytics.

These can be considered later only after the core understanding loop is validated.

## 6. Key User Flows

### 6.1 Word or Phrase Understanding Flow

1. User reads a passage.
2. User selects `blank stare`.
3. Floating toolbar appears.
4. User taps microphone and asks: "What does this mean here?"
5. AI answers:
   - `blank stare` means someone looks at you with no expression or reaction.
   - It often means the person is confused, surprised, or does not understand.
   - `blank` here means the face looks empty, like nothing is happening in the mind.
6. AI asks:
   - "In this sentence, does the person understand what happened?"
7. User answers.
8. AI confirms or explains again.
9. User saves memory card.

### 6.2 Long Sentence Breakdown Flow

1. User selects a long sentence.
2. User asks: "I know the words, but I do not understand the sentence."
3. AI identifies:
   - Main subject.
   - Main verb.
   - Object or complement.
   - Modifier clauses.
   - Pronoun references.
4. AI rewrites the sentence in simpler English.
5. AI gives an explanation in the user's chosen language.
6. AI checks:
   - "Which part is the main action of the sentence?"

### 6.3 Memory Flow

1. User finishes understanding a word or phrase.
2. AI asks: "Save this as a memory card?"
3. User confirms.
4. System generates card.
5. User can review saved cards later.

## 7. AI Behavior Requirements

The AI should behave like a patient reading teacher, not a dictionary.

### 7.1 Answer Style

Answers should be:

- Short at first.
- Based on context.
- Learner-friendly.
- In the user's chosen explanation language, with English examples where useful.
- Conversational but not childish.
- Focused on understanding and memory.

The AI should avoid:

- Listing too many dictionary definitions.
- Giving long grammar lectures unless requested.
- Translating mechanically.
- Ignoring the original sentence.
- Pretending the user understood when they did not.

### 7.2 Explanation Framework

For selected words or phrases, the AI should usually explain:

1. Meaning in this sentence.
2. Why it means that here.
3. Scene, tone, or emotion.
4. Common misunderstanding.
5. How to remember.
6. One check question.

For selected sentences, the AI should usually explain:

1. Main sentence structure.
2. Difficult grammar point if any.
3. Pronoun or reference resolution.
4. Simpler rewrite.
5. Explanation in the user's chosen language.
6. One check question.

### 7.3 Understanding Check

The AI should ask lightweight questions, not exam-style questions.

Good checks:

- Multiple choice.
- Simple paraphrase.
- Ask what a pronoun refers to.
- Ask the learner to choose the correct tone.

Bad checks:

- Long written exercises.
- Abstract grammar terminology without need.
- Questions unrelated to the selected text.

## 8. Functional Requirements

### 8.1 Text Selection

- The system must detect selected text.
- The system must identify the sentence containing the selection.
- The system should capture nearby context.

### 8.2 Conversation

- The system must create a conversation session for each selected item.
- The system must preserve follow-up context.
- The system must allow switching between voice and typed input.

### 8.3 Voice

- The system must support speech-to-text for user questions.
- The system must support text-to-speech for AI answers.
- The user must be able to replay AI audio.
- The user must be able to mute voice output.
- In English mode, the system should store the recognized user question and optional correction for review.

### 8.4 Memory Cards

- The system must allow users to save a generated card.
- The system must allow users to edit the card before saving.
- The system must show saved cards in a history page.

### 8.5 User Profile

The system should allow users to choose:

- Native language.
- English level.
- Learning goal.
- Preferred explanation language.
- Preferred conversation mode.
- Voice output on or off.

Conversation modes:

- Native language: fastest understanding.
- English: reading support plus speaking practice.
- Mixed: native-language explanations with short English practice.

Suggested English levels:

- Beginner.
- Intermediate.
- Advanced.
- Cambridge English.
- Duolingo English Test.
- IELTS.
- TOEFL.
- GRE.
- School exam.

## 9. Non-Functional Requirements

### 9.1 Speed

- Initial explanation should start quickly.
- Voice response should feel conversational.
- If full answer generation is slow, show partial text first.

### 9.2 Privacy

- The system should clearly tell users when selected text is sent to AI.
- The system should avoid uploading full documents unless necessary.
- Users should be able to delete history and memory cards.

### 9.3 Reliability

- If speech recognition fails, users can type.
- If AI voice playback fails, text should still be shown.
- If AI cannot confidently explain something, it should say so and ask for more context.

## 10. Success Metrics

MVP success should be measured by learning usefulness, not just usage.

Possible metrics:

- Percentage of explanations followed by a successful understanding check.
- Percentage of users who ask at least one follow-up question.
- Percentage of users who choose English or mixed conversation mode.
- Percentage of selected items saved as memory cards.
- User rating after explanation: "Did this help you understand?"
- User rating after English-mode conversations: "Did this help you practice speaking?"
- 1-day or 7-day return rate.
- Review accuracy: whether users can recognize saved expressions later.

Qualitative signals:

- Users say "I finally understood this."
- Users prefer it over dictionary lookup for phrases and difficult sentences.
- Users use follow-up questions naturally.
- Users save fewer but better memory cards.

## 11. Example AI Interaction

Original text:

```text
She gave him a sharp look before turning back to the window.
```

Selected text:

```text
sharp look
```

User asks:

```text
What does this mean here?
```

AI answer:

```text
Here, `sharp look` does not mean a physically sharp look.

In this sentence, `sharp` means strict, angry, or warning. A `sharp look` is a look that feels unfriendly or critical.

You can remember it like this: the look feels sharp, almost like a needle. It is not gentle. It creates pressure.

Quick check: in this sentence, is her attitude more gentle, afraid, or unhappy?
```

User answers:

```text
Unhappy.
```

AI response:

```text
Yes. It suggests she is unhappy, warning him, or criticizing him.

Small speaking note: you can also say, "She looked at him sharply."

When you see `sharp tone`, `sharp reply`, or `sharp criticism`, think of the same feeling: direct, critical, and not very friendly.

Do you want to save this as a memory card?
```

Generated card:

```text
Original sentence:
She gave him a sharp look before turning back to the window.

Expression:
sharp look

Meaning:
A strict, warning, critical, or unhappy look.

Memory hook:
The look feels sharp, like a needle. It creates pressure and does not feel friendly.

Related:
sharp tone, sharp reply, sharp criticism
```

## 12. Recommended MVP Build Order

1. Build a simple web reading demo.
2. Support text paste and selection.
3. Add context extraction.
4. Add typed AI question and answer.
5. Add follow-up conversation.
6. Add understanding check.
7. Add memory card generation.
8. Add voice input.
9. Add voice output.
10. After validation, build browser extension.

## 13. Main Product Risk

The main risk is not technical feasibility. The main risk is whether users find this better than:

- A dictionary.
- A translation plugin.
- ChatGPT voice chat.
- Migaku-style reading tools.

The MVP must prove:

> Users are willing to ask follow-up questions during reading because the assistant helps them understand and remember expressions better than one-time lookup.
