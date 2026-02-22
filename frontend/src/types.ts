export interface Cattle {
	_id?: string;
	uid: string;
	internalId: string;
	name: string;
	age: number;
	dob: string;
	breed: string;
	weight: number;
	image: string;
	status: "Healthy" | "Sick" | "Sold" | "Deceased";
	medications: Array<{
		name: string;
		date: string;
		notes: string;
	}>;
	healthCheckups: Array<{
		date: string;
		vetName: string;
		result: string;
		notes: string;
	}>;
	lastSeen: string;
}
