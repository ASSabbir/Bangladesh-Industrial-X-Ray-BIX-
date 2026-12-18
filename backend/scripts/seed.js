"use strict";

/**
 * Loads the starter website content (services, equipment, projects, gallery, training).
 *
 *   npm run seed                 -> refused when NODE_ENV=production (protects live data)
 *   npm run seed -- --force      -> DELETES all existing content collections first, then re-seeds
 *
 * Admin accounts, contact messages and the audit log are never touched.
 */
const config = require("../src/config");
const mongoose = require("mongoose");
const { connectDB, disconnectDB } = require("../src/config/db");
const Service = require("../src/models/Service");
const Equipment = require("../src/models/Equipment");
const Gallery = require("../src/models/Gallery");
const Project = require("../src/models/Project");
const Training = require("../src/models/Training");
const { services, equipment, projects, gallery, training } = require("./seedData");

const force = process.argv.includes("--force");

async function run() {
  if (config.isProd && !force) {
    console.error(
      "\nRefusing to seed: NODE_ENV=production and this would DELETE all existing content.\n" +
        "If that is really what you want, run:  npm run seed -- --force\n"
    );
    process.exit(1);
  }

  await connectDB();
  console.log(`Database: ${mongoose.connection.name}`);
  console.log("Clearing existing content collections...");
  await Promise.all([Service.deleteMany({}), Equipment.deleteMany({}), Gallery.deleteMany({}), Project.deleteMany({}), Training.deleteMany({})]);

  console.log("Seeding equipment...");
  const createdEquipment = await Equipment.insertMany(equipment);

  console.log("Seeding services...");
  const createdServices = [];
  for (const s of services) createdServices.push(await Service.create(s)); // eslint-disable-line no-await-in-loop

  console.log("Seeding projects...");
  const createdProjects = await Project.insertMany(projects);

  console.log("Seeding gallery...");
  const createdGallery = await Gallery.insertMany(gallery.map((g, i) => ({ ...g, project: createdProjects[i % createdProjects.length]._id })));

  if (createdServices[0] && createdEquipment.length > 2) {
    createdServices[0].relatedEquipment = [createdEquipment[0]._id, createdEquipment[1]._id, createdEquipment[2]._id];
    createdServices[0].relatedGallery = [createdGallery[0]._id];
    await createdServices[0].save();
  }
  if (createdServices[5] && createdEquipment.length > 4) {
    createdServices[5].relatedEquipment = [createdEquipment[3]._id, createdEquipment[4]._id];
    createdServices[5].relatedGallery = [createdGallery[1]._id];
    await createdServices[5].save();
  }
  if (createdEquipment[0] && createdServices[0]) {
    createdEquipment[0].relatedServices = [createdServices[0]._id];
    await createdEquipment[0].save();
  }

  console.log("Seeding training...");
  await Training.insertMany(training);

  console.log("\nSeeding complete. Create the admin login with:  npm run admin:create");
  await disconnectDB();
}

run().catch(async (err) => {
  console.error("Seeding failed:", err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
