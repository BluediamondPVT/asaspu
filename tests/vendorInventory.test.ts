import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateBillItemsTotal,
  computeVendorBalance,
  applyStockDelta,
} from "../src/lib/vendorInventoryMath.ts";

test("calculateBillItemsTotal: computes line amounts and grand total accurately", () => {
  const res = calculateBillItemsTotal([
    { materialName: "Cement", unit: "Bags", qty: 50, rate: 380 },
    { materialName: "TMT Steel 12mm", unit: "Kg", qty: 200, rate: 62.5 },
  ]);

  assert.equal(res.items.length, 2);
  assert.equal(res.items[0].amount, 19000);
  assert.equal(res.items[1].amount, 12500);
  assert.equal(res.totalAmount, 31500);
});

test("calculateBillItemsTotal: rejects invalid qty <= 0 or negative rate", () => {
  assert.throws(() =>
    calculateBillItemsTotal([{ materialName: "Cement", unit: "Bags", qty: 0, rate: 380 }])
  );
  assert.throws(() =>
    calculateBillItemsTotal([{ materialName: "Cement", unit: "Bags", qty: 10, rate: -5 }])
  );
});

test("computeVendorBalance: tracks billed minus paid accurately", () => {
  assert.equal(computeVendorBalance(50000, 20000), 30000);
  assert.equal(computeVendorBalance(31500, 31500), 0);
});

test("applyStockDelta: increments on inward/transfer-in and blocks negative stock on issue", () => {
  assert.equal(applyStockDelta(100, 50), 150);
  assert.equal(applyStockDelta(150, -30), 120);
  assert.equal(applyStockDelta(20, -20), 0);
  assert.throws(() => applyStockDelta(10, -15), /Insufficient stock/);
});
