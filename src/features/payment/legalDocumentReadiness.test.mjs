import test from "node:test";
import assert from "node:assert/strict";
import { getMissingRegistrationLegalDocuments } from "./legalDocumentReadiness.ts";

test("adult readiness does not require guardian authorization", () => {
  assert.deepEqual(
    getMissingRegistrationLegalDocuments({
      missingTypes: ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
    }, false),
    ["PRIVACY_NOTICE", "STUDENT_TERMS"],
  );
});

test("adult registration is not blocked when only guardian authorization is missing", () => {
  assert.deepEqual(
    getMissingRegistrationLegalDocuments({
      missingTypes: [],
      conditionalMissingTypes: ["GUARDIAN_AUTHORIZATION"],
    }, false),
    [],
  );
});

test("minor readiness requires privacy notice, terms and guardian authorization", () => {
  assert.deepEqual(
    getMissingRegistrationLegalDocuments({
      missingTypes: ["PRIVACY_NOTICE"],
      conditionalMissingTypes: ["STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
    }, true),
    ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
  );
});

test("minor readiness remains compatible with the earlier combined missingTypes response", () => {
  assert.deepEqual(
    getMissingRegistrationLegalDocuments({
      missingTypes: ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
    }, true),
    ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
  );
});

test("missing readiness fails closed with age-appropriate requirements", () => {
  assert.deepEqual(
    getMissingRegistrationLegalDocuments(null, false),
    ["PRIVACY_NOTICE", "STUDENT_TERMS"],
  );
  assert.deepEqual(
    getMissingRegistrationLegalDocuments(undefined, true),
    ["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"],
  );
});
