"use strict";

const { createCrudRouter } = require("../crud/crudFactory");
const { v } = require("../../core/validator");
const Gallery = require("../../models/Gallery");

const schema = v.object({
  title: v.string({ min: 1, max: 200, single: true }),
  image: v.assetUrl({ allowEmpty: false }), // required on create
  description: v.string({ max: 2000 }).optional(),
  projectName: v.string({ max: 200, single: true }).optional(),
  category: v.string({ max: 100, single: true }).optional(),
  date: v.date().optional(),
  service: v.objectId().optional(),
  equipment: v.objectId().optional(),
  project: v.objectId().optional(),
  published: v.bool().optional(),
});

module.exports = createCrudRouter({
  name: "gallery",
  model: Gallery,
  identity: "id",
  schema,
  listSelect: { title: 1, image: 1, description: 1, projectName: 1, category: 1, date: 1, createdAt: 1 },
  detailPopulate: [
    { path: "service", select: "title slug category" },
    { path: "equipment", select: "name slug category" },
    { path: "project", select: "projectName" },
  ],
  // ObjectIds are validated as ids, so a query like ?service[$ne]=x can never reach MongoDB.
  filters: {
    category: v.string({ max: 100, single: true }).optional(),
    service: v.objectId({ nullable: false }).optional(),
    equipment: v.objectId({ nullable: false }).optional(),
    project: v.objectId({ nullable: false }).optional(),
  },
  refs: [
    { field: "service", model: () => require("../../models/Service") },
    { field: "equipment", model: () => require("../../models/Equipment") },
    { field: "project", model: () => require("../../models/Project") },
  ],
  onDelete: async (doc) => {
    const Service = require("../../models/Service");
    await Service.updateMany({ relatedGallery: doc._id }, { $pull: { relatedGallery: doc._id } });
  },
});

module.exports.schema = schema;
