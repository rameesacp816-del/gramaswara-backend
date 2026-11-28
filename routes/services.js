const express = require("express");
const mongoose = require("mongoose");
const Service = require("../models/Service");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

// GET /api/services - list all services (used by frontend to render the
// service list and to drive the voice form field-by-field)
router.get("/", async (req, res) => {
  try {
    const services = await Service.find().sort({ name_en: 1 });
    res.json(services);
  } catch (err) {
    res.status(500).json({ message: "Failed to load services", error: err.message });
  }
});

// GET /api/services/:id-or-key
router.get("/:id", async (req, res) => {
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
    const service = await Service.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!service) return res.status(404).json({ message: "Service not found" });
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
