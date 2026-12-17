import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import VendorTransaction from "@/models/VendorTransaction";
import SiteInventory from "@/models/SiteInventory";
import InventoryLog from "@/models/InventoryLog";
import { verifyVendorAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const auth = await verifyVendorAccess();
    if (!auth.authorized) return auth.response;

    const resolvedParams = await Promise.resolve(context.params);
    const txId = resolvedParams.id;

    await connectToDatabase();

    const tx = await VendorTransaction.findById(txId);
    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    if (tx.type === "PAYMENT") {
      await Vendor.findByIdAndUpdate(tx.vendorId, {
        $inc: {
          totalPaid: -tx.totalAmount,
          pendingBalance: tx.totalAmount,
        },
      });
      await VendorTransaction.findByIdAndDelete(txId);

      return NextResponse.json(
        { message: "Payment reversed & deleted successfully" },
        { status: 200 }
      );
    }

    // For BILL: verify each item's site stock can be safely reversed without going negative
    if (tx.siteId && Array.isArray(tx.items) && tx.items.length > 0) {
      const matchedStocks: { stockId: string; qty: number }[] = [];

      for (const item of tx.items) {
        const safeName = String(item.materialName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const stock = await SiteInventory.findOne({
          siteId: tx.siteId,
          materialName: { $regex: new RegExp(`^${safeName}$`, "i") },
        });

        if (!stock || stock.currentQty < item.qty) {
          return NextResponse.json(
            {
              error: `Cannot delete bill: "${item.materialName}" stock on site (${stock?.currentQty ?? 0} ${item.unit}) is less than bill qty (${item.qty} ${item.unit}).`,
            },
            { status: 400 }
          );
        }
        matchedStocks.push({ stockId: stock._id.toString(), qty: item.qty });
      }

      // Deduct reversed stock & delete associated INWARD logs
      await Promise.all([
        ...matchedStocks.map((s) =>
          SiteInventory.findByIdAndUpdate(s.stockId, {
            $inc: { currentQty: -s.qty },
          })
        ),
        InventoryLog.deleteMany({ transactionId: tx._id }),
      ]);
    }

    await Vendor.findByIdAndUpdate(tx.vendorId, {
      $inc: {
        totalBilled: -tx.totalAmount,
        pendingBalance: -tx.totalAmount,
      },
    });

    await VendorTransaction.findByIdAndDelete(txId);

    return NextResponse.json(
      { message: "Material bill deleted & site stock reversed successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("DELETE /api/vendors/transactions/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete transaction" },
      { status: 500 }
    );
  }
}
