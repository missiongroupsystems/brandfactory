# The Brand Kit voice in template drafts: phases 1 to 1

## Phase 1: the voice on top of the template

Plan: `review-voice-plan.md`. Version 2.94.0. No pack change, no migration.

### What changed

- **The voice reaches a guided draft.** A brand with a guide for review replies now sends its
  Brand Kit voice to the model with the templates (`voice` in the user message, kept short by
  `voiceOf`).
- **The precedence** (the owner's option A). `GUIDE_SYSTEM` keeps the template's structure,
  sentences, wording and sign-off, and applies only the voice's explicit rules on top: a sign-off,
  a phrase to always write, a word never to use, a word to use in place of another. A rule wins
  where it conflicts with the template and is added once where it adds. The voice's summary and
  example lines change no wording; they set the tone of what the model fills in. The rules on
  placeholders, emails, invented facts and offers stay above the voice.
- **Unchanged.** The free template for a rating with no words (no model call, no voice), the
  checks of a reply (`flawOf`) and the voice's own path for a brand with no guide.

### Checks

- The "[relevant outlet email]" sentence still goes when the review's location has no email: the
  voice cannot bring it back, and `GUIDE_SYSTEM` says so.
- The summary is cut at 600 characters, as on the voice's own path: a rule written at the end of a
  longer summary does not reach the model.

### Also in this release

- **Production's cap.** `fly.toml` sets `REVIEWS_DAILY_USD = "10"`: the owner's $10 a UTC day,
  the OpenRouter key's own limit. Staging stays at $1.
- **Only DeepSeek models.** `REVIEWS_MODEL`, `TAGS_MODEL` and `BUBBLES_MODEL` must start with
  `deepseek/`, or the server does not start. Bubbles' gateway sends OpenRouter its own DeepSeek
  model whatever the runtime asks for, and no request names a `models` list or `route`, so a
  fallback goes only to another host of the same model.
