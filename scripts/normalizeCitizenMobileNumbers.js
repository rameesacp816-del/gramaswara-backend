// Rewrites stored citizen mobile numbers into the canonical +<country code><number>
// form that registration now uses, so one phone number cannot belong to two accounts
// just because it was typed two ways.
//
//   npm run migrate:normalize-mobile-numbers            dry run: shows what would change
//   npm run migrate:normalize-mobile-numbers -- --apply  makes the changes
//
// Accounts are skipped, never overwritten, when the cleaned-up number would collide
// with another account or still is not a valid international number. Those are listed
// (numbers masked) so they can be sorted out by hand.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Citizen = require("../models/Citizen");
const { isValidMobileNumber, normalizeMobileNumber } = require("../utils/citizenAuth");

const apply = process.argv.includes("--apply");
const mask = (number) => (number.length > 4 ? `${"*".repeat(number.length - 4)}${number.slice(-4)}` : "****");

async function run() {
  await connectDB();

  const citizens = await Citizen.find({}).select("mobileNumber").lean();
  const owners = new Map(); // normalized number -> accounts that would own it
  for (const citizen of citizens) {
    const normalized = normalizeMobileNumber(citizen.mobileNumber);
    owners.set(normalized, [...(owners.get(normalized) || []), citizen._id]);
  }

  const changes = [];
  const collisions = [];
  const invalid = [];
  for (const citizen of citizens) {
    const normalized = normalizeMobileNumber(citizen.mobileNumber);
    if (normalized === citizen.mobileNumber) continue;
    if (!isValidMobileNumber(normalized)) invalid.push(citizen);
    else if (owners.get(normalized).length > 1) collisions.push({ citizen, normalized });
    else changes.push({ citizen, normalized });
  }

  console.log(`Accounts checked: ${citizens.length}`);
  console.log(`Already in the canonical form: ${citizens.length - changes.length - collisions.length - invalid.length}`);
  console.log(`To rewrite: ${changes.length}`);
  console.log(`Skipped, would duplicate another account's number: ${collisions.length}`);
  console.log(`Skipped, still not a valid international number: ${invalid.length}`);
  for (const { citizen, normalized } of collisions) {
    console.log(`  duplicate  ${citizen._id}  ${mask(citizen.mobileNumber)} -> ${mask(normalized)}`);
  }
  for (const citizen of invalid) {
    console.log(`  invalid    ${citizen._id}  ${mask(citizen.mobileNumber)}`);
  }

  if (!apply) {
    console.log(changes.length ? "\nDry run only. Run again with --apply to make these changes." : "\nNothing to change.");
  } else {
    for (const { citizen, normalized } of changes) {
      await Citizen.updateOne({ _id: citizen._id }, { $set: { mobileNumber: normalized } });
    }
    console.log(`\nRewrote ${changes.length} account(s).`);
  }

  await mongoose.disconnect();
}

run().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
