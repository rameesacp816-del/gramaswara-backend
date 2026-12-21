const express = require("express");
const mongoose = require("mongoose");
const Service = require("../models/Service");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

// GET /api/services - list all services (used by frontend to render the
// service list and to drive the voice form field-by-field)
router.get("/", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const services = await Service.find().sort({ name_en: 1 });
    res.json(services);
  } catch (err) {
    res.status(500).json({ message: "Failed to load services", error: err.message });
  }
});

// GET /api/services/:id-or-key
router.get("/:id", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const serviceId = req.params.id;
    const service = mongoose.isValidObjectId(serviceId)
      ? await Service.findOne({ $or: [{ _id: serviceId }, { key: serviceId }] })
      : await Service.findOne({ key: serviceId });
    if (!service) return res.status(404).json({ message: "Service not found" });
    res.json(service);
  } catch (err) {
    res.status(500).json({ message: "Failed to load service", error: err.message });
  }
});

// Admin-only service management
router.post("/", requireAdmin, async (req, res) => {
  try {
    const service = await Service.create({
      ...req.body,
      fields: Array.isArray(req.body.fields) ? req.body.fields : [],
    });
    res.status(201).json(service);
  } catch (err) {
    res.status(400).json({ message: "Failed to create service", error: err.message });
  }
});

router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found" });
    if (req.body.key !== undefined && req.body.key !== service.key) {
      return res.status(400).json({ message: "A service key cannot be changed after creation" });
    }
    if (
      service.key === "residence_certificate" &&
      req.body.requiredDocumentsDetailed !== undefined &&
      (!Array.isArray(req.body.requiredDocumentsDetailed) ||
        req.body.requiredDocumentsDetailed.some((document) =>
          !document ||
          !["name_en", "name_ml", "description_en", "description_ml"].every(
            (field) => typeof document[field] === "string" && document[field].trim()
          )
        ))
    ) {
      return res.status(400).json({
        message: "Residence Certificate documents need names and descriptions in English and Malayalam",
      });
    }

    const updates = { ...req.body };
    delete updates._id;
    delete updates.__v;
    delete updates.createdAt;
    delete updates.updatedAt;
    delete updates.key;

    if (
      service.key === "residence_certificate" &&
      ["governmentFee", "serviceCharge", "otherCharges", "stampCharge", "feeTotal"].some(
        (field) => Object.prototype.hasOwnProperty.call(updates, field)
      )
    ) {
      const getAmount = (field) => {
        const value = Object.prototype.hasOwnProperty.call(updates, field)
          ? updates[field]
          : service[field];
        if (value === null || value === undefined || value === "") return null;
        const amount = Number(value);
        return Number.isFinite(amount) ? amount : null;
      };
      const governmentFee = getAmount("governmentFee");
      const serviceCharge = getAmount("serviceCharge");
      const otherCharges = getAmount("otherCharges") || 0;
      const stampCharge = getAmount("stampCharge") || 0;
      updates.feeTotal = governmentFee === null || serviceCharge === null
        ? null
        : governmentFee + serviceCharge + otherCharges + stampCharge;
    }

    service.set(updates);
    await service.save();
    res.json(service);
  } catch (err) {
    res.status(400).json({ message: "Failed to update service", error: err.message });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found" });
    res.json({ message: "Service deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete service", error: err.message });
  }
});

module.exports = router;
