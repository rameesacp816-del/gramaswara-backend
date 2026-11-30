const express = require("express");
const mongoose = require("mongoose");
const Citizen = require("../models/Citizen");
const { requireAdmin } = require("../middleware/auth");
const {
  isValidEmail,
  isValidMobileNumber,
  normalizeEmail,
  normalizeMobileNumber,
} = require("../utils/citizenAuth");

const router = express.Router();
const PROFILE_FIELDS = ["name", "email", "mobileNumber"];
const MAX_PAGE_SIZE = 100;

function publicCitizen(citizen) {
  return {
    _id: citizen._id,
    name: citizen.name,
    email: citizen.email,
    mobileNumber: citizen.mobileNumber,
    isActive: citizen.isActive !== false,
    createdAt: citizen.createdAt,
    updatedAt: citizen.updatedAt,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validObjectId(id) {
  return mongoose.isValidObjectId(id);
}

router.get("/", requireAdmin, async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);

  if (!Number.isInteger(page) || page < 1) {
    return res.status(400).json({ message: "page must be a positive integer." });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    return res.status(400).json({ message: `limit must be between 1 and ${MAX_PAGE_SIZE}.` });
  }
  if (req.query.search !== undefined && typeof req.query.search !== "string") {
    return res.status(400).json({ message: "search must be a string." });
  }
  const search = (req.query.search || "").trim();
  if (search.length > 100) {
    return res.status(400).json({ message: "search must be 100 characters or fewer." });
  }

  const filter = {};
  if (search) {
    const expression = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: expression },
      { email: expression },
      { mobileNumber: expression },
    ];
  }

  try {
    const [citizens, total] = await Promise.all([
      Citizen.find(filter)
        .select("name email mobileNumber isActive createdAt updatedAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Citizen.countDocuments(filter),
    ]);

    return res.json({
      citizens: citizens.map(publicCitizen),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Could not load citizen accounts:", error.message);
    return res.status(500).json({ message: "Could not load citizen accounts." });
  }
});

router.patch("/:id", requireAdmin, async (req, res) => {
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid citizen ID." });
  }
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ message: "Provide profile fields to update." });
  }

  const providedFields = Object.keys(req.body);
  if (providedFields.some((field) => !PROFILE_FIELDS.includes(field))) {
    return res.status(400).json({ message: "Only name, email, and mobileNumber can be updated." });
  }
  if (providedFields.length === 0) {
    return res.status(400).json({ message: "Provide at least one profile field to update." });
  }

  const updates = {};
  if (Object.hasOwn(req.body, "name")) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ message: "Name must be between 2 and 100 characters." });
    }
    updates.name = name;
  }
  if (Object.hasOwn(req.body, "email")) {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    updates.email = email;
  }
  if (Object.hasOwn(req.body, "mobileNumber")) {
    const mobileNumber = normalizeMobileNumber(req.body.mobileNumber);
    if (!isValidMobileNumber(mobileNumber)) {
      return res.status(400).json({ message: "Enter a valid mobile number with country code if needed." });
    }
    updates.mobileNumber = mobileNumber;
  }

  try {
    const citizen = await Citizen.findById(req.params.id);
    if (!citizen) return res.status(404).json({ message: "Citizen account not found." });

    Object.assign(citizen, updates);
    await citizen.save();
    return res.json({ citizen: publicCitizen(citizen) });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || error.keyValue || {})[0];
      const label = field === "mobileNumber" ? "mobile number" : "email";
      return res.status(409).json({ message: `Another account already uses this ${label}.` });
    }
    console.error("Could not update citizen account:", error.message);
    return res.status(500).json({ message: "Could not update citizen account." });
  }
});

router.patch("/:id/status", requireAdmin, async (req, res) => {
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid citizen ID." });
  }
  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body) ||
    typeof req.body.isActive !== "boolean"
  ) {
    return res.status(400).json({ message: "isActive must be a boolean." });
  }

  try {
    const citizen = await Citizen.findById(req.params.id);
    if (!citizen) return res.status(404).json({ message: "Citizen account not found." });

    const wasActive = citizen.isActive !== false;
    if (wasActive !== req.body.isActive) {
      citizen.isActive = req.body.isActive;
      if (wasActive && !req.body.isActive) citizen.sessionVersion += 1;
      await citizen.save();
    }
    return res.json({ citizen: publicCitizen(citizen) });
  } catch (error) {
    console.error("Could not update citizen account status:", error.message);
    return res.status(500).json({ message: "Could not update citizen account status." });
  }
});

module.exports = router;
