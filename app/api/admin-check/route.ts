
import { requirePermission } from "@/lib/auth/authorize";

export async function GET() {
  const result = await requirePermission("users:manage");

  if (!result.authorized) {
    return Response.json(
      { error: result.message },
      { status: result.status }
    );
  }

  return Response.json({
    success: true,
    message: "Admin access granted.",
    role: result.user.role,
  });
}
