//api/auth/logout/route

import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "../../../../lib/auth";

export async function POST() {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const response = NextResponse.json({ success: true });

    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("Errore durante il logout:", error);
    return NextResponse.json(
      { success: false, error: "Errore durante il logout" },
      { status: 500 }
    );
  }
}