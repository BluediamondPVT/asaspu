// Pure calculation & validation helpers for Vendor Billing & Site Inventory.

export interface RawBillItem {
  materialName: string;
  unit: string;
  qty: number;
  rate: number;
}

export function calculateBillItemsTotal(items: RawBillItem[]) {
  let totalAmount = 0;
  const normalizedItems = items.map((raw) => {
    const materialName = String(raw.materialName || "").trim();
    const unit = String(raw.unit || "Nos").trim();
    const qty = Number(raw.qty);
    const rate = Number(raw.rate);

    if (!materialName || Number.isNaN(qty) || qty <= 0 || Number.isNaN(rate) || rate < 0) {
      throw new Error("Invalid bill item");
    }

    const amount = Number((qty * rate).toFixed(2));
    totalAmount += amount;
    return { materialName, unit, qty, rate, amount };
  });

  return {
    items: normalizedItems,
    totalAmount: Number(totalAmount.toFixed(2)),
  };
}

export function computeVendorBalance(totalBilled: number, totalPaid: number): number {
  return Number((totalBilled - totalPaid).toFixed(2));
}

export function applyStockDelta(currentQty: number, delta: number): number {
  const next = Number((currentQty + delta).toFixed(4));
  if (next < 0) {
    throw new Error(`Insufficient stock. Available: ${currentQty}`);
  }
  return next;
}
