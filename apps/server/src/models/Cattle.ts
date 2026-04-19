import mongoose, { Schema, Document } from "mongoose";

const CattleSchema: Schema = new Schema(
  {
    uid: { type: String, required: true, unique: true },
    internalId: { type: String, required: true },
    name: { type: String, required: true },
    breed: { type: String, required: true },
    age: { type: Number, required: true },
    weight: { type: Number, required: true },
    status: {
      type: String,
      enum: ["Healthy", "Sick", "Deceased", "Sold", "Pregnant"],
      default: "Healthy",
    },

    insurance: {
      id: { type: String },
      provider: { type: String },
      policyDetails: { type: String },
      expiryDate: { type: Date },
    },

    medications: [
      {
        date: { type: Date, default: Date.now },
        name: { type: String },
        result: { type: String },
        notes: { type: String },
      },
    ],

    healthCheckups: [
      {
        date: { type: Date, default: Date.now },
        vetName: { type: String },
        result: { type: String },
        notes: { type: String },
      },
    ],

    milkProduction: [
      {
        date: { type: Date, default: Date.now },
        amount: { type: Number },
        fatContent: { type: Number },
        quality: { type: String, enum: ["A", "B", "C", "D"] },
      },
    ],

    isInseminated: { type: Boolean, default: false },
    dueDate: { type: Date },
    offspringIds: [{ type: String }], // Store Internal IDs or ObjectIds of calves

    finance: [
      {
        date: { type: Date, default: Date.now },
        type: { type: String, enum: ["income", "expense"] },
        description: { type: String },
        amount: { type: Number },
      },
    ],

    reminders: [
      {
        date: { type: Date },
        title: { type: String },
        completed: { type: Boolean, default: false },
      },
    ],

    predictionData: {
      expectedLifespan: { type: Number },
      milestones: [
        {
          date: { type: Date },
          event: { type: String },
          type: { type: String, enum: ["past", "future"] },
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

export const Cattle = mongoose.model("Cattle", CattleSchema);
