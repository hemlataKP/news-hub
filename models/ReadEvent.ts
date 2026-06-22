import { Schema, model, models } from 'mongoose';

const ReadEventSchema = new Schema({
  userId:    { type: Schema.Types.ObjectId, ref: 'User', required: true },
  articleId: { type: Schema.Types.ObjectId, ref: 'Article', required: true },
  topics:    [String],
  timeSpent: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: '90d' }, // TTL index
});

export const ReadEvent = models.ReadEvent || model('ReadEvent', ReadEventSchema);