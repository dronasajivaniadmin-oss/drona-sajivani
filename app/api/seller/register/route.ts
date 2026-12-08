import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!url || !key) {
      return NextResponse.json(
        { error: "Database configuration missing" },
        { status: 500 }
      );
    }

    const authorization =
      request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Seller login required" },
        { status: 401 }
      );
    }

    const token = authorization.slice(7).trim();

    const supabase = createClient(
      url.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, ""),
      key,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid login session" },
        { status: 401 }
      );
    }

    if (!user.email || !user.email_confirmed_at) {
      return NextResponse.json(
        { error: "Email verification required" },
        { status: 403 }
      );
    }

    const body = await request.json();

    const clean = (value: unknown) =>
      typeof value === "string" ? value.trim() : "";

    const businessName = clean(body.businessName);
    const ownerName = clean(body.ownerName);
    const mobile = clean(body.mobile);
    const businessType = clean(body.businessType);
    const gst = clean(body.gst).toUpperCase();

if (
  gst &&
  !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)
) {
  return NextResponse.json(
    { error: "Invalid GSTIN format" },
    { status: 400 }
  );
}
    const address = clean(body.address);
    const city = clean(body.city);
    const state = clean(body.state);
    const country = clean(body.country);
    const sellingType = clean(body.sellingType);

    if (
      !businessName ||
      !ownerName ||
      !mobile ||
      !businessType ||
      !address ||
      !city ||
      !state ||
      !country
    ) {
      return NextResponse.json(
        { error: "Required fields are missing" },
        { status: 400 }
      );
    }

    if (!/^\+?[0-9]{7,15}$/.test(mobile)) {
      return NextResponse.json(
        { error: "Invalid mobile number" },
        { status: 400 }
      );
    }

    if (
      ![
        "Individual",
        "Proprietorship",
        "Partnership",
        "LLP",
        "Private Limited",
        "Other",
      ].includes(businessType)
    ) {
      return NextResponse.json(
        { error: "Invalid business type" },
        { status: 400 }
      );
    }

    if (
      !["Retail", "Wholesale", "Both"].includes(sellingType)
    ) {
      return NextResponse.json(
        { error: "Invalid selling type" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("seller_registration")
      .insert({
        user_id: user.id,
        business_name: businessName,
        owner_name: ownerName,
        mobile,
        email: user.email.trim().toLowerCase(),
        business_type: businessType,
        gst,
        address,
        city,
        state,
        country,
        selling_type: sellingType,
        status: "pending",
      });

    if (error) {
  if (
    error.code === "22023" &&
    error.message === "Invalid GSTIN checksum"
  ) {
    return NextResponse.json(
      { error: "Invalid GSTIN checksum" },
      { status: 400 }
    );
  }

  if (
    error.code === "22023" &&
    error.message === "Invalid GSTIN format"
  ) {
    return NextResponse.json(
      { error: "Invalid GSTIN format" },
      { status: 400 }
    );
  }

  if (error.code === "23505") {
        return NextResponse.json(
          { error: "Seller already registered" },
          { status: 409 }
        );
      }

      console.error("Registration error:", error.code);

      return NextResponse.json(
        { error: "Registration failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      status: "pending",
      message: "Registration submitted for admin approval",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid registration request" },
      { status: 400 }
    );
  }
}
