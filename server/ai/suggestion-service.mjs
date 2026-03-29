import {
  buildDeterministicJobAnalysis,
  buildDeterministicSuggestions,
  getStudioEvidence,
} from "./deterministic-engine.mjs";
import { createStructuredResponse, isOpenAiConfigured } from "./openai-client.mjs";
import { buildSuggestionPrompt } from "./prompt-builders.mjs";

const SUGGESTIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["suggestions"],
  properties: {
    suggestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "rationale", "suggestedText"],
        properties: {
          id: { type: "string" },
          rationale: { type: "string" },
          suggestedText: { type: "string" },
        },
      },
    },
  },
};

export async function getCvSuggestions({ job, mode, relatedVersion }) {
  const deterministic = buildDeterministicSuggestions(job, relatedVersion, mode);
  if (!isOpenAiConfigured()) {
    return deterministic;
  }

  try {
    const evidence = getStudioEvidence(job, relatedVersion);
    const analysis = buildDeterministicJobAnalysis(job, relatedVersion);
    const generated = await createStructuredResponse({
      model: process.env.OPENAI_MODEL_EDITING ?? "gpt-5-mini",
      name: "applyflow_cv_suggestions",
      schema: SUGGESTIONS_SCHEMA,
      input: buildSuggestionPrompt({ analysis, evidence, job, mode, relatedVersion }),
    });

    if (!generated || !Array.isArray(generated.suggestions)) {
      return deterministic;
    }

    const byId = new Map(generated.suggestions.map((item) => [item.id, item]));
    return deterministic.map((suggestion) => {
      const override = byId.get(suggestion.id);
      if (!override) return suggestion;
      return {
        ...suggestion,
        rationale: override.rationale || suggestion.rationale,
        suggestedText: override.suggestedText || suggestion.suggestedText,
      };
    });
  } catch {
    return deterministic;
  }
}
