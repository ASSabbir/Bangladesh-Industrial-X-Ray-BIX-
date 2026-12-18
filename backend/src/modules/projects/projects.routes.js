"use strict";

const { createCrudRouter } = require("../crud/crudFactory");
const { v } = require("../../core/validator");
const Project = require("../../models/Project");

const schema = v.object({
  projectName: v.string({ min: 1, max: 200, single: true }),
  clientName: v.string({ max: 200, single: true }).optional(),
  contractorName: v.string({ max: 200, single: true }).optional(),
  contractorLogo: v.assetUrl().optional(),
  location: v.string({ max: 200, single: true }).optional(),
  summary: v.string({ max: 5000 }).optional(),
  workCategory: v.string({ max: 300, single: true }).optional(),
  yearOfExecution: v.string({ max: 20, single: true }).optional(),
  duration: v.string({ max: 100, single: true }).optional(),
  clientFeedback: v.string({ max: 3000 }).optional(),
  feedbackAuthor: v.string({ max: 300, single: true }).optional(),
  images: v.array(v.assetUrl(), { max: 30 }).optional(),
  videos: v.array(v.assetUrl(), { max: 10 }).optional(),
  relatedServices: v.array(v.objectId({ nullable: false }), { max: 20, unique: true }).optional(),
  published: v.bool().optional(),
});

module.exports = createCrudRouter({
  name: "projects",
  model: Project,
  identity: "id",
  schema,
  // Cards only show the first image, so the list returns just that one.
  listSelect: {
    projectName: 1, clientName: 1, contractorName: 1, contractorLogo: 1, summary: 1,
    workCategory: 1, yearOfExecution: 1, location: 1, createdAt: 1, images: { $slice: 1 },
  },
  detailPopulate: [{ path: "relatedServices", select: "title slug category" }],
  refs: [{ field: "relatedServices", model: () => require("../../models/Service") }],
  onDelete: async (doc) => {
    const Gallery = require("../../models/Gallery");
    await Gallery.updateMany({ project: doc._id }, { $unset: { project: 1 } });
  },
});

module.exports.schema = schema;
