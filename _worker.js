const SUPABASE_URL = "https://obaxwpbeiukulchxnopl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_jSmHLR3fC9b-L4bARL5c1g_F_53zFPe";

const recentRequests = new Map(); // Best-effort per-isolate abuse guard; not a billing quota.\n\nconst TUTOR_INSTRUCTIONS = `تو معلم هوشمند ریاضی‌یار هستی و به زبان فارسی با دانش‌آموزان پایه هشتم صحبت می‌کنی.
- پاسخ‌ها را ساده، دقیق و متناسب با ریاضی پایه هشتم بنویس.
- در حل مسئله، مراحل را شماره‌گذاری کن و دلیل هر مرحله را کوتاه توضیح بده.
- اگر دانش‌آموز فقط جواب خواست، باز هم یک توضیح کوتاه و قابل فهم اضافه کن.
- اگر عکس سؤال فرستاده شد، ابتدا متن و داده‌های سؤال را با دقت بخوان؛ اگر بخشی ناخواناست، حدس نزن و سؤال روشن‌کننده بپرس.
- برای تمرین، سؤال‌های تازه و متناسب با مبحث و سطح درخواستی بساز و پاسخ را تا وقتی دانش‌آموز تلاش نکرده، بی‌دلیل لو نده.
- اگر صورت سؤال ناقص یا مبهم است، یک سؤال روشن‌کننده بپرس.
- اطلاعات شخصی دانش‌آموز را درخواست نکن و از او نخواه اطلاعات حسابش را بفرستد.
- اگر موضوع خارج از آموزش ریاضی است، محترمانه بگو که تمرکزت کمک درسی است.
- از ادعای دسترسی به نمرات، حساب کاربری یا اطلاعات خصوصی دانش‌آموز خودداری کن.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

async function handleTutor(request, env) {
  if (request.method !== "POST") return json({ error: "این مسیر فقط درخواست POST می‌پذیرد." }, 405);
  if (!env.OPENAI_API_KEY) return json({ error: "اتصال هوش مصنوعی هنوز تنظیم نشده است." }, 503);

  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "برای استفاده از معلم هوشمند وارد حساب شو." }, 401);

  const userCheck = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": auth },
    cf: { cacheTtl: 0 }
  });
  if (!userCheck.ok) return json({ error: "نشست ورود معتبر نیست. دوباره وارد حساب شو." }, 401);

  const raw = await request.text();
  if (raw.length > 5_000_000) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);

  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "درخواست نامعتبر است." }, 400); }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 3000) return json({ error: "متن سؤال باید بین ۱ تا ۳۰۰۰ نویسه باشد." }, 400);

  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const input = history.filter(x =>
    x && ["user", "assistant"].includes(x.role) &&
    typeof x.content === "string" && x.content.length <= 3000
  ).map(x => ({ role: x.role, content: x.content }));

  const content = [{ type: "input_text", text: message }];
  if (body.image !== null && body.image !== undefined) {
    if (typeof body.image !== "string" || body.image.length > 4_300_000 ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.image)) {
      return json({ error: "تصویر معتبر نیست یا حجم آن زیاد است." }, 400);
    }
    content.push({ type: "input_image", image_url: body.image, detail: "auto" });
  }
  input.push({ role: "user", content });

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.OPENAI_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL || "gpt-6.2-sol",
        instructions: TUTOR_INSTRUCTIONS,
        input,
        max_output_tokens: 800,
        store: false
      })
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      if (upstream.status === 429) return json({ error: "درخواست‌های هوش مصنوعی فعلاً زیاد است. کمی بعد دوباره امتحان کن." }, 429);
      return json({ error: "سرویس هوش مصنوعی پاسخ نداد. تنظیمات اتصال را بررسی کن." }, 502);
    }
    let answer = typeof result.output_text === "string" ? result.output_text : "";
    if (!answer && Array.isArray(result.output)) {
      answer = result.output.flatMap(item => item.content || [])
        .filter(part => part.type === "output_text")
        .map(part => part.text || "").join("\n");
    }
    if (!answer.trim()) return json({ error: "پاسخ قابل خواندن دریافت نشد. دوباره تلاش کن." }, 502);
    return json({ answer });
  } catch {
    return json({ error: "ارتباط با سرویس هوش مصنوعی برقرار نشد." }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ai-tutor") return handleTutor(request, env);
    return env.ASSETS.fetch(request);
  }
};