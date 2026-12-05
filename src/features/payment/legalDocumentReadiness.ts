export type RegistrationLegalDocumentReadiness = {
  missingTypes?: string[];
  conditionalMissingTypes?: string[];
};

export const getMissingRegistrationLegalDocuments = (
  readiness: RegistrationLegalDocumentReadiness | null | undefined,
  requireGuardianAuthorization: boolean,
): string[] => {
  if (!readiness) {
    return requireGuardianAuthorization
      ? ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"]
      : ["PRIVACY_NOTICE", "STUDENT_TERMS"];
  }

  const missing = [...new Set([
    ...(readiness.missingTypes ?? []),
    ...(readiness.conditionalMissingTypes ?? []),
  ])];

  return requireGuardianAuthorization
    ? missing
    : missing.filter((type) => type !== "GUARDIAN_AUTHORIZATION");
};
