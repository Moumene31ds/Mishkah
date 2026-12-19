export interface ZakatInputs {
  cash: number;
  goldGrams: number;
  silverGrams: number;
  goldPricePerGram: number;
  silverPricePerGram: number;
  investments: number;
  businessInventory: number;
  debts: number;
  nisabBasis: 'gold' | 'silver';
}

export interface ZakatResult {
  totalAssets: number;
  netZakatable: number;
  nisabAmount: number;
  isDue: boolean;
  zakatDue: number;
}

export function calculateZakat(inputs: ZakatInputs): ZakatResult {
  const goldValue = Math.max(0, inputs.goldGrams) * Math.max(0, inputs.goldPricePerGram);
  const silverValue = Math.max(0, inputs.silverGrams) * Math.max(0, inputs.silverPricePerGram);
  const totalAssets =
    Math.max(0, inputs.cash) +
    goldValue +
    silverValue +
    Math.max(0, inputs.investments) +
    Math.max(0, inputs.businessInventory);

  const netZakatable = Math.max(0, totalAssets - Math.max(0, inputs.debts));
  const nisabAmount =
    inputs.nisabBasis === 'silver'
      ? 595 * Math.max(0, inputs.silverPricePerGram)
      : 85 * Math.max(0, inputs.goldPricePerGram);

  const isDue = nisabAmount > 0 && netZakatable >= nisabAmount;
  const zakatDue = isDue ? Math.round(netZakatable * 0.025 * 100) / 100 : 0;

  return {
    totalAssets: Math.round(totalAssets * 100) / 100,
    netZakatable: Math.round(netZakatable * 100) / 100,
    nisabAmount: Math.round(nisabAmount * 100) / 100,
    isDue,
    zakatDue,
  };
}
