import mongoose, { Document, Schema } from "mongoose";

export interface ICattle extends Document {
	uid: string; // NFC Tag ID
	internalId: string; // Custom ID (e.g., "C001")
	name: string;
	age: number;
	dob: Date;
	breed: string;
	weight: number;
	image: string;
	status: string; // "Healthy", "Sick", "Sold", "Deceased"
	medications: Array<{
		name: string;
		date: Date;
		notes: string;
	}>;
	healthCheckups: Array<{
		date: Date;
		vetName: string;
		result: string;
		notes: string;
	}>;
	lastSeen: Date;
}

const CattleSchema: Schema = new Schema({
	uid: { type: String, required: true, unique: true },
	internalId: { type: String, required: true },
	name: { type: String, required: true },
	age: { type: Number },
	dob: { type: Date },
	breed: { type: String },
	weight: { type: Number },
	image: { type: String, default: "https://via.placeholder.com/150" },
	status: { type: String, default: "Healthy" },
	medications: [
		{
			name: String,
			date: { type: Date, default: Date.now },
			notes: String,
		},
	],
	healthCheckups: [
		{
			date: { type: Date, default: Date.now },
			vetName: String,
			result: String,
			notes: String,
		},
	],
	lastSeen: { type: Date, default: Date.now },
});

export const Cattle = mongoose.model<ICattle>("Cattle", CattleSchema);
