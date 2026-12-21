require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");
const serviceDetails = require("../data/publicServiceDetails");

const optionalDocumentPattern = /\b(where applicable|if applicable|if available|if required|where required)\b/i;

function normalizedName(value) {
  return String(value || "")
    .split(/\s+—\s+/)[0]
    .replace(/\([^)]*\)/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9\u0D00-\u0D7F]+/g, " ")
    .trim();
}

function namesMatch(left, right) {
  const leftName = normalizedName(left);
  const rightName = normalizedName(right);
  if (!leftName || !rightName) return false;
  if (leftName === rightName) return true;
  const leftTokens = new Set(leftName.split(/\s+/));
  const rightTokens = new Set(rightName.split(/\s+/));
  const shared = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  return shared >= 2 && shared / Math.min(leftTokens.size, rightTokens.size) >= 0.75;
}

function mergeDetails(sourceDetails, existingDetails, nameField) {
  const unusedExisting = [...existingDetails];
  const merged = sourceDetails.map((source) => {
    const matchIndex = unusedExisting.findIndex((existing) =>
      namesMatch(source[nameField], existing[nameField])
    );
    if (matchIndex === -1) return source;
    const [existing] = unusedExisting.splice(matchIndex, 1);
    return {
      ...existing,
      ...source,
      description_en: existing.description_en || source.description_en,
      description_ml: existing.description_ml || source.description_ml,
      url: source.url || existing.url || "",
      serviceKey: source.serviceKey || existing.serviceKey || "",
      to: source.to || existing.to || "",
    };
  });
  return [...merged, ...unusedExisting];
}

function legacyDetails(english = [], malayalam = [], isRelated = false) {
  return Array.from({ length: Math.max(english.length, malayalam.length) }, (_, index) => {
    const parse = (value) => {
      const [name, ...description] = String(value || "").split(/\s+—\s+/);
      return { name, description: description.join(" — ") };
    };
    const en = parse(english[index]);
    const ml = parse(malayalam[index]);
    return {
      name_en: en.name || ml.name,
      name_ml: ml.name || en.name,
      description_en: en.description,
      description_ml: ml.description,
      ...(isRelated ? { serviceKey: "", to: "", url: "" } : {
        required: !optionalDocumentPattern.test(en.name),
      }),
    };
  }).filter((item) => item.name_en || item.name_ml);
}

function toRequiredDocument(document) {
  return {
    name_en: document.en,
    name_ml: document.ml,
    description_en: "",
    description_ml: "",
    required: !optionalDocumentPattern.test(document.en),
  };
}

function toRelatedDocument(related) {
  return {
    name_en: related.name.en,
    name_ml: related.name.ml,
    description_en: related.description?.en || "",
    description_ml: related.description?.ml || "",
    serviceKey: related.serviceKey || "",
    to: related.to || "",
    url: related.href || "",
  };
}

async function syncPublicServiceDetails() {
  await connectDB();
  try {
    const keys = Object.keys(serviceDetails);
    const existing = await Service.find({ key: { $in: keys } }).lean();
    const existingKeys = new Set(existing.map((service) => service.key));
    const existingByKey = new Map(existing.map((service) => [service.key, service]));
    const missingKeys = keys.filter((key) => !existingKeys.has(key));

    if (missingKeys.length || existing.length !== keys.length) {
      throw new Error(
        `Expected one existing record for each public service; missing: ${missingKeys.join(", ") || "none"}, found: ${existing.length}.`
      );
    }

    const result = await Service.bulkWrite(
      Object.entries(serviceDetails).map(([key, details]) => {
        const service = existingByKey.get(key);
        const existingRequired = service.requiredDocumentsDetailed?.length
          ? service.requiredDocumentsDetailed
          : legacyDetails(service.requiredDocuments_en, service.requiredDocuments_ml);
        const existingRelated = service.relatedDocumentsDetailed?.length
          ? service.relatedDocumentsDetailed
          : legacyDetails(service.relatedDocuments_en, service.relatedDocuments_ml, true);
        const requiredDocumentsDetailed = mergeDetails(
          details.documents.map(toRequiredDocument),
          existingRequired,
          "name_en"
        );
        const relatedDocumentsDetailed = mergeDetails(
          details.relatedServices.map(toRelatedDocument),
          existingRelated,
          "name_en"
        );
        return {
          updateOne: {
            filter: { key },
            update: {
              $set: {
                purpose_en: details.purpose.en,
                purpose_ml: details.purpose.ml,
                requiredDocuments_en: requiredDocumentsDetailed.map((document) => document.name_en),
                requiredDocuments_ml: requiredDocumentsDetailed.map((document) => document.name_ml),
                requiredDocumentsDetailed,
                feeDetails: details.fees.map((fee) => ({
                  item_en: fee.item.en,
                  item_ml: fee.item.ml,
                  amount_en: fee.amount.en,
                  amount_ml: fee.amount.ml,
                })),
                relatedDocuments_en: relatedDocumentsDetailed.map((document) => document.name_en),
                relatedDocuments_ml: relatedDocumentsDetailed.map((document) => document.name_ml),
                relatedDocumentsDetailed,
                processingTime_en: details.timeFrame.en,
                processingTime_ml: details.timeFrame.ml,
                validity_en: details.validity.en,
                validity_ml: details.validity.ml,
              },
            },
            upsert: false,
          },
        };
      })
    );

    if (result.matchedCount !== keys.length) {
      throw new Error(`Expected to update ${keys.length} existing services; matched ${result.matchedCount}.`);
    }
    console.log(`Synchronized public details for ${result.matchedCount} existing services.`);
  } finally {
    await mongoose.disconnect();
  }
}

syncPublicServiceDetails().catch((error) => {
  console.error("Could not synchronize public service details:", error.message);
  process.exitCode = 1;
});
