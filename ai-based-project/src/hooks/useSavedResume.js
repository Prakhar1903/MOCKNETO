import { useEffect, useState } from "react";
import API from "../api.jsx";

/**
 * Checks whether the current user has a saved CV on their profile and
 * defaults resume-tailored mode to enabled when no explicit route preference was passed.
 */
export function useSavedResume(explicitPreference) {
  const [hasResume, setHasResume] = useState(false);
  const [useResumeQuestions, setUseResumeQuestions] = useState(() =>
    explicitPreference === undefined ? false : Boolean(explicitPreference)
  );

  useEffect(() => {
    let cancelled = false;
    API.get("/me")
      .then((res) => {
        if (cancelled) return;
        const text = res.data?.user?.resumeText;
        if (text && text.trim().length > 10) {
          setHasResume(true);
          if (explicitPreference === undefined) {
            setUseResumeQuestions(true);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [explicitPreference]);

  return { hasResume, useResumeQuestions, setUseResumeQuestions };
}
