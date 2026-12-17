import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Site from "@/models/Site";
import { verifyInventoryAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const filter = activeOnly ? { status: "Active" } : {};
    const sites = await Site.find(filter).sort({ status: 1, name: 1 }).lean();

    return NextResponse.json({ sites }, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/sites error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch sites" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const name = String(body.name || "").trim();
    const location = String(body.location || "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "Site name is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const existing = await Site.findOne({
      name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A site with this name already exists" },
        { status: 409 }
      );
    }

    const site = await Site.create({
      name,
      location,
      status: "Active",
    });

    return NextResponse.json(
      { message: "Site created successfully", site },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/sites error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create site" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await verifyInventoryAccess();
    if (!auth.authorized) return auth.response;

    const body = await req.json();
    const { id, name, location, status } = body;

    if (!id) {
      return NextResponse.json({ error: "Site ID is required" }, { status: 400 });
    }

    await connectToDatabase();

    const updateData: Record<string, any> = {};
    if (name !== undefined && String(name).trim()) {
      updateData.name = String(name).trim();
    }
    if (location !== undefined) {
      updateData.location = String(location).trim();
    }
    if (status === "Active" || status === "Completed") {
      updateData.status = status;
    }

    const updated = await Site.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Site updated successfully", site: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PUT /api/sites error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update site" },
      { status: 500 }
    );
  }
}
