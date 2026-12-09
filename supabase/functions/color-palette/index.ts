
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      {
        success: false,
        error: "Only POST requests are supported.",
      },
      405,
    );
  }

  try {
    const body = await req.json();

    const model =
      typeof body.model === "string"
        ? body.model
        : "default";

    const input = body.input;

    if (!Array.isArray(input) || input.length !== 5) {
      return jsonResponse(
        {
          success: false,
          error: "A valid five-color input is required.",
        },
        400,
      );
    }

    const validInput = input.every((color) => {
      if (color === "N") return true;

      return (
        Array.isArray(color) &&
        color.length === 3 &&
        color.every(
          (channel) =>
            Number.isInteger(channel) &&
            channel >= 0 &&
            channel <= 255,
        )
      );
    });

    if (!validInput) {
      return jsonResponse(
        {
          success: false,
          error: "The color input contains invalid RGB values.",
        },
        400,
      );
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 15000);

    let response: Response;

    try {
      response = await fetch("https://colormind.io/api/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          input,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return jsonResponse(
        {
          success: false,
          error: `Colormind returned status ${response.status}.`,
        },
        502,
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.result) || data.result.length < 3) {
      return jsonResponse(
        {
          success: false,
          error: "Colormind returned an invalid palette.",
        },
        502,
      );
    }

    return jsonResponse({
      success: true,
      result: data.result,
      model,
      source: "Colormind",
    });
  } catch (error) {
    console.error("[Color Palette Function]", error);

    return jsonResponse(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Palette generation failed.",
      },
      500,
    );
  }
});
