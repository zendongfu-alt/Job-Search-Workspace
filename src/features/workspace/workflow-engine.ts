import { candidateProfile } from "@/data/mockData";
import type { Job, ResumeVersion } from "@/types";

export type WorthApplyingRating = "strong_yes" | "conditional_yes" | "hold";

export type JobCvAnalysis = {
  matchedSkills: string[];
  missingSkills: string[];
  cvStrengths: string[];
  cvUpdateSuggestions: string[];
  worthApplying: WorthApplyingRating;
  recommendationLabel: string;
  recommendationReason: string;
  comparisonSummary: string;
  automationReady: boolean;
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function tokenize(value: string) {
  return normalize(value)
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function includesSkill(signalCorpus: string, phrase: string) {
  const normalizedPhrase = normalize(phrase).trim();
  if (!normalizedPhrase) return false;
  if (signalCorpus.includes(normalizedPhrase)) return true;

  const tokens = tokenize(phrase);
  if (tokens.length === 0) return false;

  return tokens.some((token) => signalCorpus.includes(token));
}

function buildSignalCorpus(job: Job, relatedVersion: ResumeVersion | null) {
  return normalize(
    [
      candidateProfile.summary,
      ...candidateProfile.summaryLines,
      ...candidateProfile.coreSkills,
      ...candidateProfile.evidenceLibrary.map((item) => `${item.title} ${item.bullet} ${item.tags.join(" ")}`),
      ...(relatedVersion?.highlights ?? []),
      ...(relatedVersion?.changes ?? []),
      ...(relatedVersion?.keywords ?? []),
      job.strongestFitSignal,
    ].join(" "),
  );
}

function pickStrengths(job: Job) {
  const roleTerms = normalize(
    `${job.title} ${job.summary} ${job.requiredSkills.join(" ")} ${job.keySkills.join(" ")}`,
  );

  return candidateProfile.evidenceLibrary
    .filter((item) => item.tags.some((tag) => roleTerms.includes(normalize(tag))))
    .slice(0, 3)
    .map((item) => item.title);
}

function buildUpdateSuggestions(job: Job, missingSkills: string[]) {
  const suggestions = new Set<string>();

  if (missingSkills.length > 0) {
    suggestions.add(`Add grounded evidence or phrasing for ${missingSkills[0]}.`);
  }

  if (job.requiredSkills.some((skill) => /api|integration|interface/i.test(skill))) {
    suggestions.add("Pull API governance and enterprise integration language into the visible CV sections.");
  }

  if (job.requiredSkills.some((skill) => /lead|stakeholder|governance|architecture/i.test(skill))) {
    suggestions.add("Promote architecture leadership and stakeholder decision ownership earlier in the draft.");
  }

  if (job.requiredSkills.some((skill) => /cloud|azure|aws/i.test(skill))) {
    suggestions.add("Make cloud and target-state platform modernization evidence more explicit.");
  }

  if (suggestions.size === 0) {
    suggestions.add("Tighten the summary and top experience bullets around the strongest role-fit signals.");
  }

  return Array.from(suggestions).slice(0, 4);
}

export function buildJobCvAnalysis(
  job: Job,
  relatedVersion: ResumeVersion | null,
): JobCvAnalysis {
  const signalCorpus = buildSignalCorpus(job, relatedVersion);
  const matchedSkills = job.requiredSkills.filter((skill) => includesSkill(signalCorpus, skill));
  const missingSkills = job.requiredSkills.filter((skill) => !matchedSkills.includes(skill));
  const cvStrengths = pickStrengths(job);
  const cvUpdateSuggestions = buildUpdateSuggestions(job, missingSkills);

  const roleContextThin =
    job.summary.length < 90 &&
    job.requiredSkills.length < 3 &&
    job.fitReasons.length < 2;

  let worthApplying: WorthApplyingRating = "hold";

  if (!roleContextThin && job.matchScore >= 85 && missingSkills.length <= 1) {
    worthApplying = "strong_yes";
  } else if (!roleContextThin && job.matchScore >= 72 && missingSkills.length <= 3) {
    worthApplying = "conditional_yes";
  }

  const recommendationLabel =
    worthApplying === "strong_yes"
      ? job.workflowStage === "cv_ready"
        ? "Worth applying now"
        : "Worth applying after this CV pass"
      : worthApplying === "conditional_yes"
        ? "Worth applying if you tighten the CV first"
        : "Keep in review";

  const recommendationReason =
    worthApplying === "strong_yes"
      ? "The role aligns well with your existing evidence and needs limited CV adjustment before submission."
      : worthApplying === "conditional_yes"
        ? "There is a real fit here, but the CV should close a few specific gaps before you spend application effort."
        : "The role signal is still too thin or too weak to justify deeper CV work yet.";

  const comparisonSummary =
    matchedSkills.length > 0
      ? `${matchedSkills.length}/${job.requiredSkills.length || 1} required skill signals are already visible in the current CV baseline.`
      : "The current CV baseline does not yet expose enough matching signals for this role.";

  const automationReady =
    worthApplying !== "hold" &&
    (job.workflowStage === "reviewed" ||
      job.workflowStage === "cv_in_progress" ||
      job.workflowStage === "cv_ready");

  return {
    matchedSkills,
    missingSkills,
    cvStrengths,
    cvUpdateSuggestions,
    worthApplying,
    recommendationLabel,
    recommendationReason,
    comparisonSummary,
    automationReady,
  };
}
