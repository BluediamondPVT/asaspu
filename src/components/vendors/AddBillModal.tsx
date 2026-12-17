"use client";

import { useState, useEffect } from "react";
import { Receipt, Plus, Trash2, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { VendorItem } from "./VendorModal";
import { SiteItem } from "@/components/sites/SiteManagerModal";

const UNITS = ["Bags", "Kg", "Ton", "Nos", "CFT", "Sq.ft", "Litre", "Meters", "Trips"];

const DEFAULT_MATERIALS: Record<string, string> = {
  Cement: "Bags",
  "TMT Steel": "Kg",
  "River Sand": "CFT",
  "Crushed Aggregate": "CFT",
  "Red Bricks": "Nos",
  "AAC Blocks": "Nos",
  "Binding Wire": "Kg",
  "PVC Pipe": "Meters",
};

interface BillLineItem {
  materialName: string;
  unit: string;
  qty: string;
  rate: string;
}

interface AddBillModalProps {
  isOpen: boolean;
  vendors: VendorItem[];
  preselectedVendorId?: string;
  prefillBill?: {
    vendorId?: string;
    siteId?: string;
    items?: BillLineItem[];
  } | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function AddBillModal({
  isOpen,
  vendors,
  preselectedVendorId,
  prefillBill,
  onClose,
  onSaved,
}: AddBillModalProps) {
  const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [vendorId, setVendorId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [billNo, setBillNo] = useState("");
  const [date, setDate] = useState(todayIST);
  const [remarks, setRemarks] = useState("");
  const [items, setItems] = useState<BillLineItem[]>([
    { materialName: "", unit: "Bags", qty: "", rate: "" },
  ]);
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [materialUnitMap, setMaterialUnitMap] = useState<Record<string, string>>(DEFAULT_MATERIALS);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setVendorId(prefillBill?.vendorId || preselectedVendorId || (vendors[0]?._id ?? ""));
      setBillNo("");
      setDate(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
      setRemarks("");
      setItems(
        prefillBill?.items && prefillBill.items.length > 0
          ? prefillBill.items
          : [{ materialName: "", unit: "Bags", qty: "", rate: "" }]
      );

      fetch("/api/sites?activeOnly=true")
        .then((res) => res.json())
        .then((data) => {
          const list: SiteItem[] = data.sites || [];
          setSites(list);
          if (prefillBill?.siteId) {
            setSiteId(prefillBill.siteId);
          } else if (list.length > 0) {
            setSiteId(list[0]._id);
          }
        })
        .catch(() => {});

      fetch("/api/inventory")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.items) {
            const merged = { ...DEFAULT_MATERIALS };
            for (const it of data.items) {
              if (it.materialName && it.unit) {
                merged[it.materialName] = it.unit;
              }
            }
            setMaterialUnitMap(merged);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, preselectedVendorId, vendors]);

  if (!isOpen) return null;

  const updateItem = (idx: number, field: keyof BillLineItem, value: string) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === "materialName") {
          const matchedUnit = materialUnitMap[value.trim()];
          return {
            ...item,
            materialName: value,
            ...(matchedUnit ? { unit: matchedUnit } : {}),
          };
        }
        return { ...item, [field]: value };
      })
    );
  };

  const addRow = () => {
    setItems((prev) => [...prev, { materialName: "", unit: "Bags", qty: "", rate: "" }]);
  };

  const removeRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const grandTotal = items.reduce((sum, item) => {
    const q = Number(item.qty) || 0;
    const r = Number(item.rate) || 0;
    return sum + q * r;
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorId || !siteId) {
      toast.error("Please select both Vendor and Site");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/vendors/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId,
          siteId,
          billNo,
          date,
          remarks,
          items: items.map((it) => ({
            materialName: it.materialName.trim(),
            unit: it.unit,
            qty: Number(it.qty),
            rate: Number(it.rate),
          })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Material bill saved & Site Inventory updated!");
        onSaved();
        onClose();
      } else {
        toast.error(data.error || "Failed to save bill");
      }
    } catch {
      toast.error("Network error while saving bill");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0B1121] rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-700/50 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-500" />
              Add Material Bill / Challan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Items added here automatically increase the selected site&apos;s inventory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Vendor *
              </label>
              <select
                required
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
              >
                <option value="" disabled className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  Select Vendor...
                </option>
                {vendors.map((v) => (
                  <option
                    key={v._id}
                    value={v._id}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
                  >
                    {v.name} {v.firmName ? `(${v.firmName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Delivery Site *
              </label>
              <select
                required
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
              >
                <option value="" disabled className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                  {sites.length === 0 ? "No active sites (add in Manage Sites)" : "Select Site..."}
                </option>
                {sites.map((s) => (
                  <option
                    key={s._id}
                    value={s._id}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Bill / Challan No.
              </label>
              <input
                type="text"
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                placeholder="e.g. CH-2041"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Bill Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Material Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Material Items *
              </label>
              <button
                type="button"
                onClick={addRow}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => {
                const rowAmt = (Number(item.qty) || 0) * (Number(item.rate) || 0);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
                  >
                    <input
                      type="text"
                      required
                      list="bill-material-suggestions"
                      value={item.materialName}
                      onChange={(e) => updateItem(idx, "materialName", e.target.value)}
                      placeholder="Material (e.g. Cement)"
                      className="col-span-12 sm:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-medium outline-none focus:border-blue-500"
                    />
                    <select
                      value={item.unit}
                      onChange={(e) => updateItem(idx, "unit", e.target.value)}
                      className="col-span-4 sm:col-span-2 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium outline-none focus:border-blue-500"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                          {u}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="any"
                      value={item.qty}
                      onChange={(e) => updateItem(idx, "qty", e.target.value)}
                      placeholder="Qty"
                      className="col-span-4 sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-medium outline-none focus:border-blue-500"
                    />
                    <input
                      type="number"
                      required
                      min="0"
                      step="any"
                      value={item.rate}
                      onChange={(e) => updateItem(idx, "rate", e.target.value)}
                      placeholder="Rate ₹"
                      className="col-span-4 sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-medium outline-none focus:border-blue-500"
                    />
                    <div className="col-span-10 sm:col-span-1 text-right text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      ₹{Math.round(rowAmt).toLocaleString("en-IN")}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      disabled={items.length <= 1}
                      className="col-span-2 sm:col-span-1 flex justify-center text-slate-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            <datalist id="bill-material-suggestions">
              {Object.keys(materialUnitMap).map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Vehicle no., quality notes, etc."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm font-medium outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Total Bill Amount:{" "}
              <span className="text-lg text-emerald-600 dark:text-emerald-400">
                ₹{Math.round(grandTotal).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || sites.length === 0}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Bill &amp; Add Stock
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
