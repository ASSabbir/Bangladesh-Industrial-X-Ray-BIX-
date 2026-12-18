"use strict";

const { createCrudRouter } = require("../crud/crudFactory");
const { v } = require("../../core/validator");
const Service = require("../../models/Service");

const schema = v.object({
  title: v.string({ min: 1, max: 200, single: true }),
  category: v.string({ max: 100, single: true }).optional(),
  shortDescription: v.string({ max: 500 }).optional(),
  introduction: v.string({ max: 5000 }).optional(),
  detailedDescription: v.string({ max: 20000 }).optional(),
  workingProcess: v.array(v.object({ title: v.string({ max: 200, single: true }).optional(), description: v.string({ max: 2000 }).optional() }), { max: 30 }).optional(),
  features: v.array(v.string({ max: 500 }), { max: 50 }).optional(),
  benefits: v.array(v.string({ max: 500 }), { max: 50 }).optional(),
  image: v.assetUrl().optional(),
  bannerImage: v.assetUrl().optional(),
  relatedEquipment: v.array(v.objectId({ nullable: false }), { max: 4, unique: true }).optional(),
  relatedGallery: v.array(v.objectId({ nullable: false }), { max: 50, unique: true }).optional(),
  published: v.bool().optional(),
});

module.exports = createCrudRouter({
  name: "services",
  model: Service,
  identity: "slug",
  schema,
  // Fields the public cards need; heavy text (detailedDescription, workingProcess...) stays out of lists.
  listSelect: { title: 1, slug: 1, category: 1, shortDescription: 1, image: 1, createdAt: 1 },
  detailPopulate: [
    { path: "relatedEquipment", select: "name slug image manufacturer quantity shortDescription category" },
    { path: "relatedGallery", select: "title image category" },
  ],
  filters: { category: v.string({ max: 100, single: true }).optional() },
  refs: [
    { field: "relatedEquipment", model: () => require("../../models/Equipment") },
    { field: "relatedGallery", model: () => require("../../models/Gallery") },
  ],
  onDelete: async (doc) => {
    const Equipment = require("../../models/Equipment");
    const Project = require("../../models/Project");
    const Gallery = require("../../models/Gallery");
    await Promise.all([
      Equipment.updateMany({ relatedServices: doc._id }, { $pull: { relatedServices: doc._id } }),
      Project.updateMany({ relatedServices: doc._id }, { $pull: { relatedServices: doc._id } }),
      Gallery.updateMany({ service: doc._id }, { $unset: { service: 1 } }),
    ]);
  },
});

module.exports.schema = schema;
