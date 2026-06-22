import mongoose, { Schema, model, models } from 'mongoose';

const ArticleSchema = new Schema({
  title:       { type: String, required: true },
  url:         { type: String, required: true, unique: true },
  source:      { type: String, required: true },
  summary:     { type: String },
  publishedAt: { type: Date, required: true },
  fingerprint: { type: String, index: true },
  topics:      { type: [String], index: true },
  duplicateOf: { type: Schema.Types.ObjectId, ref: 'Article', default: null },
}, { timestamps: true });

export const Article = models.Article || model('Article', ArticleSchema);