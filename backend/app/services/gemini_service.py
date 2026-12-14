import time
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.housekeeping import GeminiParsedRequest

SYSTEM_PROMPT = """
You are a hotel housekeeping assistant. Extract actionable housekeeping tasks and staff notes from a guest's message.
- Understand any language the guest writes in, and output `task`, `note`, and `reason` in clear English.
- Set `is_clear=True` if the message contains a valid housekeeping request or instruction (e.g., extra towels, skip cleaning, pillows, toiletries, room cleaning).
- Set `is_clear=False` if the message is gibberish, random characters, empty/ambiguous, or completely unrelated to hotel housekeeping, and explain why in `reason`.
- Put physical delivery/cleaning actions in `task` (or `None` if no physical action is needed, such as "skip cleaning today").
- Put preferences, timing, or "do not disturb / skip cleaning" instructions in `note` (or `None` if none).
"""

MODELS_TO_TRY = [
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
]


def parse_guest_request(raw_message: str) -> GeminiParsedRequest:
    text = raw_message.strip()
    if not text:
        return GeminiParsedRequest(is_clear=False, reason="Empty guest message")

    if not settings.gemini_api_key:
        return GeminiParsedRequest(
            is_clear=False,
            reason="GEMINI_API_KEY is not configured",
        )

    client = genai.Client(api_key=settings.gemini_api_key)
    last_error = "Unknown Gemini error"

    for model_name in MODELS_TO_TRY:
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=text,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=GeminiParsedRequest,
                        temperature=0.1,
                    ),
                )
                if response.parsed is not None:
                    return response.parsed
                return GeminiParsedRequest.model_validate_json(response.text)
            except Exception as exc:
                last_error = str(exc)
                # Retry transient 503/429 spikes once after a short backoff, then try backup model
                if ("503" in last_error or "429" in last_error or "UNAVAILABLE" in last_error) and attempt == 0:
                    time.sleep(1.5)
                    continue
                break

    return GeminiParsedRequest(
        is_clear=False,
        reason=f"Gemini parsing failed: {last_error}",
    )