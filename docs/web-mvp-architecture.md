# AI English Reading Coach Web MVP Architecture

## 1. Goal

Build a web-based MVP that validates the core learning loop:

> Paste or load English text, select a word/phrase/sentence, ask by voice or text, receive a context-aware explanation, continue follow-up dialogue, complete an understanding check, and save a memory card.

The Web MVP should prove the product value before building a browser extension, PDF reader, EPUB reader, or full spaced repetition system.

## 2. Product Scope

### 2.1 In Scope

- Web reading interface.
- Paste English text into a reading area.
- Select text inside the reading area.
- Extract selected text and surrounding context.
- Ask AI by typed input.
- Add voice input after text flow works.
- AI contextual explanation.
- AI-generated visual aid suggestion for image generation or mental imagery.
- Follow-up dialogue.
- Understanding check.
- Memory card generation.
- Saved card list.
- User settings for English level, native language, and conversation mode.

### 2.2 Out of Scope

- Browser extension.
- PDF parsing.
- EPUB parsing.
- YouTube, Netflix, or subtitle support.
- Full spaced repetition algorithm.
- AI image generation.
- Social sharing.
- Course system.
- Mobile app.

## 3. Recommended Stack

### 3.1 Frontend

```text
Next.js
React
TypeScript
Tailwind CSS
```

Why:

- Fast MVP development.
- Good full-stack support through API routes or server actions.
- Easy deployment.
- Strong ecosystem for auth, database, and UI.

### 3.2 Backend

Recommended MVP backend:

```text
Next.js API Routes / Server Actions
```

Alternative if the backend grows:

```text
FastAPI
```

For the MVP, a separate backend service is not necessary unless voice streaming or more complex AI orchestration becomes hard to maintain inside Next.js.

### 3.3 Database

Recommended:

```text
Supabase Postgres
```

Why:

- Postgres data model is enough for users, reading sessions, conversations, and memory cards.
- Supabase Auth can be used later.
- Easy local and hosted development.

MVP alternative:

```text
SQLite + Prisma
```

This is simpler for local development but less convenient for multi-user hosted testing.

Current implementation:

```text
Local JSON database at data/readcoach-db.json
```

The local database stores passages, help sessions, coach messages, understanding checks, generated images, and memory cards. It is suitable for MVP validation and should later be migrated to Supabase/Postgres.

### 3.4 Auth

MVP options:

```text
No auth for local prototype
Supabase Auth for hosted beta
Clerk for faster polished auth
```

Recommendation:

- Start with anonymous local sessions.
- Add Supabase Auth when testing with real users.

### 3.5 AI

MVP recommendation:

```text
Text model for explanation and dialogue
Speech-to-text for user voice input
Text-to-speech for AI voice output
```

Do not start with full real-time voice unless the text-based loop is already validated.

AI capabilities needed:

- Explain selected text in context.
- Continue dialogue.
- Ask understanding checks.
- Evaluate user answer.
- Generate memory cards.
- Give light English-speaking feedback in English or mixed mode.

## 4. High-Level Architecture

```text
Browser
  |
  | User selects text / asks question
  v
Next.js Frontend
  |
  | Context payload
  v
Next.js API Layer
  |
  | Reads user/session data
  | Calls AI orchestration service
  v
AI Service
  |
  | Structured response
  v
Database
  |
  | Save conversation, checks, cards
  v
Frontend
  |
  | Render answer / play voice / show card
  v
User continues follow-up
```

## 5. Frontend Architecture

### 5.1 Pages

```text
/                         Reading MVP home
/reader                   Main reading interface
/cards                    Saved memory cards
/settings                 User learning settings
```

For early MVP, `/reader` can be the only page.

### 5.2 Main UI Regions

```text
ReaderPage
  ├─ TopBar
  │   ├─ App name
  │   ├─ Conversation mode selector
  │   └─ Settings button
  ├─ ReadingWorkspace
  │   ├─ PassageEditor
  │   ├─ ReadingText
  │   └─ SelectionToolbar
  ├─ CoachPanel
  │   ├─ SelectedContextHeader
  │   ├─ ConversationThread
  │   ├─ QuickFollowUps
  │   ├─ VoiceInputButton
  │   └─ TextQuestionInput
  └─ CardPreviewDrawer
```

### 5.3 Component Responsibilities

#### PassageEditor

- Lets the user paste or edit English text.
- Stores raw passage text.
- Splits passage into paragraphs for display.

#### ReadingText

- Displays the passage in readable typography.
- Detects text selection.
- Emits selected text and selection range.

#### SelectionToolbar

- Appears near selected text.
- Provides quick actions:
  - Ask
  - Explain
  - Break down sentence
  - Help me remember

#### CoachPanel

- Shows the current selected text.
- Shows surrounding context.
- Displays AI conversation.
- Handles follow-up questions.
- Shows understanding checks.

#### VoiceInputButton

- Records user speech.
- Sends audio to STT endpoint.
- Inserts transcript into the question box.

#### AudioPlayer

- Plays AI answer audio.
- Allows replay.
- Allows mute.

#### CardPreviewDrawer

- Shows generated memory card.
- Lets user edit before saving.

## 6. Context Extraction

Context extraction is one of the most important parts of the MVP.

### 6.1 Input

```ts
type SelectionInput = {
  passageId: string;
  fullText: string;
  selectedText: string;
  selectionStart: number;
  selectionEnd: number;
};
```

### 6.2 Output

```ts
type ReadingContext = {
  selectedText: string;
  containingSentence: string;
  previousSentence?: string;
  nextSentence?: string;
  currentParagraph: string;
  previousParagraph?: string;
  nextParagraph?: string;
  selectionType: "word" | "phrase" | "sentence" | "paragraph";
};
```

### 6.3 Rules

- Always include the containing sentence.
- Include nearby sentences for word and phrase selections.
- Include the current paragraph for sentence-level questions.
- For very long paragraphs, trim context while preserving the selected sentence.
- Do not send the full passage to AI unless needed.

### 6.4 Implementation Notes

Use a sentence segmentation helper:

```text
Intl.Segmenter if available
Fallback regex-based sentence splitting for MVP
```

The MVP can use simple paragraph and sentence splitting first. It should be isolated behind a helper so it can be improved later.

## 7. Conversation Model

Each selected item starts a reading help session.

```text
ReadingSession
  └─ HelpSession
       ├─ Selected text
       ├─ Reading context
       ├─ Messages
       ├─ Understanding checks
       └─ Generated card
```

### 7.1 Message Types

```ts
type CoachMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  audioUrl?: string;
  createdAt: string;
  metadata?: {
    inputMode?: "voice" | "text" | "quick_action";
    language?: string;
    correction?: string;
  };
};
```

### 7.2 Session State

```ts
type HelpSessionState =
  | "idle"
  | "explaining"
  | "awaiting_user_followup"
  | "awaiting_check_answer"
  | "understood"
  | "card_generated"
  | "saved";
```

## 8. AI Orchestration

The AI layer should return structured data, not only free text.

### 8.1 Request Payload

```ts
type ExplainRequest = {
  userProfile: {
    nativeLanguage?: string;
    englishLevel: string;
    learningGoal?: string;
    conversationMode: "native" | "english" | "mixed";
  };
  readingContext: ReadingContext;
  userQuestion: {
    text: string;
    inputMode: "voice" | "text" | "quick_action";
  };
  conversationHistory: CoachMessage[];
};
```

### 8.2 AI Response

```ts
type ExplainResponse = {
  answer: {
    text: string;
    language: string;
    shortSummary: string;
  };
  speakingFeedback?: {
    original?: string;
    improved?: string;
    note?: string;
  };
  visualAid?: {
    title: string;
    type: "scene" | "diagram" | "contrast" | "metaphor";
    description: string;
    imagePrompt: string;
  };
  understandingCheck?: {
    question: string;
    type: "multiple_choice" | "short_answer";
    choices?: string[];
    expectedAnswer: string;
  };
  suggestedFollowUps: string[];
  cardDraft?: MemoryCardDraft;
};
```

The server validates and normalizes this structure before sending it to the frontend. Invalid or missing fields are replaced with safe defaults. Unrequested speaking corrections are removed server-side even if the model returns them.

### 8.3 Prompt Responsibilities

The system prompt should enforce:

- Explain based on the selected text and context.
- Do not list unrelated dictionary meanings.
- Keep the first answer concise.
- Adapt to user's English level.
- Use selected conversation mode.
- In English mode, help with spoken English lightly.
- Do not correct typed wording by default.
- Give speaking or wording feedback only when the user explicitly asks for correction.
- Include a visual aid idea that can later be sent to an image generation model.
- Do not generate visual aids with hard-coded keyword rules.
- Always include one useful next step:
  - understanding check,
  - follow-up suggestion,
  - or memory card draft.

### 8.4 Suggested AI Service Functions

```text
explainSelection()
continueConversation()
evaluateUnderstanding()
generateMemoryCard()
generateSpeech()
transcribeSpeech()
```

For MVP, `explainSelection` and `continueConversation` can share the same endpoint.

## 9. Voice Architecture

### 9.1 MVP Voice Flow

```text
User holds microphone
  -> Browser records audio
  -> POST /api/voice/transcribe
  -> Transcript shown in input
  -> User confirms or auto-sends
  -> POST /api/coach/message
  -> AI text response
  -> POST /api/voice/speak
  -> Audio returned and played
```

### 9.2 Why This First

- Easier to debug.
- Easier to store transcripts.
- Easier to support typed fallback.
- Lower engineering risk than real-time voice.

### 9.3 Future Real-Time Voice

After MVP validation:

```text
Browser WebRTC
  -> Real-time AI session
  -> Streaming audio response
  -> Live transcript
  -> Tool calls for card generation and saving
```

## 10. API Design

### 10.1 Reader

```http
POST /api/passages
```

Create or update a reading passage.

```http
GET /api/passages/:id
```

Load a passage.

### 10.2 Coach

```http
POST /api/coach/sessions
```

Create a help session for selected text.

Request:

```json
{
  "passageId": "passage_123",
  "selectedText": "sharp look",
  "selectionStart": 42,
  "selectionEnd": 52
}
```

Response:

```json
{
  "helpSessionId": "help_123",
  "readingContext": {
    "selectedText": "sharp look",
    "containingSentence": "She gave him a sharp look before turning back to the window.",
    "selectionType": "phrase"
  }
}
```

```http
POST /api/coach/messages
```

Send user question and get AI response.

```http
POST /api/coach/checks/:id/evaluate
```

Evaluate user answer to an understanding check.

### 10.3 Voice

```http
POST /api/voice/transcribe
```

Audio to text.

```http
POST /api/voice/speak
```

Text to audio.

### 10.4 Cards

```http
POST /api/cards/draft
```

Generate or regenerate a memory card.

```http
POST /api/cards
```

Save a memory card.

```http
GET /api/cards
```

List saved cards.

```http
PATCH /api/cards/:id
```

Edit a card.

```http
DELETE /api/cards/:id
```

Delete a card.

### 10.5 Settings

```http
GET /api/settings
PATCH /api/settings
```

Read and update learner settings.

## 11. Database Schema

### 11.1 users

For early MVP, this can be optional.

```sql
create table users (
  id uuid primary key,
  email text unique,
  created_at timestamptz not null default now()
);
```

### 11.2 user_profiles

```sql
create table user_profiles (
  user_id uuid primary key references users(id),
  native_language text,
  english_level text not null default 'intermediate',
  learning_goal text,
  conversation_mode text not null default 'mixed',
  voice_output_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 11.3 passages

```sql
create table passages (
  id uuid primary key,
  user_id uuid references users(id),
  title text,
  source_type text not null default 'pasted',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 11.4 help_sessions

```sql
create table help_sessions (
  id uuid primary key,
  user_id uuid references users(id),
  passage_id uuid references passages(id),
  selected_text text not null,
  selection_start integer,
  selection_end integer,
  reading_context jsonb not null,
  state text not null default 'idle',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 11.5 coach_messages

```sql
create table coach_messages (
  id uuid primary key,
  help_session_id uuid not null references help_sessions(id),
  role text not null,
  content text not null,
  input_mode text,
  language text,
  speaking_feedback jsonb,
  audio_url text,
  created_at timestamptz not null default now()
);
```

### 11.6 understanding_checks

```sql
create table understanding_checks (
  id uuid primary key,
  help_session_id uuid not null references help_sessions(id),
  question text not null,
  type text not null,
  choices jsonb,
  expected_answer text,
  user_answer text,
  evaluation text,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
```

### 11.7 memory_cards

```sql
create table memory_cards (
  id uuid primary key,
  user_id uuid references users(id),
  help_session_id uuid references help_sessions(id),
  passage_id uuid references passages(id),
  original_sentence text not null,
  target_expression text not null,
  meaning text not null,
  memory_hook text,
  related_expressions jsonb,
  example_sentence text,
  user_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

## 12. Suggested Project Structure

```text
src/
  app/
    reader/
      page.tsx
    cards/
      page.tsx
    settings/
      page.tsx
    api/
      coach/
        sessions/
          route.ts
        messages/
          route.ts
      voice/
        transcribe/
          route.ts
        speak/
          route.ts
      cards/
        route.ts
      settings/
        route.ts
  components/
    reader/
      PassageEditor.tsx
      ReadingText.tsx
      SelectionToolbar.tsx
      CoachPanel.tsx
      VoiceInputButton.tsx
      CardPreviewDrawer.tsx
    cards/
      MemoryCardList.tsx
      MemoryCardEditor.tsx
    ui/
  lib/
    ai/
      coachPrompt.ts
      coachService.ts
      voiceService.ts
    context/
      extractReadingContext.ts
      sentenceSegmenter.ts
    db/
      client.ts
      schema.ts
    types/
      coach.ts
      cards.ts
      reader.ts
```

## 13. State Management

MVP can use local React state plus server persistence.

Use client state for:

- Current passage text.
- Current selection.
- Open help session.
- Draft question.
- Recording state.
- Current audio playback state.

Use server state for:

- Saved passages.
- Help sessions.
- Messages.
- Understanding checks.
- Memory cards.
- User settings.

If state grows:

```text
Zustand
```

can be added later for reading workspace state.

## 14. AI Response UX

The first AI answer should be concise.

Recommended answer layout:

```text
Meaning here
Why it means that
Memory hook or scene
Quick check
```

In English mode:

```text
Meaning here
Simple English explanation
Optional speaking correction
Quick check in English
```

In native-language mode:

```text
Meaning in native language
Short English example
Memory hook
Quick check in native language
```

In mixed mode:

```text
Native-language explanation
Short English practice prompt
Quick check with simple English answer
```

## 15. Error Handling

### 15.1 AI Error

If AI fails:

- Show a friendly error.
- Keep the user's question.
- Allow retry.

### 15.2 Speech Recognition Error

If transcription fails:

- Show "I could not hear that clearly."
- Let user retry.
- Let user type.

### 15.3 TTS Error

If voice output fails:

- Show text answer.
- Let user retry audio generation.
- Do not block the learning flow.

### 15.4 Context Error

If selected text cannot be mapped to a sentence:

- Use selected text plus current paragraph.
- Ask user for more context if needed.

## 16. Security and Privacy

MVP requirements:

- Do not send full passage unless needed.
- Send selected text and nearby context only.
- Clearly show that AI receives selected context.
- Store only necessary conversation and card data.
- Allow users to delete saved cards and sessions.

Future requirements:

- Account deletion.
- Data export.
- Retention policy.
- Private mode with no history.

## 17. MVP Milestones

### Milestone 1: Text-Only Learning Loop

- Reader page.
- Paste passage.
- Select text.
- Extract context.
- Ask typed question.
- AI contextual answer.
- Follow-up messages.

Success:

- User can complete a useful explanation flow without voice.

### Milestone 2: Understanding Check

- AI generates check question.
- User answers.
- AI evaluates answer.
- AI either confirms understanding or explains again.

Success:

- Product feels different from a normal dictionary or one-shot chatbot.

### Milestone 3: Memory Card

- AI generates card draft.
- User edits and saves.
- Saved cards list.

Success:

- User can turn understanding into a reusable memory object.

### Milestone 4: Voice Input and Output

- Record user voice.
- Transcribe speech.
- Play AI answer.
- Support English speaking correction only when explicitly requested by the user.

Success:

- User can ask naturally by voice while reading.

Current MVP implementation note:

- Browser `SpeechRecognition` is used for voice input when available.
- Browser `speechSynthesis` is used for answer playback.
- Voice input is manually submitted: the user clicks Mic to start and Stop to send.
- This is intentionally separate from Gemini Live; it validates the reading voice loop first.

### Milestone 5: Settings and Modes

- Native language.
- English level.
- Conversation mode.
- Voice output preference.

Success:

- Same product supports fast understanding, English practice, and mixed learning.

## 18. Future Extension Architecture

Once Web MVP is validated, build a browser extension that reuses the same backend.

Extension responsibilities:

```text
Content script
  -> Detect selected text on web pages
  -> Extract nearby DOM text
  -> Show floating button

Side panel or popup
  -> Reuse CoachPanel experience
  -> Show conversation and memory card

Background service worker
  -> Relay messages
  -> Call backend API
```

Backend should stay mostly unchanged:

```text
Web reader and extension both call the same coach, voice, card, and settings APIs.
```

## 19. Main Engineering Risks

### 19.1 Context Extraction Quality

Bad context leads to bad explanations.

Mitigation:

- Start with controlled pasted text.
- Improve sentence segmentation gradually.
- Let users expand context manually.

### 19.2 AI Verbosity

AI may over-explain.

Mitigation:

- Enforce short first answers.
- Put details behind follow-up buttons.
- Use structured response schema.

### 19.3 Voice Latency

Voice may feel slow if STT, AI, and TTS are sequential.

Mitigation:

- Show text answer before audio is ready.
- Cache TTS for messages.
- Move to real-time voice only after MVP validation.

### 19.4 Product Differentiation

The product may feel like a normal AI chatbot unless the understanding loop is strong.

Mitigation:

- Always anchor answers to selected text.
- Always include understanding checks.
- Encourage follow-up.
- Generate cards only after understanding, not immediately after lookup.
