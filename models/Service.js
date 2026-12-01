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

const DocumentDetailsSchema = new mongoose.Schema(
  {
    name_en: { type: String, trim: true, required: true },
    name_ml: { type: String, trim: true, required: true },
    description_en: { type: String, trim: true, default: "" },
    description_ml: { type: String, trim: true, default: "" },
    required: { type: Boolean, default: true },
    serviceKey: { type: String, trim: true, default: "" },
    to: { type: String, trim: true, default: "" },
    url: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator(value) {
          if (!value) return true;
          try {
            const parsed = new URL(value);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Related document links must use http or https.",
      },
    },
  },
  { _id: false }
);

const FeeDetailsSchema = new mongoose.Schema(
  {
    item_en: { type: String, trim: true, default: "" },
    item_ml: { type: String, trim: true, default: "" },
    amount_en: { type: String, trim: true, default: "" },
    amount_ml: { type: String, trim: true, default: "" },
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
    requiredDocumentsDetailed: { type: [DocumentDetailsSchema], default: [] },
    documentsDisclaimer_en: { type: String, trim: true, default: "" },
    documentsDisclaimer_ml: { type: String, trim: true, default: "" },
    registrationRequirements_en: { type: [String], default: [] },
    registrationRequirements_ml: { type: [String], default: [] },
    governmentFee: { type: Number, min: 0 },
    serviceCharge: { type: Number, min: 0 },
    otherCharges: { type: Number, min: 0 },
    stampCharge: { type: Number, min: 0 },
    scanningPrintingChargePerPage: { type: Number, min: 0 },
    feeTotal: { type: Number, min: 0 },
    isFreeService: { type: Boolean, default: false },
    feeInformation_en: { type: String, trim: true, default: "" },
    feeInformation_ml: { type: String, trim: true, default: "" },
    feeDetails: { type: [FeeDetailsSchema], default: [] },
    concessions_en: { type: String, trim: true, default: "" },
    concessions_ml: { type: String, trim: true, default: "" },
    relatedDocuments_en: { type: [String], default: [] },
    relatedDocuments_ml: { type: [String], default: [] },
    relatedDocumentsDetailed: { type: [DocumentDetailsSchema], default: [] },
    processingTime_en: { type: String, trim: true, default: "" },
    processingTime_ml: { type: String, trim: true, default: "" },
    expectedDelivery_en: { type: String, trim: true, default: "" },
    expectedDelivery_ml: { type: String, trim: true, default: "" },
    validity_en: { type: String, trim: true, default: "" },
    validity_ml: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Service", ServiceSchema);
