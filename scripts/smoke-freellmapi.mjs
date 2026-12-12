import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(".env") });

const key = process.env.OPENAI_API_KEY;
const base = (process.env.OPENAI_BASE_URL ?? "").replace(/\/+$/, "");
const models = ["auto", "auto:balanced", "auto:fast"];

async function tryModel(model) {
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return JSON only." },
        { role: "user", content: 'Return {"ok":true,"ping":"pong"}' },
      ],
      max_tokens: 64,
    }),
    signal: AbortSignal.timeout(60000),
  });
  const text = await res.text();
  console.log(`\nMODEL ${model} status=${res.status} via=${res.headers.get("x-routed-via")}`);
  console.log(text.slice(0, 600));
}

for (const model of models) {
  await tryModel(model);
}
