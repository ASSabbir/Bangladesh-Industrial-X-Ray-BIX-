"use strict";

const { createCrudRouter } = require("../crud/crudFactory");
const { v } = require("../../core/validator");
const Training = require("../../models/Training");

const schema = v.object({
  title: v.string({ min: 1, max: 200, single: true }),
  image: v.assetUrl().optional(),
  courseDescription: v.string({ max: 5000 }).optional(),
  details: v.string({ max: 20000 }).optional(),
  schedule: v.string({ max: 2000 }).optional(),
  duration: v.string({ max: 100, single: true }).optional(),
  certificationInfo: v.string({ max: 3000 }).optional(),
  gallery: v.array(v.assetUrl(), { max: 30 }).optional(),
  contactInfo: v.string({ max: 500 }).optional(),
  published: v.bool().optional(),
});

module.exports = createCrudRouter({
  name: "training",
  model: Training,
  identity: "id",
  schema,
  listSelect: { title: 1, image: 1, courseDescription: 1, duration: 1, schedule: 1, createdAt: 1 },
  detailPopulate: [],
});

module.exports.schema = schema;
