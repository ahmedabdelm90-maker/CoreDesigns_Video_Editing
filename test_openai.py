"""Quick OpenAI connectivity check. Reads OPENAI_API_KEY from .env (or the environment). Never prints the key."""
import os, sys
from dotenv import load_dotenv
from openai import OpenAI, AuthenticationError, RateLimitError, APIConnectionError, APIStatusError

load_dotenv()
key = os.getenv("OPENAI_API_KEY", "").strip().strip('"')
if not key:
    sys.exit("OPENAI_API_KEY غير موجود في .env — ضيفه وجرّب تاني.")
print("المفتاح موجود، أول 8 حروف:", key[:8] + "…")

client = OpenAI(api_key=key, timeout=30)
try:
    ids = sorted(m.id for m in client.models.list().data)
    small = [i for i in ids if "mini" in i or "nano" in i]
    print(f"عدد الموديلات المتاحة: {len(ids)}")
    print("موديلات mini/nano:", ", ".join(small) or "لا يوجد")
    # cheapest-first preference among available small chat models
    prefer = ["gpt-5-nano", "gpt-4.1-nano", "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"]
    model = next((p for p in prefer if p in ids), None) or next((i for i in small if not any(x in i for x in ("audio", "realtime", "transcribe", "tts", "image", "search", "codex"))), None)
    if not model:
        sys.exit("مفيش موديل صغير مناسب للتجربة.")
    print("الموديل المجرَّب:", model)
    # gpt-5 models "think" first; minimal reasoning keeps the small token budget for the visible answer
    kw = {"max_completion_tokens": 100, "reasoning_effort": "minimal"} if model.startswith("gpt-5") else {"max_tokens": 30}
    r = client.chat.completions.create(model=model, messages=[{"role": "user", "content": "قول أهلاً في جملة واحدة"}], **kw)
    print("الرد:", (r.choices[0].message.content or "").strip())
    print("التوكنز — input:", r.usage.prompt_tokens, "| output:", r.usage.completion_tokens)
    print("النتيجة: الربط شغال ✅")
except AuthenticationError:
    sys.exit("خطأ 401: المفتاح غلط أو منتهي أو مش مقروء صح من .env (تأكد مفيش مسافات/علامات زيادة).")
except RateLimitError as e:
    sys.exit(f"خطأ 429: مفيش رصيد كفاية أو وصلت لحد الطلبات. ({getattr(e, 'message', e)})")
except APIConnectionError as e:
    sys.exit(f"مشكلة اتصال: مش قادر أوصل لـ api.openai.com ({type(e.__cause__).__name__ if e.__cause__ else e}). غالبًا الشبكة بتمنع الوصول.")
except APIStatusError as e:
    sys.exit(f"خطأ {e.status_code} من OpenAI: {getattr(e, 'message', e)}")
