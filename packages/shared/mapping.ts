import { Cattle } from "./types";

/**
 * Wand Protocol Mapping (v2)
 * Converts a Cattle database object to an array of 14 strings for the NFC Wand
 */
export function mapCattleToNfcRecords(cattle: Cattle): string[] {
  const lastMed = cattle.medications?.[0]?.name || "None";
  const lastCheck = cattle.healthCheckups?.[0]?.date || "N/A";
  
  // Hande array-based milkProduction from recent schema update
  const latestProd = cattle.milkProduction?.[0];
  const milkAvg = latestProd?.amount?.toString() || "0";
  const fatContent = latestProd?.fatContent?.toString() || "0";
  
  const pregStatus = cattle.status === 'Pregnant' ? "Pregnant" : "Not Preg";
  const totalSpent = (cattle.finance || []).reduce((acc, curr) => acc + (curr?.amount || 0), 0).toFixed(0);
  const healthScore = 85; 
  const riskLevel = "Low";

  // Truncation & Sanitization helper
  // PN532 block limit is 16 chars, keep 15 for safety.
  // Strip '|' as it's our protocol delimiter.
  const T = (s: string) => (s || "").toString().replace(/\|/g, "").substring(0, 15);

  return [
    T(cattle.name),                 // 0
    T(cattle.internalId),           // 1
    T(cattle.breed),                // 2
    T((cattle.age || 0).toString()),       // 3
    T((cattle.weight || 0).toString()),    // 4
    T(cattle.status || "Healthy"),               // 5
    T(lastMed),                     // 6
    T(lastCheck),                   // 7
    T(milkAvg),                     // 8
    T(fatContent),                  // 9 - Updated to use fatContent
    T(cattle.insurance?.provider || "N/A"),   // 10
    T(totalSpent),                  // 11
    T(healthScore.toString()),      // 12
    T(riskLevel)                     // 13
  ];
}

/**
 * Partial reconstruction from NFC records
 */
export function mapNfcRecordsToCattle(uid: string, records: string[]): Partial<Cattle> {
  if (!records || records.length < 1) return { uid: uid?.toUpperCase() };

  const cleanUid = uid?.toUpperCase();

  return {
    uid: cleanUid,
    name: records[0] || "Unknown",
    internalId: records[1] || "",
    breed: records[2] || "",
    age: parseInt(records[3]) || 0,
    weight: parseInt(records[4]) || 0,
    status: (records[5] as any) || "Healthy",
    // Note: Other fields are complex and best synced from DB using UID
  };
}
