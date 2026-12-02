export function useTrialGate() {
  const used = typeof window !== "undefined" && localStorage.getItem("af_free_trial_used") === "true";
  return { isTrialExpired: used, daysRemaining: used ? 0 : 1 };
}
