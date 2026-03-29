import { useEffect, useState } from "react";
import * as aiWorkflowApi from "@/features/ai-workflow/api";
import type { CvSuggestion, JobAnalysis } from "@/features/ai-workflow/types";
import type { CollaborationMode } from "@/features/cv-studio/types";
import type { Job, ResumeVersion } from "@/types";

export function useCvSuggestions(
  job: Job,
  relatedVersion: ResumeVersion | null,
  mode: CollaborationMode,
  enabled = true,
) {
  const [suggestions, setSuggestions] = useState<CvSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !job) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await aiWorkflowApi.getCvSuggestions(job.id, job, relatedVersion, mode);
        if (!cancelled) {
          setSuggestions(response.suggestions);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Unable to load AI suggestions.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [enabled, job, mode, relatedVersion]);

  return { error, loading, suggestions };
}

export function useBackendJobAnalysis(job: Job | null, enabled = true) {
  const [analysis, setAnalysis] = useState<JobAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!job || !enabled) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await aiWorkflowApi.getJobAnalysis(job.id, job);
        if (!cancelled) {
          setAnalysis(response.analysis);
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Unable to load job analysis.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [enabled, job]);

  return { analysis, error, loading };
}
