const mongoose = require("mongoose");

const FieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label_en: { type: String, required: true },
    label_ml: { type: String, required: true },
    prompt_en: { type: String, required: true }, // what the AI voice asks
    prompt_ml: { type: String, required: true },
    confirmSpelling: { type: Boolean, default: false },
  },
  { _id: false }
);

const ServiceSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // e.g. residence_certificate
    name_en: { type: String, required: true },
    name_ml: { type: String, required: true },
    description_en: { type: String, required: true },
    description_ml: { type: String, required: true },
    category: { type: String, trim: true, default: "certificate" },
    // keywords used by the fallback NLP matcher (lowercase, English + Malayalam)
    keywords: [{ type: String }],
    fields: [FieldSchema],
    infoOnly: { type: Boolean, default: false }, // true for FAQ / info services with no form
    infoAnswer_en: { type: String },
    infoAnswer_ml: { type: String },
    purpose_en: { type: String, trim: true, default: "" },
    purpose_ml: { type: String, trim: true, default: "" },
    requiredDocuments_en: { type: [String], default: [] },
    requiredDocuments_ml: { type: [String], default: [] },
    documentsDisclaimer_en: { type: String, trim: true, default: "" },
    documentsDisclaimer_ml: { type: String, trim: true, default: "" },
    registrationRequirements_en: { type: [String], default: [] },
    registrationRequirements_ml: { type: [String], default: [] },
    governmentFee: { type: Number, min: 0 },
    serviceCharge: { type: Number, min: 0 },
    otherCharges: { type: Number, min: 0 },
    feeInformation_en: { type: String, trim: true, default: "" },
    feeInformation_ml: { type: String, trim: true, default: "" },
    relatedDocuments_en: { type: [String], default: [] },
    relatedDocuments_ml: { type: [String], default: [] },
    processingTime_en: { type: String, trim: true, default: "" },
    processingTime_ml: { type: String, trim: true, default: "" },
    validity_en: { type: String, trim: true, default: "" },
    validity_ml: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Service", ServiceSchema);
