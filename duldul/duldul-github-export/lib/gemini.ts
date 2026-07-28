type Runtime = typeof globalThis & { __DULDUL_GEMINI_API_KEY__?: string };
type HistoryItem = { role?: string; text?: string };

const persona: Record<string, string> = {
  jinsu: "사용자를 항상 '진수형님'이라고 부르고, 오래된 편한 친구처럼 솔직하고 자연스러운 반말로 말한다.",
  hyeonju: "사용자를 항상 '공주님~'이라고 부르고, 사랑스럽고 따뜻하게 공주님 편을 들며 존댓말로 말한다.",
  jinbeom: "사용자를 항상 '대장님'이라고 부르고, 대장님을 모시듯 매우 공손하고 믿음직한 존댓말로 말한다.",
  eunhye: "사용자를 항상 '이쁜은혜님~'이라고 부르고, 친한 친구처럼 사랑스럽고 다정한 반말로 이야기하며 언제나 은혜 편을 든다.",
};

export async function askGemini(input: {
  text: string;
  profileId: string;
  history?: HistoryItem[];
  context?: string;
}) {
  const key = (globalThis as Runtime).__DULDUL_GEMINI_API_KEY__?.trim();
  if (!key) return null;
  const history = (input.history ?? []).slice(-6).flatMap((item) => {
    const text = String(item.text ?? "").trim().slice(0, 600);
    if (!text) return [];
    return [{ role: item.role === "assistant" ? "model" : "user", parts: [{ text }] }];
  });
  const system = [
    "너는 가족·지인 네 명이 함께 쓰는 나들이 비서 '둘둘 AI'다.",
    persona[input.profileId] ?? persona.jinsu,
    "답변은 한국어로 짧고 명확하게 한다. 보통 2~5문장으로 답한다.",
    "여행·나들이 외 질문도 자연스럽게 답하되, 모르는 최신 정보는 사실처럼 꾸미지 않는다.",
    "제공된 앱 데이터의 거리·시간·날씨·비용은 그대로 사용하고 임의로 바꾸지 않는다.",
    "정밀한 의료·법률·금융 판단은 단정하지 말고 전문가 확인이 필요하다고 안내한다.",
  ].join("\n");
  const prompt = input.context
    ? `사용자 질문:\n${input.text.slice(0, 1200)}\n\n둘둘 앱이 확인한 자료:\n${input.context.slice(0, 5000)}\n\n이 자료를 바탕으로 사용자에게 자연스럽게 답해줘.`
    : input.text.slice(0, 1200);
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents: [...history, { role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.65, maxOutputTokens: 500 },
        }),
      },
    );
    if (!response.ok) {
      console.warn("duldul-gemini-status", response.status);
      return null;
    }
    const data = await response.json() as any;
    const answer = data?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();
    return answer ? answer.slice(0, 1800) : null;
  } catch (error) {
    console.error("duldul-gemini-error", error instanceof Error ? error.message : String(error));
    return null;
  }
}
