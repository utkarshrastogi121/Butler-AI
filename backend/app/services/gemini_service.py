from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.housekeeping import GeminiParsedRequest

SYSTEM_INSTRUCTION = """
You are a hotel housekeeping AI assistant. Your job is to convert natural-language guest messages into structured housekeeping data.

Rules:
1. Extract any actionable physical task for housekeeping staff into `task` (e.g., "Deliver extra towels", "Replace coffee pods", "Fix leaking faucet"). If no physical delivery or maintenance task is requested, set `task` to null.
2. Extract any scheduling preferences, do-not-disturb requests, or special instructions into `note` (e.g., "Guest requested to skip cleaning today", "Clean after 2 PM"). If none, set `note` to null.
3. Set `is_clear` to true if at least one clear `task` or `note` is present.
4. Set `is_clear` to false if the message is gibberish, too vague to act on (e.g., "help", "asdfgh", "idk"), or completely unrelated to hotel stay/housekeeping, and explain why in `reason`.
"""


def parse_guest_request(raw_message: str) -> GeminiParsedRequest:
    if not settings.gemini_api_key or settings.gemini_api_key == "your_actual_gemini_api_key_here":
        return GeminiParsedRequest(
            is_clear=False,
            reason="Gemini API key is not configured on the server."
        )

    try:
        client = genai.Client(api_key=settings.gemini_api_key)

        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=f"Guest message: {raw_message}",
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=GeminiParsedRequest,
                temperature=0.1,
            ),
        )

        # Validate the JSON string returned by Gemini using Pydantic
        if not response.text:
            return GeminiParsedRequest(
                is_clear=False,
                reason="Empty response returned by Gemini."
            )

        parsed = GeminiParsedRequest.model_validate_json(response.text)

        # Double-check that at least a task or a note was extracted when marked clear
        if parsed.is_clear and not parsed.task and not parsed.note:
            return GeminiParsedRequest(
                is_clear=False,
                reason="AI could not extract a concrete task or note."
            )

        return parsed

    except Exception as exc:
        return GeminiParsedRequest(
            is_clear=False,
            reason=f"Gemini parsing failed: {str(exc)}"
        )