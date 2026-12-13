const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const json = (data, status) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Model nhận cạnh từ 256 đến 1920
const clampSize = (value, fallback) => {
  const n = Math.round(Number(value) || fallback);
  return Math.min(1920, Math.max(256, n));
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }
    if (request.headers.get("Authorization") !== `Bearer ${env.API_KEY}`) {
      return json({ error: "Unauthorized" }, 401);
    }

    try {
      const body = await request.json();
      if (!body.prompt) {
        return json({ error: "Prompt is required" }, 400);
      }

      const form = new FormData();
      form.append("prompt", body.prompt);
      form.append("width", String(clampSize(body.width, 512)));
      form.append("height", String(clampSize(body.height, 512)));
      if (Number.isInteger(body.seed)) {
        form.append("seed", String(body.seed));
      }

      // FLUX.2 nhận dữ liệu dạng multipart
      const formResponse = new Response(form);
      const response = await env.AI.run(MODEL, {
        multipart: {
          body: formResponse.body,
          contentType: formResponse.headers.get("content-type"),
        },
      });

      const bytes = Uint8Array.from(atob(response.image), (c) => c.charCodeAt(0));
      const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;

      return new Response(bytes, {
        headers: {
          ...corsHeaders,
          "Content-Type": isPng ? "image/png" : "image/jpeg",
        },
      });
    } catch (err) {
      return json({ error: "Failed to generate image", details: err.message }, 500);
    }
  },
};
