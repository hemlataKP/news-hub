import { Schema, model, models } from 'mongoose';

const UserSchema = new Schema({
  email:        { type: String, required: true, unique: true },
  name:         { type: String },
  passwordHash: { type: String },
  topicWeights: { type: Map, of: Number, default: {} },
  readHistory:  [{ type: Schema.Types.ObjectId, ref: 'Article' }],
  sources:      { type: [String], default: ['bbc', 'reuters'] },
}, { timestamps: true });

export const User = models.User || model('User', UserSchema);