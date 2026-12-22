const express = require("express");
const mongoose = require("mongoose");
const Application = require("../models/Application");
const Service = require("../models/Service");
const generateApplicationId = require("../utils/generateId");
const { requireAdmin } = require("../middleware/auth");
const { optionalCitizen, requireCitizen } = require("../middleware/citizenAuth");
const { limits } = require("../middleware/rateLimit");
const { isSamePhoneNumber } = require("../utils/citizenAuth");
const {
  GOVERNMENT_VERIFICATION_STATUSES,
  MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH,
  citizenGovernmentVerificationView,
} = require("../utils/governmentVerification");

const router = express.Router();

// The fields a citizen may see about an application. Deliberately leaves out the
// answers, transcript, and Razorpay order/payment identifiers.
function trackingView(application) {
  return {
    applicationId: application.applicationId,
    serviceName_en: application.serviceName_en,
    serviceName_ml: application.serviceName_ml,
    status: application.status,
    payment: application.payment
      ? {
          status: application.payment.status,
          amountPaise: application.payment.amountPaise,
          currency: application.payment.currency,
        }
      : null,
    remarks: application.remarks,
    governmentVerification: citizenGovernmentVerificationView(application),
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
  };
}

// POST /api/applications - submit a completed voice application (public)
// body: { serviceKey, answers, callerPhone, language, transcript }
// If the caller is signed in, the application is linked to their account.
router.post("/", optionalCitizen, async (req, res) => {
  try {
    const { serviceKey, answers, callerPhone, language, transcript } = req.body;

    if (!serviceKey || !answers) {
      return res.status(400).json({ message: "serviceKey and answers are required" });
    }

    const service = await Service.findOne({ key: serviceKey });
    if (!service) return res.status(404).json({ message: "Service not found" });
    if (!service.isFreeService) {
      return res.status(402).json({
        message: "Complete online payment before submitting this application.",
        code: "PAYMENT_REQUIRED",
      });
    }

    const applicationId = await generateApplicationId();

    const application = await Application.create({
      applicationId,
      serviceKey: service.key,
      serviceName_en: service.name_en,
      serviceName_ml: service.name_ml,
      answers,
      callerPhone,
      language: language || "ml",
      transcript: transcript || [],
      citizen: req.citizen?._id,
      payment: {
        status: "not_required",
        amountPaise: 0,
        currency: "INR",
      },
    });

    res.status(201).json(application);
  } catch (err) {
    res.status(500).json({ message: "Failed to submit application", error: err.message });
  }
});

// GET /api/applications/track/:applicationId - public tracking (masked)
router.get("/track/:applicationId", async (req, res) => {
  try {
    const application = await Application.findOne({
      applicationId: req.params.applicationId.toUpperCase(),
    });
    if (!application) {
      return res.status(404).json({ message: "No application found with that ID" });
    }
    res.json(trackingView(application));
  } catch (err) {
    res.status(500).json({ message: "Failed to track application", error: err.message });
  }
});

// GET /api/applications/mine - the signed-in citizen's own applications, newest first.
// Must stay above the admin "/:id" route so "mine" is not read as an application id.
const MAX_MY_APPLICATIONS = 100;
router.get("/mine", requireCitizen, async (req, res) => {
  try {
    const applications = await Application.find({ citizen: req.citizen._id })
      .select("applicationId serviceName_en serviceName_ml status payment remarks governmentVerification createdAt updatedAt")
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_MY_APPLICATIONS)
      .lean();
    res.json({ applications: applications.map(trackingView) });
  } catch (err) {
    console.error("Could not load citizen applications:", err.message);
    res.status(500).json({ message: "Could not load your applications." });
  }
});

// GET /api/applications/mine/:applicationId/slip - full slip details for the owner.
router.get("/mine/:applicationId/slip", requireCitizen, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const application = await Application.findOne({
      applicationId: req.params.applicationId.toUpperCase(),
      citizen: req.citizen._id,
    })
      .select("applicationId serviceKey serviceName_en serviceName_ml answers callerPhone language status payment governmentVerification createdAt")
      .lean();
    if (!application) return res.status(404).json({ message: "Application not found." });

    const service = await Service.findOne({ key: application.serviceKey }).select("fields").lean();
    const answers = application.answers instanceof Map
      ? Object.fromEntries(application.answers.entries())
      : application.answers || {};

    res.json({
      application: {
        ...application,
        answers,
        governmentVerification: citizenGovernmentVerificationView(application),
      },
      serviceFields: service?.fields || [],
      applicantName: req.citizen.name || "",
    });
  } catch (err) {
    console.error("Could not load citizen application slip:", err.message);
    res.status(500).json({ message: "Could not load this application slip." });
  }
});

// POST /api/applications/claim - add an older, unlinked application to the signed-in
// citizen's account. Applications filed as a guest, or before accounts could own
// them, have no owner. Proof of ownership is the application ID plus the mobile
// number it was filed with. Applications that already belong to an account are
// never moved, and every failure gets the same answer so this cannot be used to
// find out which IDs exist or which phone numbers are on them.
// body: { applicationId, mobileNumber }
const CLAIM_FAILED_MESSAGE =
  "We could not match that application ID and mobile number. Check both and try again.";
const CITIZEN_VIEW_FIELDS =
  "applicationId serviceName_en serviceName_ml status payment remarks governmentVerification createdAt updatedAt";

router.post("/claim", requireCitizen, limits.claimApplicationPerIp, limits.claimApplication, async (req, res) => {
  const { applicationId, mobileNumber } = req.body || {};
  if (
    typeof applicationId !== "string" ||
    typeof mobileNumber !== "string" ||
    !applicationId.trim() ||
    !mobileNumber.trim() ||
    applicationId.length > 40 ||
    mobileNumber.length > 30
  ) {
    return res.status(400).json({ message: "Enter the application ID and the mobile number it was filed with." });
  }

  try {
    const application = await Application.findOne({
      applicationId: applicationId.trim().toUpperCase(),
    }).select(`${CITIZEN_VIEW_FIELDS} callerPhone citizen`);

    if (application?.citizen && String(application.citizen) === String(req.citizen._id)) {
      return res.json({ application: trackingView(application), alreadyAdded: true });
    }
    if (!application || application.citizen || !isSamePhoneNumber(application.callerPhone, mobileNumber)) {
      return res.status(404).json({ message: CLAIM_FAILED_MESSAGE });
    }

    // The unowned check is repeated in the update itself, so two people claiming
    // the same application at the same moment cannot both win. timestamps: false
    // keeps "last updated" meaning the last real change to the application.
    const claimed = await Application.findOneAndUpdate(
      { _id: application._id, citizen: null },
      { $set: { citizen: req.citizen._id } },
      { new: true, timestamps: false }
    ).select(CITIZEN_VIEW_FIELDS);
    if (!claimed) return res.status(404).json({ message: CLAIM_FAILED_MESSAGE });

    res.json({ application: trackingView(claimed) });
  } catch (err) {
    console.error("Could not add application to citizen account:", err.message);
    res.status(500).json({ message: "Could not add that application. Please try again." });
  }
});

// ---- Admin-only routes below ----

// GET /api/applications - list all (admin)
router.get("/", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const { status, serviceKey } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (serviceKey) filter.serviceKey = serviceKey;

    const applications = await Application.find(filter).sort({ createdAt: -1 });
    res.json(applications);
  } catch (err) {
    res.status(500).json({ message: "Failed to load applications", error: err.message });
  }
});

// GET /api/applications/:id - single application detail (admin)
router.get("/:id", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const id = req.params.id;
    const filter = mongoose.isValidObjectId(id)
      ? { _id: id }
      : { applicationId: id.toUpperCase() };
    const application = await Application.findOne(filter);
    if (!application) return res.status(404).json({ message: "Application not found" });
    res.json(application);
  } catch (err) {
    res.status(500).json({ message: "Failed to load application", error: err.message });
  }
});

// PATCH /api/applications/:id/status - update status (admin)
router.patch("/:id/status", requireAdmin, async (req, res) => {
  try {
    const { status, remarks } = req.body;
    const allowed = [
      "Pending Verification",
      "Verified",
      "Under Processing",
      "Documents Required",
      "Approved",
      "Rejected",
      "Completed",
      "Submitted",
    ];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${allowed.join(", ")}` });
    }

    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { status, ...(remarks !== undefined ? { remarks } : {}) },
      { new: true, runValidators: true }
    );
    if (!application) return res.status(404).json({ message: "Application not found" });
    res.json(application);
  } catch (err) {
    res.status(500).json({ message: "Failed to update application", error: err.message });
  }
});

// PATCH /api/applications/:id/government-verification - record the government
// verification outcome (admin). body: { status, note? }
// The note is for officers only; applicants see just the outcome and its date.
router.patch("/:id/government-verification", requireAdmin, async (req, res) => {
  const { status, note } = req.body || {};
  if (!GOVERNMENT_VERIFICATION_STATUSES.includes(status)) {
    return res.status(400).json({
      message: `status must be one of: ${GOVERNMENT_VERIFICATION_STATUSES.join(", ")}`,
    });
  }
  if (note !== undefined && (typeof note !== "string" || note.length > MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH)) {
    return res.status(400).json({
      message: `note must be text of at most ${MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH} characters`,
    });
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Application not found" });
  }

  const update = {
    "governmentVerification.status": status,
    "governmentVerification.updatedAt": new Date(),
    "governmentVerification.updatedBy": req.admin.name || req.admin.username || "Officer",
  };
  if (note !== undefined) update["governmentVerification.note"] = note.trim();

  try {
    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!application) return res.status(404).json({ message: "Application not found" });
    res.json(application);
  } catch (err) {
    console.error("Could not update government verification:", err.message);
    res.status(500).json({ message: "Failed to update government verification" });
  }
});

module.exports = router;
