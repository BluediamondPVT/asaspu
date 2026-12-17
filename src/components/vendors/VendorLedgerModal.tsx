"use client";

import { useState, useEffect, useCallback } from "react";
import { FileText, X, Receipt, Wallet, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { VendorItem } from "./VendorModal";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";

interface VendorLedgerModalProps {
  isOpen: boolean;
  vendor: VendorItem | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export default function VendorLedgerModal({
  isOpen,
  vendor,
  onClose,
  onUpdated,
}: VendorLedgerModalProps) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [liveVendor, setLiveVendor] = useState<VendorItem | null>(vendor);
  const [loading, setLoading] = useState(true);
  const [deleteTx, setDeleteTx] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLedger = useCallback(async () => {
    if (!vendor) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/vendors/${vendor._id}/ledger`);
      const data = await res.json();
      if (res.ok) {
        setTransactions(data.transactions || []);
        if (data.vendor) setLiveVendor(data.vendor);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [vendor]);

  useEffect(() => {
    if (isOpen && vendor) {
      setLiveVendor(vendor);
      fetchLedger();
    }
  }, [isOpen, vendor, fetchLedger]);

  if (!isOpen || !vendor) return null;

  const displayVendor = liveVendor || vendor;

  const handleConfirmDeleteTx = async () => {
    if (!deleteTx) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/vendors/transactions/${deleteTx._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Transaction deleted");
        setDeleteTx(null);
        await fetchLedger();
        onUpdated?.();
      } else {
        toast.error(data.error || "Failed to delete transaction");
      }
    } catch {
      toast.error("Network error while deleting transaction");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0B1121] rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-700/50 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-500" />
              Vendor Ledger — {vendor.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {vendor.firmName || vendor.category} • {vendor.phone}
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

        {/* Balance Strip */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Billed</p>
            <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              ₹{Math.round(displayVendor.totalBilled || 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
            <p className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
              Total Paid
            </p>
            <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
              ₹{Math.round(displayVendor.totalPaid || 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20">
            <p className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
              Pending Due
            </p>
            <p className="text-base font-extrabold text-rose-700 dark:text-rose-300 mt-0.5">
              ₹{Math.round(displayVendor.pendingBalance || 0).toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {/* Transactions List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
          {loading ? (
            <p className="text-center text-sm text-slate-500 py-10">Loading ledger...</p>
          ) : transactions.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-10">
              No bills or payments recorded for this vendor yet.
            </p>
          ) : (
            transactions.map((tx) => {
              const isBill = tx.type === "BILL";
              return (
                <div
                  key={tx._id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isBill
                          ? "bg-purple-500/10 text-purple-500"
                          : "bg-emerald-500/10 text-emerald-500"
                      }`}
                    >
                      {isBill ? (
                        <Receipt className="h-4 w-4" />
                      ) : (
                        <Wallet className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {isBill
                          ? `Material Bill ${tx.billNo ? `#${tx.billNo}` : ""}`
                          : `Payment (${tx.paymentMode || "UPI"})`}
                        {tx.siteId?.name && (
                          <span className="ml-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                            • {tx.siteId.name}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx.date}
                        {tx.referenceNo ? ` • Ref: ${tx.referenceNo}` : ""}
                        {tx.remarks ? ` • ${tx.remarks}` : ""}
                      </p>
                      {isBill && tx.items?.length > 0 && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {tx.items
                            .map((it: any) => `${it.qty} ${it.unit} ${it.materialName} (@₹${it.rate})`)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-extrabold ${
                        isBill
                          ? "text-slate-900 dark:text-white"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {isBill ? "+" : "-"}₹{Math.round(tx.totalAmount || 0).toLocaleString("en-IN")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteTx(tx)}
                      title={isBill ? "Delete Bill & Reverse Stock" : "Delete Payment"}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={!!deleteTx}
        title={deleteTx?.type === "BILL" ? "Delete & Reverse Bill?" : "Delete & Reverse Payment?"}
        message={
          deleteTx
            ? deleteTx.type === "BILL"
              ? `This will reverse ₹${Math.round(deleteTx.totalAmount || 0).toLocaleString("en-IN")} from the vendor's billed balance and deduct the bill's items from site inventory.`
              : `This will reverse the ₹${Math.round(deleteTx.totalAmount || 0).toLocaleString("en-IN")} payment and add it back to the vendor's pending due.`
            : ""
        }
        confirmLabel="Yes, Reverse & Delete"
        isDeleting={isDeleting}
        onConfirm={handleConfirmDeleteTx}
        onClose={() => setDeleteTx(null)}
      />
    </div>
  );
}
