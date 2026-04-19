import mongoose, { Schema } from "mongoose";

const HistorySchema: Schema = new Schema(
  {
    cattleId: { type: Schema.Types.ObjectId, ref: "Cattle", required: true },
    data: { type: Object, required: true },
    changedBy: { type: String, default: "User" },
    changeType: { type: String, enum: ["create", "update", "delete", "sync"], required: true },
    timestamp: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

export const History = mongoose.model("History", HistorySchema);
