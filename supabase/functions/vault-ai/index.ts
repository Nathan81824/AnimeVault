
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405, headers: corsHeaders }
    );
  }

  try {
    const apiKey = Deno.env.get("OPENROUTER_API_KEY");

    if (!apiKey) {
      console.error("OPENROUTER_API_KEY is missing");

      return Response.json(
        { error: "AI service is not configured." },
        { status: 500, headers: corsHeaders }
      );
    }

    const { messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json(
        { error: "Please send a message." },
        { status: 400, headers: corsHeaders }
      );
    }

    const conversation = messages
      .filter(
        (message) =>
          ["user", "assistant"].includes(message.role) &&
          typeof message.content === "string"
      )
      .slice(-12)
      .map((message) => ({
        role: message.role,
        content: message.content.slice(0, 4000),
      }));

    if (conversation.length === 0) {
      return Response.json(
        { error: "No valid messages provided." },
        { status: 400, headers: corsHeaders }
      );
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://anime-vault.vercel.app",
          "X-Title": "Anime Vault",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          messages: [
            {
              role: "system",
              content:
                "You are Vault AI, a friendly anime assistant inside Anime Vault. Recommend anime, explain stories and characters, compare fictional abilities fairly, and help users discover shows. Avoid spoilers unless requested. Keep answers clear, helpful, and age-appropriate.",
            },
            ...conversation,
          ],
          max_tokens: 700,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "OpenRouter request failed:",
        response.status,
        data?.error?.message || data?.error || "Unknown error"
      );

      return Response.json(
        {
          error:
            "Vault AI couldn't respond. Please try again later.",
        },
        { status: 502, headers: corsHeaders }
      );
    }

    const answer = data?.choices?.[0]?.message?.content;

    if (!answer || typeof answer !== "string") {
      console.error("OpenRouter returned no answer:", data);

      return Response.json(
        { error: "The AI returned an empty response." },
        { status: 502, headers: corsHeaders }
      );
    }

    return Response.json(
      { answer },
      { headers: corsHeaders }
    );
  } catch (error) {
    console.error("Vault AI error:", error);

    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500, headers: corsHeaders }
    );
  }
});
