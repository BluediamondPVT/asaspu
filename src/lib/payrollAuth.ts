import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as jose from "jose";

type AuthResult =
  | { authorized: true; userId: string; email: string; role: string }
  | { authorized: false; response: NextResponse };

function extractBaseRole(role: string): string {
  if (!role) return "";
  if (role === "Super_Admin" || role === "Super Admin") return "Super Admin";
  return role.split("_")[0];
}

/**
 * Verifies that the incoming request has a valid JWT session cookie
 * matching at least one of the allowed base roles.
 */
export async function verifyRoleAccess(
  allowedKeywords: string[] = ["Super", "Admin", "HR"]
): Promise<AuthResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || "default_secret");
    const { payload } = await jose.jwtVerify(token, secret);
    const baseRole = extractBaseRole(String(payload.role || ""));

    const isAllowed = allowedKeywords.some((kw) => baseRole.includes(kw));

    if (!isAllowed) {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: "Forbidden: Insufficient permissions." },
          { status: 403 }
        ),
      };
    }

    return {
      authorized: true,
      userId: String(payload.userId || ""),
      email: payload.email ? String(payload.email) : "Admin",
      role: baseRole,
    };
  } catch {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
}

/**
 * Verifies that the incoming request has a valid Admin, Super Admin, or HR session cookie.
 */
export async function verifyPayrollAccess(): Promise<AuthResult> {
  return verifyRoleAccess(["Super", "Admin", "HR"]);
}

/**
 * Verifies that the incoming request is from Super Admin or Employee (HR is strictly blocked).
 */
export async function verifyVendorAccess(): Promise<AuthResult> {
  return verifyRoleAccess(["Super", "Admin", "Employee"]);
}

/**
 * Verifies that the incoming request is from Super Admin, Employee, or HR.
 */
export async function verifyInventoryAccess(): Promise<AuthResult> {
  return verifyRoleAccess(["Super", "Admin", "Employee", "HR"]);
}
