import { NextResponse } from "next/server";
import { getSystemStatus } from "@/lib/db/store";

export async function GET() {
  return NextResponse.json(getSystemStatus());
}
