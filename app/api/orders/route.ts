import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { isIP } from "node:net";

export const runtime = "nodejs";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

function hash(value: string) {
  return createHash("sha256")
    .update(value)
    .digest("hex");
}

function rateLimited() {
  return NextResponse.json(
    {
      error: "Too many order requests. Please try again later.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": "600",
      },
    }
  );
}

export async function POST(request: Request) {
  try {
    if (process.env.ENABLE_COD_ORDERS !== "true") {
      return fail("Order placement is not enabled yet.", 503);
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      return fail("Server configuration is missing.", 500);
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

    async function checkRateLimit(
      rateKey: string,
      maxRequests: number
    ): Promise<boolean> {
      const response = await fetch(
        `${baseUrl}/rest/v1/rpc/check_order_rate_limit`,
        {
          method: "POST",
          headers,
          cache: "no-store",
          body: JSON.stringify({
            p_rate_key: rateKey,
            p_max_requests: maxRequests,
            p_window_seconds: 600,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Rate limit service unavailable");
      }

      const result = await response.json();

      if (typeof result !== "boolean") {
        throw new Error("Invalid rate limit response");
      }

      return result;
    }

    const ip = (
      request.headers.get("x-vercel-forwarded-for") || ""
    ).split(",")[0].trim();

    if (!isIP(ip)) {
      return fail("Unable to verify request source.", 503);
    }

    const ipAllowed = await checkRateLimit(
      `ip:${hash(ip)}`,
      5
    );

    if (!ipAllowed) {
      return rateLimited();
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return fail("Invalid request.");
    }

    const customer = body?.customer;
    const items = body?.items;
    const requestKey = body?.idempotency_key;

    if (
      typeof requestKey !== "string" ||
      !uuidPattern.test(requestKey)
    ) {
      return fail("Invalid order request key.");
    }

    if (
      !customer ||
      typeof customer !== "object" ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 100
    ) {
      return fail("Invalid order details.");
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
        return fail(`Invalid ${field}.`);
      }
    }

    if (!/^[0-9]{10}$/.test(customer.mobile)) {
      return fail("Invalid mobile number.");
    }

    if (!/^[1-9][0-9]{5}$/.test(customer.pincode)) {
      return fail("Invalid PIN code.");
    }

    const email = customer.email ?? "";

    if (
      typeof email !== "string" ||
      email.length > 254 ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    ) {
      return fail("Invalid email address.");
    }

    if (body.payment_method !== "COD") {
      return fail("Only COD is supported.");
    }

    const grouped = new Map<string, number>();

    for (const item of items) {
      if (
        !item ||
        typeof item.product_id !== "string" ||
        !uuidPattern.test(item.product_id) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 1000
      ) {
        return fail("Invalid product or quantity.");
      }

      const id = item.product_id.toLowerCase();

      const quantity =
        (grouped.get(id) || 0) + item.quantity;

      if (quantity > 1000) {
        return fail("Product quantity exceeds limit.");
      }

      grouped.set(id, quantity);
    }

    const mobileAllowed = await checkRateLimit(
      `mobile:${hash(customer.mobile)}`,
      3
    );

    if (!mobileAllowed) {
      return rateLimited();
    }

    const cleanCustomer = {
      name: customer.name.trim(),
      mobile: customer.mobile,
      email: email.trim(),
      address: customer.address.trim(),
      city: customer.city.trim(),
      state: customer.state.trim(),
      pincode: customer.pincode,
    };

    const cleanItems = Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([product_id, quantity]) => ({
        product_id,
        quantity,
      }));

    const requestHash = hash(
      JSON.stringify({
        customer: cleanCustomer,
        items: cleanItems,
        payment_method: "COD",
      })
    );

    const response = await fetch(
      `${baseUrl}/rest/v1/rpc/create_cod_order_safe`,
      {
        method: "POST",
        headers,
        cache: "no-store",
        body: JSON.stringify({
          p_customer: cleanCustomer,
          p_items: cleanItems,
          p_idempotency_key: requestKey.toLowerCase(),
          p_request_hash: requestHash,
        }),
      }
    );

    if (!response.ok) {
      const details = await response.json().catch(() => null);

      if (details?.message === "Order request conflict") {
        return fail("Order request conflict.", 409);
      }

      if (details?.message === "Insufficient stock") {
        return fail("Insufficient stock.", 409);
      }

      console.error("Order RPC failed:", response.status);

      return fail("Unable to place order.", 502);
    }

    const result = await response.json();

    return NextResponse.json(result, {
      status: result.duplicate ? 200 : 201,
    });

  } catch {
    return fail("Unable to process order.", 503);
  }
        }
