import { applyDeterministicSuggestionPatches, buildDeterministicSuggestions } from "./deterministic-engine.mjs";
import { createStructuredResponse, isOpenAiConfigured } from "./openai-client.mjs";
import { buildDraftPatchPrompt } from "./prompt-builders.mjs";

const PATCH_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["patches"],
  properties: {
    patches: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["section", "after", "suggestionIds"],
        properties: {
          section: {
            type: "string",
            enum: ["summary", "skills", "experience", "impact"],
          },
          after: {
            type: "array",
            items: { type: "string" },
          },
          suggestionIds: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
    },
  },
};

export async function applySuggestionPatches({
  currentDraftSections,
  job,
  mode,
  relatedVersion,
  suggestionIds,
}) {
  const allSuggestions = buildDeterministicSuggestions(job, relatedVersion, mode);
  const selectedSuggestions = allSuggestions.filter((suggestion) =>
    suggestionIds.includes(suggestion.id),
  );

  const deterministic = applyDeterministicSuggestionPatches({
    currentDraftSections,
    relatedVersion,
    selectedSuggestions,
  });

  if (!isOpenAiConfigured() || selectedSuggestions.length === 0) {
    return deterministic;
  }

  try {
    const generated = await createStructuredResponse({
      model: process.env.OPENAI_MODEL_EDITING ?? "gpt-5-mini",
      name: "applyflow_draft_patches",
      schema: PATCH_SCHEMA,
      input: buildDraftPatchPrompt({
        currentDraftSections,
        job,
        selectedSuggestions,
      }),
    });

    if (!generated || !Array.isArray(generated.patches)) {
      return deterministic;
    }

    const bySection = new Map(generated.patches.map((patch) => [patch.section, patch]));
    const updatedDraftSections = deterministic.updatedDraftSections.map((section) => {
      const patch = bySection.get(section.key);
      if (!patch || !Array.isArray(patch.after) || patch.after.length === 0) {
        return section;
      }

      return {
        ...section,
        current: patch.after,
        changed:
          JSON.stringify(section.base) !== JSON.stringify(patch.after) || section.changed,
      };
    });

    return {
      patches: deterministic.patches,
      updatedDraftSections,
    };
  } catch {
    return deterministic;
  }
}
