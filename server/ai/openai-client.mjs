import OpenAI from "openai";

let client = null;

export function isOpenAiConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

function getClient() {
  if (!isOpenAiConfigured()) {
    return null;
  }

  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  return client;
}

export async function createStructuredResponse({
  input,
  model,
  name,
  schema,
}) {
  const activeClient = getClient();
  if (!activeClient || !model) {
    return null;
  }

  const response = await activeClient.responses.create({
    model,
    input,
    text: {
      format: {
        type: "json_schema",
        name,
        schema,
        strict: true,
      },
    },
  });

  return response.output_text ? JSON.parse(response.output_text) : null;
}
