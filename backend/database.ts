import dotenv from "dotenv";
import mongoose from "mongoose";
import { Cattle, type ICattle } from "./models/Cattle";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/cattle_tracker";

export async function connectDB() {
	try {
		await mongoose.connect(MONGO_URI);
		console.log("MongoDB connected successfully");
	} catch (error) {
		console.error("MongoDB connection error:", error);
		process.exit(1);
	}
}

export async function getCattleByUid(uid: string): Promise<ICattle | null> {
	try {
		const cattle = await Cattle.findOne({ uid });
		if (cattle) {
			// Update last seen
			cattle.lastSeen = new Date();
			await cattle.save();
			return cattle;
		}
		return null;
	} catch (error) {
		console.error("Error fetching cattle:", error);
		return null;
	}
}

export async function createCattle(data: Partial<ICattle>): Promise<ICattle> {
	const cattle = new Cattle(data);
	return await cattle.save();
}

export async function getAllCattle(): Promise<ICattle[]> {
	return await Cattle.find().sort({ lastSeen: -1 });
}
