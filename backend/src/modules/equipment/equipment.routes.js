"use strict";

const { createCrudRouter } = require("../crud/crudFactory");
const { v } = require("../../core/validator");
const Equipment = require("../../models/Equipment");

const schema = v.object({
  name: v.string({ min: 1, max: 200, single: true }),
  category: v.string({ max: 100, single: true }).optional(),
  manufacturer: v.string({ max: 200, single: true }).optional(),
  model: v.string({ max: 200, single: true }).optional(),
  quantity: v.string({ max: 100, single: true }).optional(),
  shortDescription: v.string({ max: 500 }).optional(),
  description: v.string({ max: 10000 }).optional(),
  workingPrinciple: v.string({ max: 5000 }).optional(),
  specifications: v.array(v.object({ label: v.string({ max: 200, single: true }).optional(), value: v.string({ max: 500, single: true }).optional() }), { max: 60 }).optional(),
  features: v.array(v.string({ max: 500 }), { max: 50 }).optional(),
  image: v.assetUrl().optional(),
  images: v.array(v.assetUrl(), { max: 20 }).optional(),
  relatedServices: v.array(v.objectId({ nullable: false }), { max: 20, unique: true }).optional(),
  published: v.bool().optional(),
});

module.exports = createCrudRouter({
  name: "equipment",
  model: Equipment,
  identity: "slug",
  schema,
  listSelect: { name: 1, slug: 1, manufacturer: 1, quantity: 1, shortDescription: 1, image: 1, category: 1, createdAt: 1 },
  detailPopulate: [{ path: "relatedServices", select: "title slug category image" }],
  filters: { category: v.string({ max: 100, single: true }).optional() },
  refs: [{ field: "relatedServices", model: () => require("../../models/Service") }],
  onDelete: async (doc) => {
    const Service = require("../../models/Service");
    const Gallery = require("../../models/Gallery");
    await Promise.all([
      Service.updateMany({ relatedEquipment: doc._id }, { $pull: { relatedEquipment: doc._id } }),
      Gallery.updateMany({ equipment: doc._id }, { $unset: { equipment: 1 } }),
    ]);
  },
});

module.exports.schema = schema;
