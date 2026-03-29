import { buildDeterministicJobAnalysis, getStudioEvidence } from "./deterministic-engine.mjs";
import { createStructuredResponse, isOpenAiConfigured } from "./openai-client.mjs";
import { buildAnalysisPrompt } from "./prompt-builders.mjs";

const ANALYSIS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "jobId",
    "matchedSkills",
    "missingSkills",
    "strengths",
    "risks",
    "worthApplying",
    "recommendationLabel",
    "recommendationReason",
    "comparisonSummary",
  ],
  properties: {
    jobId: { type: "string" },
    matchedSkills: { type: "array", items: { type: "string" } },
    missingSkills: { type: "array", items: { type: "string" } },
    strengths: { type: "array", items: { type: "string" } },
    risks: { type: "array", items: { type: "string" } },
    worthApplying: {
      type: "string",
      enum: ["strong_yes", "conditional_yes", "hold"],
    },
    recommendationLabel: { type: "string" },
    recommendationReason: { type: "string" },
    comparisonSummary: { type: "string" },
  },
};

function isValidAnalysis(value) {
  return (
    value &&
    typeof value.jobId === "string" &&
    Array.isArray(value.matchedSkills) &&
    Array.isArray(value.missingSkills) &&
    Array.isArray(value.strengths) &&
    Array.isArray(value.risks) &&
    ["strong_yes", "conditional_yes", "hold"].includes(value.worthApplying) &&
    typeof value.recommendationLabel === "string" &&
    typeof value.recommendationReason === "string" &&
    typeof value.comparisonSummary === "string"
  );
}

export async function getJobAnalysis({ job, relatedVersion }) {
  const requiredSkills = job.requiredSkills ?? [];
  const deterministic = buildDeterministicJobAnalysis(job, relatedVersion);
  if (!isOpenAiConfigured()) {
    return deterministic;
  }

  try {
    const evidence = getStudioEvidence(job, relatedVersion);
    const generated = await createStructuredResponse({
      model: process.env.OPENAI_MODEL_ANALYSIS ?? "gpt-5-mini",
      name: "applyflow_job_analysis",
      schema: ANALYSIS_SCHEMA,
      input: buildAnalysisPrompt({ evidence, job, relatedVersion }),
    });

    if (!isValidAnalysis(generated)) {
      return deterministic;
    }

    return {
      ...deterministic,
      ...generated,
      jobId: job.id,
      matchedSkills: generated.matchedSkills.filter((item) =>
        deterministic.matchedSkills.includes(item),
      ),
      missingSkills: generated.missingSkills.filter((item) =>
        requiredSkills.includes(item),
      ),
      strengths: generated.strengths.length > 0 ? generated.strengths : deterministic.strengths,
      risks: generated.risks.length > 0 ? generated.risks : deterministic.risks,
    };
  } catch {
    return deterministic;
  }
}
