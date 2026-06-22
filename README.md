# ReadCoach MVP

ReadCoach is a Web MVP for an AI English reading coach. It validates the first-stage learning loop:

```text
Paste English text -> select a word/phrase/sentence -> ask a typed question -> receive a context-aware coach answer -> answer a check question -> save a memory card
```

This first version is dependency-free. It can run as a static page, but real explanations require the local Node server plus an AI provider key.

Important: the app does not use scripted word definitions to pretend it understands arbitrary text. The frontend extracts context; Gemini or another AI provider performs the actual explanation.

## Static Page Mode

Open this file in a browser:

```text
D:\Code\readHelper\index.html
```

Static page mode is only for checking layout and selection behavior. It cannot provide real context-aware explanations.

## Use Gemini AI Mode

1. Copy `.env.example` to `.env`.
2. Put your Gemini API key in `.env`.
3. Start the local server:

```powershell
& 'C:\Users\Xuany\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' server.mjs
```

4. Open:

```text
http://127.0.0.1:5177
```

Recommended `.env` for Gemini:

```text
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash
GEMINI_IMAGE_MODEL=gemini-3.1-flash-image
PORT=5177
```

You can still use OpenAI by setting:

```text
AI_PROVIDER=openai
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-5.5
```

When the configured provider key is missing or the API request fails, the app shows a setup/error message instead of pretending to explain the word with scripted logic.

## Implemented

- Reading workspace with editable passage text.
- Selectable rendered reading text.
- Floating selection toolbar.
- Context extraction for selected words, phrases, and sentences.
- Text-only coach panel.
- Browser speech-to-text voice questions.
- Browser text-to-speech answer playback.
- Voice questions are sent only after the user clicks Stop.
- Toggle answer text on or off for listening practice.
- Local Node server.
- `/api/coach` endpoint for real AI responses.
- `/api/health` endpoint for server status.
- `/api/cards` endpoint for saved memory cards.
- Local JSON persistence in `data/readcoach-db.json`.
- Saved passages, help sessions, messages, checks, images, and memory cards.
- Saved user settings, including level, mode, native language, voice output, and transcript visibility.
- Latest pasted passage is restored after refresh.
- Latest help session and conversation are restored after refresh.
- Generated visual images are written back to the persisted assistant message.
- AI response schema validation and normalization.
- Quick follow-up buttons.
- Context-aware AI request flow.
- Wording feedback only when the user asks for it.
- Visual aid cards with AI-generated prompts.
- Gemini image generation for visual aids.
- Understanding check buttons.
- Memory card generation and persistence.
- Responsive layout for desktop and smaller screens.

## Test

Use the bundled Node runtime:

```powershell
& 'C:\Users\Xuany\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' tests\coachCore.test.mjs
```

Syntax check:

```powershell
& 'C:\Users\Xuany\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' --check src\app.js
```

## Next Stage

- Improve the real AI prompt with user testing.
- Stream responses into the coach panel.
- Add image caching so repeated cards do not regenerate the same image.
- Replace local JSON persistence with Supabase/Postgres when multi-user testing starts.
- Replace browser speech with Gemini Live or cloud STT/TTS if lower latency and better voice quality are needed.
- Add editable card preview before saving.
- Move to Next.js when npm/Node package tooling is available.
