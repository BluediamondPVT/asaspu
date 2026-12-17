import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Worker from "@/models/Worker";
import { verifyRoleAccess } from "@/lib/payrollAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    await connectToDatabase();
    
    // Fetch all workers
    const workers = await Worker.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({ workers }, { status: 200 });
  } catch (error: any) {
    console.error("GET Workers Error:", error);
    return NextResponse.json({ message: "Internal Server Error", error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await verifyRoleAccess(["Super", "Admin", "HR"]);
    if (!auth.authorized) return auth.response;

    const body = await request.json();
    const { name, skill, perHourRate, currentStatus, phoneNumber } = body;

    if (!name || !skill || !perHourRate) {
      return NextResponse.json({ message: "Missing required fields (name, skill, perHourRate)" }, { status: 400 });
    }

    await connectToDatabase();

    const newWorker = new Worker({
      name,
      skill,
      perHourRate: parseFloat(perHourRate),
      currentStatus: currentStatus || "Active",
      phoneNumber,
    });

    await newWorker.save();

    return NextResponse.json({ message: "Worker added successfully", worker: newWorker }, { status: 201 });
  } catch (error: any) {
    console.error("POST Worker Error:", error);
    return NextResponse.json({ message: "Internal Server Error", error: error.message }, { status: 500 });
  }
}
