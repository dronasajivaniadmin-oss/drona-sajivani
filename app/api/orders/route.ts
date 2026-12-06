import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (process.env.ENABLE_COD_ORDERS !== "true") {
      return NextResponse.json(
        { error: "Order placement is not enabled yet." },
        { status: 503 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const customer = body?.customer;
    const items = body?.items;

    if (
      !customer ||
      typeof customer !== "object" ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 100
    ) {
      return NextResponse.json(
        { error: "Invalid order details." },
        { status: 400 }
      );
    }

    const fields = [
      "name",
      "mobile",
      "address",
      "city",
      "state",
      "pincode",
    ];

    for (const field of fields) {
      if (
        typeof customer[field] !== "string" ||
        !customer[field].trim() ||
        customer[field].length > 500
      ) {
        return NextResponse.json(
          { error: `Invalid ${field}.` },
          { status: 400 }
        );
      }
    }

    if (!/^[0-9]{10}$/.test(customer.mobile)) {
      return NextResponse.json(
        { error: "Invalid mobile number." },
        { status: 400 }
      );
    }

    if (!/^[1-9][0-9]{5}$/.test(customer.pincode)) {
      return NextResponse.json(
        { error: "Invalid PIN code." },
        { status: 400 }
      );
    }

    const email = customer.email || "";

    if (
      typeof email !== "string" ||
      email.length > 254 ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    ) {
      return NextResponse.json(
        { error: "Invalid email address." },
        { status: 400 }
      );
    }

    if (body.payment_method !== "COD") {
      return NextResponse.json(
        { error: "Only COD is supported." },
        { status: 400 }
      );
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    for (const item of items) {
      if (
        !item ||
        typeof item.product_id !== "string" ||
        !uuidPattern.test(item.product_id) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 1000
      ) {
        return NextResponse.json(
          { error: "Invalid product or quantity." },
          { status: 400 }
        );
      }
    }

    const baseUrl = url
      .replace(/\/+$/, "")
      .replace(/\/rest\/v1$/, "");

    const headers: Record<string, string> = {
      apikey: key,
      "Content-Type": "application/json",
    };

    if (key.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${key}`;
    }

    const response = await fetch(
      `${baseUrl}/rest/v1/rpc/create_cod_order`,
      {
        method: "POST",
        headers,
        cache: "no-store",
        body: JSON.stringify({
          p_customer: {
            name: customer.name.trim(),
            mobile: customer.mobile,
            email: email.trim(),
            address: customer.address.trim(),
            city: customer.city.trim(),
            state: customer.state.trim(),
            pincode: customer.pincode,
          },
          p_items: items.map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          })),
        }),
      }
    );

    if (!response.ok) {
      console.error("Order RPC failed:", response.status);

      return NextResponse.json(
        { error: "Unable to place order." },
        { status: 502 }
      );
    }

    const result = await response.json();

    return NextResponse.json(result, {
      status: 201,
    });

  } catch {
    return NextResponse.json(
      { error: "Unable to process order." },
      { status: 500 }
    );
  }
  }
