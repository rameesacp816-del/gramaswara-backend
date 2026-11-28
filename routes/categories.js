const express = require("express");
const Category = require("../models/Category");
const Service = require("../models/Service");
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
    const name_ml = req.body.name_ml?.trim();
    if (!name || !name_ml) {
      return res.status(400).json({ message: "Category names are required in English and Malayalam" });
    }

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
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.name_ml !== undefined) updates.name_ml = String(req.body.name_ml).trim();
    if (updates.name !== undefined && !updates.name) {
      return res.status(400).json({ message: "Category name is required in English" });
    }
    if (updates.name_ml !== undefined && !updates.name_ml) {
      return res.status(400).json({ message: "Category name is required in Malayalam" });
    }

    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });
    const previousName = category.name;
    const updatedName = updates.name || previousName;
    let serviceIdsToRestore = [];

    try {
      if (updatedName !== previousName) {
        const services = await Service.find({ category: previousName }).select("_id").lean();
        serviceIdsToRestore = services.map((service) => service._id);
        if (serviceIdsToRestore.length) {
          await Service.updateMany(
            { _id: { $in: serviceIdsToRestore } },
            { $set: { category: updatedName } }
          );
        }
      }

      category.set(updates);
      await category.save();
    } catch (updateError) {
      if (updatedName !== previousName && serviceIdsToRestore.length) {
        try {
          await Service.updateMany(
            { _id: { $in: serviceIdsToRestore }, category: updatedName },
            { $set: { category: previousName } }
          );
        } catch (rollbackError) {
          console.error("Failed to restore services after a category rename failed", rollbackError);
        }
      }
      throw updateError;
    }

    res.json(category);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "Category already exists" });
    res.status(400).json({ message: "Failed to update category", error: err.message });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });
    const serviceCount = await Service.countDocuments({ category: category.name });
    if (serviceCount > 0) {
      return res.status(409).json({
        message: "Reassign this category's services before deleting it",
        serviceCount,
      });
    }
    await category.deleteOne();
    res.json({ message: "Category deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete category", error: err.message });
  }
});

module.exports = router;
