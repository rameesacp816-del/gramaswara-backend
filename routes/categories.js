const express = require("express");
const Category = require("../models/Category");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.json(categories);
  } catch (err) {
    res.status(500).json({ message: "Failed to load categories", error: err.message });
  }
});

router.post("/", requireAdmin, async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const name_ml = req.body.name_ml?.trim() || "";
    if (!name) return res.status(400).json({ message: "Category name is required" });

    const category = await Category.create({ name, name_ml });
    res.status(201).json(category);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "Category already exists" });
    }
    res.status(400).json({ message: "Failed to create category", error: err.message });
  }
});

router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.name_ml !== undefined) updates.name_ml = req.body.name_ml.trim();

    const category = await Category.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json(category);
  } catch (err) {
    res.status(400).json({ message: "Failed to update category", error: err.message });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json({ message: "Category deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete category", error: err.message });
  }
});

module.exports = router;
