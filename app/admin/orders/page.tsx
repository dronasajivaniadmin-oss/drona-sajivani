"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";

type OrderItem = {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number | null;
  currency: string;
};

type Order = {
  id: string;
  order_number: number;
  customer_name: string;
  mobile: string;
  email: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  currency: string;
  subtotal: number;
  shipping_charge: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  status: string;
  created_at: string;
};

const statuses = [
  "all",
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

function money(value: number, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

export default function AdminOrders() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [ready, setReady] = useState(false);
  const [hi, setHi] = useState(true);
  const [msg, setMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [selected, setSelected] =
    useState<string | null>(null);

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

    useEffect(() => {
    let active = true;

    async function load() {
      try {
        const db = createClient();

        const { data: admin, error: adminError } =
          await db.rpc("is_admin");

        if (!active) return;

        if (adminError || admin !== true) {
          router.replace("/admin/login");
          return;
        }

        const { data, error } = await db
          .from("orders")
          .select(
            "id,order_number,customer_name,mobile,email,address,city,state,pincode,country,currency,subtotal,shipping_charge,tax_amount,total_amount,payment_method,payment_status,status,created_at"
          )
          .order("created_at", { ascending: false })
          .limit(100);

        if (error) throw error;

        if (!active) return;

        setOrders((data || []) as Order[]);
        setReady(true);
      } catch (err: unknown) {
        if (active) {
          const e = err as {
            message?: string;
            code?: string;
          };

          setMsg(
            "Order error: " +
            (e?.code || "UNKNOWN") +
            " - " +
            (e?.message || "Unknown error")
          );
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [router]);

  async function viewItems(id: string) {
    setSelected(id);
    setItems([]);
    setMsg("");

    try {
      const db = createClient();

      const { data, error } = await db
        .from("order_items")
        .select(
          "id,order_id,product_id,product_name,unit_price,quantity,subtotal,currency"
        )
        .eq("order_id", id);

      if (error) throw error;

      setItems((data || []) as OrderItem[]);
    } catch {
      setMsg("Unable to load order items.");
    }
  }

  const filtered = orders.filter(order => {
    const q = search.trim().toLowerCase();

    const matchesSearch =
      String(order.order_number).includes(q) ||
      order.customer_name.toLowerCase().includes(q) ||
      order.mobile.includes(q);

    const matchesStatus =
      filter === "all" || order.status === filter;

    return matchesSearch && matchesStatus;
  });

  const btn = {
    background: "#15803d",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
    margin: 4,
    cursor: "pointer",
  };

  const card = {
    background: "white",
    padding: 16,
    marginBottom: 15,
    borderRadius: 12,
    border: "1px solid #dcfce7",
    overflowWrap: "anywhere" as const,
  };

  const input = {
    padding: 12,
    width: "100%",
    borderRadius: 8,
    border: "1px solid #86efac",
    marginBottom: 12,
    boxSizing: "border-box" as const,
  };

  if (!ready) {
    return (
      <main style={{ padding: 25 }}>
        {msg || "Checking admin access..."}
      </main>
    );
  }

  return (
    <main
      style={{
        background: "#f0fdf4",
        minHeight: "100vh",
        padding: 20,
        color: "#14532d",
      }}
    >
      <h1>DRONA SAJIVANI</h1>

      <h2>
        {t("Order Management", "ऑर्डर प्रबंधन")}
      </h2>

      <Link href="/admin/dashboard">
        {t("← Admin Dashboard", "← एडमिन डैशबोर्ड")}
      </Link>

      <button
        style={btn}
        onClick={() => setHi(!hi)}
      >
        {hi ? "English" : "हिंदी"}
      </button>

      <div style={card}>
        <h3>
          {t("Loaded Orders", "लोड किए गए ऑर्डर")}:{" "}
          {orders.length}
        </h3>

        {statuses.slice(1).map(status => (
          <p key={status}>
            {status.toUpperCase()}:{" "}
            {
              orders.filter(
                o => o.status === status
              ).length
            }
          </p>
        ))}
      </div>

      <input
        style={input}
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder={t(
          "Search order, customer or mobile",
          "ऑर्डर, ग्राहक या मोबाइल खोजें"
        )}
      />

      <select
        style={input}
        value={filter}
        onChange={e => setFilter(e.target.value)}
      >
        {statuses.map(status => (
          <option key={status} value={status}>
            {status.toUpperCase()}
          </option>
        ))}
      </select>

      <p role="status">{msg}</p>

      {filtered.length === 0 && (
        <p>
          {t("No orders found.", "कोई ऑर्डर नहीं मिला।")}
        </p>
      )}

      {filtered.map(order => (
        <div key={order.id} style={card}>
          <h2>Order #{order.order_number}</h2>

          <p>
            Date:{" "}
            {new Date(
              order.created_at
            ).toLocaleString("en-IN")}
          </p>

          <p>Customer: {order.customer_name}</p>
          <p>Mobile: {order.mobile}</p>
          <p>Email: {order.email || "—"}</p>

          <h3>
            {t("Delivery Address", "डिलीवरी का पता")}
          </h3>

          <p>{order.address}</p>
          <p>
            {order.city}, {order.state}
          </p>
          <p>
            {order.pincode}, {order.country}
          </p>

          <hr />

          <p>
            Subtotal:{" "}
            {money(order.subtotal, order.currency)}
          </p>

          <p>
            Shipping:{" "}
            {money(
              order.shipping_charge,
              order.currency
            )}
          </p>

          <p>
            Tax:{" "}
            {money(order.tax_amount, order.currency)}
          </p>

          <h3>
            Total:{" "}
            {money(
              order.total_amount,
              order.currency
            )}
          </h3>

          <p>Payment Method: {order.payment_method}</p>

          <p>Payment Status: {order.payment_status}</p>

          <p>
            Order Status:{" "}
            <strong>
              {order.status.toUpperCase()}
            </strong>
          </p>

          <button
            style={btn}
            onClick={() => {
              if (selected === order.id) {
                setSelected(null);
                setItems([]);
              } else {
                viewItems(order.id);
              }
            }}
          >
            {selected === order.id
              ? t("Hide Products", "प्रोडक्ट छिपाएं")
              : t("View Products", "प्रोडक्ट देखें")}
          </button>

          {selected === order.id && (
            <div
              style={{
                background: "#f0fdf4",
                padding: 12,
                borderRadius: 8,
                marginTop: 12,
              }}
            >
              {items
                .filter(i => i.order_id === order.id)
                .map(item => (
                  <div key={item.id}>
                    <h4>{item.product_name}</h4>

                    <p>Quantity: {item.quantity}</p>

                    <p>
                      Unit Price:{" "}
                      {money(
                        item.unit_price,
                        item.currency
                      )}
                    </p>

                    <p>
                      Total:{" "}
                      {money(
                        item.subtotal ??
                          item.unit_price * item.quantity,
                        item.currency
                      )}
                    </p>

                    <hr />
                  </div>
                ))}
            </div>
          )}
        </div>
      ))}

      <p>© DRONA SAJIVANI</p>
    </main>
  );
  }
