export interface HealthCheckup {
  date: string;
  vetName: string;
  result: string;
  notes: string;
}

export interface Medication {
  date: string;
  name: string;
  result: string;
  notes: string;
}

export interface MilkProduction {
  date: string;
  amount: number;
  fatContent: number;
  quality: "A" | "B" | "C" | "D";
}

export interface FinancialTransaction {
  date: string;
  type: "income" | "expense";
  description: string;
  amount: number; // Approx Amount
}

export interface InsuranceDetails {
  id: string;
  provider: string;
  policyDetails: string;
  expiryDate: string;
}

export interface Cattle {
  _id?: string;
  uid: string; // NFC Tag UID
  internalId: string;
  name: string;
  breed: string;
  age: number;
  weight: number;
  status: "Healthy" | "Sick" | "Deceased" | "Sold" | "Pregnant";
  
  insurance: InsuranceDetails;
  medications: Medication[];
  healthCheckups: HealthCheckup[];
  milkProduction: MilkProduction[];
  
  isInseminated: boolean;
  dueDate?: string;
  offspringIds: string[]; // Mother-calf link
  
  finance: FinancialTransaction[];
  reminders: Array<{ date: string; title: string; completed: boolean }>;
  
  predictionData: {
    expectedLifespan: number;
    milestones: Array<{ date: string; event: string; type: "past" | "future" }>;
  };
  
  createdAt: string;
  updatedAt: string;
}

export type CattleDraft = Partial<Cattle> & { version: number; lastSaved: string };
