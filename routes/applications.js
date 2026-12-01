const express = require("express");
const mongoose = require("mongoose");
const Application = require("../models/Application");
const Service = require("../models/Service");
const generateApplicationId = require("../utils/generateId");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

// POST /api/applications - submit a completed voice application (public)
// body: { serviceKey, answers, callerPhone, language, transcript }
router.post("/", async (req, res) => {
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
    res.json({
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
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to track application", error: err.message });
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

module.exports = router;
