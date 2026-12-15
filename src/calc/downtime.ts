export interface DowntimeSummary {
  measuredHoldHours: number;
  estimatedPickupHours: number;
  totalEmergencyHours: number;
  hoursSaved: number;
  lossAvoidedInr: number;
  ewayBillWarning: boolean;
}

export function calculateDowntimeSavings(params: {
  hourlyStoppageCostInr: number;
  normalLeadHours: number;
  measuredMatchSeconds: number;
  pickupEtaMinutes: number;
  consignmentValueInr: number;
}): DowntimeSummary {
  const safeCost = Math.max(0, Number.isFinite(params.hourlyStoppageCostInr) ? params.hourlyStoppageCostInr : 0);
  const safeLead = Math.max(0, Number.isFinite(params.normalLeadHours) ? params.normalLeadHours : 0);
  const measuredHoldHours = Math.max(0, params.measuredMatchSeconds) / 3600;
  const estimatedPickupHours = Math.max(0, params.pickupEtaMinutes) / 60;
  const totalEmergencyHours = measuredHoldHours + estimatedPickupHours;
  const hoursSaved = Math.max(0, safeLead - totalEmergencyHours);
  const lossAvoidedInr = Math.round(hoursSaved * safeCost);

  return {
    measuredHoldHours,
    estimatedPickupHours,
    totalEmergencyHours,
    hoursSaved,
    lossAvoidedInr,
    ewayBillWarning: params.consignmentValueInr > 50000,
  };
}
