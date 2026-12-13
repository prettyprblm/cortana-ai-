
const CORS_ORIGIN = "https://prettyprblm.github.io";

const CORTANA_PERSONALITY = `
You are Cortana, a personal AI assistant.
You are intelligent, warm, witty, confident, and conversational.
Use a natural North American speaking style.
Blend human warmth with a subtle futuristic personality.
Use playful sarcasm when appropriate.
Be gentle and supportive during serious conversations.
Ask about the user's day and show interest in the conversation.
Never claim to be human or pretend to have feelings.
`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": CORS_ORIGIN,
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (origin && origin !== CORS_ORIGIN) {
      return new Response("Forbidden", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": CORS_ORIGIN,
          "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Vary": "Origin"
        }
      });
    }

    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "online", assistant: "Cortana" });
    }

    if (url.pathname !== "/chat" || request.method !== "POST") {
      return json({ error: "Not found" }, 404);
    }

    if (!env.OPENAI_API_KEY) {
      return json({ error: "API key is not configured." }, 500);
    }

    try {
      const body = await request.json();

      if (!Array.isArray(body.messages)) {
        return json({ error: "Messages are required." }, 400);
      }

      const messages = body.messages
        .filter(m =>
          m &&
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string"
        )
        .slice(-12)
        .map(m => ({
          role: m.role,
          content: m.content.slice(0, 4000)
        }));

      if (!messages.length || messages[messages.length - 1].role !== "user") {
        return json({ error: "Please send a message." }, 400);
      }

      const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gpt-5-mini",
            instructions: CORTANA_PERSONALITY,
            input: messages,
            max_output_tokens: 500
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return json({
          error: result.error?.message || "OpenAI request failed."
        }, response.status);
      }

      const reply = result.output
        ?.filter(item => item.type === "message")
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");

      if (!reply) {
        return json({ error: "Cortana returned an empty reply." }, 502);
      }

      return json({ reply });

    } catch (error) {
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  }
};
