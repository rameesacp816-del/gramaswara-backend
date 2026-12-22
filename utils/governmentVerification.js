// Government verification is tracked separately from the application's main
// status: an officer records whether the applicant's details were confirmed
// against government records. Every application starts as "Pending".
const GOVERNMENT_VERIFICATION_STATUSES = ["Pending", "Verified", "Not Verified"];
const DEFAULT_GOVERNMENT_VERIFICATION_STATUS = "Pending";
const MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH = 500;

// Applications saved before this field existed have no value; they read as Pending.
function governmentVerificationStatus(application) {
  const status = application?.governmentVerification?.status;
  return GOVERNMENT_VERIFICATION_STATUSES.includes(status) ? status : DEFAULT_GOVERNMENT_VERIFICATION_STATUS;
}

// What an applicant may see: the outcome and when it was recorded. The officer's
// note and name stay internal.
function citizenGovernmentVerificationView(application) {
  return {
    status: governmentVerificationStatus(application),
    updatedAt: application?.governmentVerification?.updatedAt || null,
  };
}

module.exports = {
  DEFAULT_GOVERNMENT_VERIFICATION_STATUS,
  GOVERNMENT_VERIFICATION_STATUSES,
  MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH,
  citizenGovernmentVerificationView,
  governmentVerificationStatus,
};
