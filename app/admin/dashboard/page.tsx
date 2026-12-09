"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type Product = {
  id: string;
  product_name: string;
  brand: string;
  retail_price: number;
  wholesale_price: number;
  stock: number;
  hsn_code: string | null;
  gst_rate: number | null;
  status: string;
  image_url: string | null;
  photo?: string;
};

type Seller = {
  id: string;
  user_id: string | null;
  business_name: string;
  owner_name: string;
  email: string;
  mobile: string;
  business_type: string;
  city: string;
  state: string;
  country: string;
  selling_type: string;
  gst: string | null;
  status: string;
};

export default function AdminDashboard() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(true);
  const [msg, setMsg] = useState("");

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    async function load() {
      try {
        const db = createClient();

        const { data: admin, error: check } =
          await db.rpc("is_admin");

        if (check || admin !== true) {
          router.replace("/admin/login");
          return;
        }

        const { data, error } = await db
          .from("products")
          .select("*");

        if (error) throw error;

        const items = await Promise.all(
          ((data || []) as Product[]).map(async p => {
            if (!p.image_url) return p;

            const { data: img } = await db.storage
              .from("product-images")
              .createSignedUrl(p.image_url, 3600);

            return {
              ...p,
              photo: img?.signedUrl
            };
          })
        );

        setProducts(items);

        const {
          data: sellerData,
          error: sellerError
        } = await db
          .from("seller_registration")
          .select("*");

        if (sellerError) throw sellerError;

        setSellers((sellerData || []) as Seller[]);
        setReady(true);

      } catch {
        setMsg("Unable to load products.");
      }
    }

    load();
  }, [router]);

  async function update(id: string, status: string) {
    if (busy || !ready) return;

    if (!window.confirm("Confirm status change?")) {
      return;
    }

    setBusy(true);

    try {
      const db = createClient();

      const { data, error } = await db
        .from("products")
        .update({ status })
        .eq("id", id)
        .select("id,status")
        .single();

      if (error || !data) throw error;

      setProducts(old =>
        old.map(p =>
          p.id === id
            ? { ...p, status: data.status }
            : p
        )
      );

      setMsg("Status updated.");

    } catch {
      setMsg("Update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function updateSeller(
    id: string,
    status: string
  ) {
    if (busy || !ready) return;

    if (!window.confirm("Confirm seller status change?")) {
      return;
    }

    setBusy(true);

    try {
      const db = createClient();

      const { data, error } = await db
        .from("seller_registration")
        .update({ status })
        .eq("id", id)
        .select("id,status")
        .single();

      if (error || !data) throw error;

      setSellers(old =>
        old.map(s =>
          s.id === id
            ? { ...s, status: data.status }
            : s
        )
      );

      setMsg("Seller status updated.");

    } catch {
      setMsg("Seller status update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    const { error } =
      await createClient().auth.signOut();

    if (error) {
      setMsg("Logout failed.");
      return;
    }

    router.replace("/admin/login");
  }

  const btn = {
    background: "#15803d",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
    margin: 4
  };

  if (!ready) {
    return (
      <main>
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
        color: "#14532d"
      }}
    >
      <h1>DRONA SAJIVANI</h1>

      <h2>
        {t("Admin Dashboard", "एडमिन डैशबोर्ड")}
      </h2>

      <button
        style={btn}
        onClick={() => setHi(!hi)}
      >
        {hi ? "English" : "हिंदी"}
      </button>

      <button
        style={btn}
        onClick={logout}
      >
        {t("Logout", "लॉगआउट")}
      </button>

      <section
        style={{
          background: "white",
          padding: 18,
          marginTop: 15,
          marginBottom: 20,
          borderRadius: 12,
          border: "1px solid #bbf7d0"
        }}
      >
        <h2>
          {t(
            "Order Management",
            "ऑर्डर प्रबंधन"
          )}
        </h2>

        <p>
          {t(
            "Manage customer orders, order status and COD payments.",
            "ग्राहकों के ऑर्डर, ऑर्डर की स्थिति और COD भुगतान का प्रबंधन करें।"
          )}
        </p>

        <button
          style={{
            ...btn,
            background: "#1d4ed8",
            padding: 15,
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer"
          }}
          disabled={busy}
          onClick={() =>
            router.push("/admin/orders")
          }
        >
          📦 {t(
            "Manage Orders",
            "ऑर्डर प्रबंधन"
          )}
        </button>
      </section>

      <section
        style={{
          background: "white",
          padding: 18,
          marginTop: 15,
          marginBottom: 20,
          borderRadius: 12,
          border: "1px solid #bbf7d0"
        }}
      >
        <h2>
          {t(
            "GST Management",
            "GST प्रबंधन"
          )}
        </h2>

        <p>
          {t(
            "Manage seller GSTIN verification, GST status and verification history.",
            "सेलर GST नंबर, GST सत्यापन की स्थिति और सत्यापन हिस्ट्री का प्रबंधन करें।"
          )}
        </p>

        <button
          style={{
            ...btn,
            background: "#7c3aed",
            padding: 15,
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer"
          }}
          disabled={busy}
          onClick={() =>
            router.push("/admin/gst")
          }
        >
          🧾 {t(
            "Manage GST",
            "GST प्रबंधन"
          )}
        </button>
      </section>

      <p>Total Products: {products.length}</p>

      <p>
        Pending: {
          products.filter(
            p => p.status === "pending"
          ).length
        }
      </p>

      <p>
        Approved: {
          products.filter(
            p => p.status === "approved"
          ).length
        }
      </p>

      <p>
        Rejected: {
          products.filter(
            p => p.status === "rejected"
          ).length
        }
      </p>

      <p style={{
        color: "#b45309",
        fontWeight: "bold"
      }}>
        {t(
          "Products without HSN",
          "बिना HSN वाले उत्पाद"
        )}: {
          products.filter(
            p => !p.hsn_code?.trim()
          ).length
        }
      </p>

      <p role="status">{msg}</p>

      <h2>
        {t("Seller Management", "सेलर प्रबंधन")}
      </h2>

      <p>Total Sellers: {sellers.length}</p>

      <p>
        Pending: {
          sellers.filter(
            s => s.status === "pending"
          ).length
        }
      </p>

      <p>
        Approved: {
          sellers.filter(
            s => s.status === "approved"
          ).length
        }
      </p>

      <p>
        Rejected: {
          sellers.filter(
            s => s.status === "rejected"
          ).length
        }
      </p>

      {sellers.map(s => (
        <div
          key={s.id}
          style={{
            background: "white",
            padding: 18,
            marginBottom: 15,
            borderRadius: 12
          }}
        >
          <h3>{s.business_name}</h3>

          <p>Owner: {s.owner_name}</p>
          <p>Email: {s.email}</p>
          <p>Mobile: {s.mobile}</p>
          <p>Business: {s.business_type}</p>
          <p>GST: {s.gst || "Not provided"}</p>
          <p>City: {s.city}</p>
          <p>State: {s.state}</p>
          <p>Country: {s.country}</p>
          <p>Selling Type: {s.selling_type}</p>

          <p>
            Account: {
              s.user_id ? "Linked" : "Not linked"
            }
          </p>

          <p>Status: {s.status}</p>

          <button
            style={btn}
            disabled={busy || !s.user_id}
            onClick={() =>
              updateSeller(s.id, "approved")
            }
          >
            Approve Seller
          </button>

          <button
            style={{
              ...btn,
              background: "#b91c1c"
            }}
            disabled={busy}
            onClick={() =>
              updateSeller(s.id, "rejected")
            }
          >
            Reject Seller
          </button>

          <button
            style={{
              ...btn,
              background: "#a16207"
            }}
            disabled={busy}
            onClick={() =>
              updateSeller(s.id, "pending")
            }
          >
            Pending
          </button>
        </div>
      ))}

      <h2>
        {t("Product Management", "प्रोडक्ट प्रबंधन")}
      </h2>

      {products.map(p => (
        <div
          key={p.id}
          style={{
            background: "white",
            padding: 18,
            marginBottom: 15,
            borderRadius: 12
          }}
        >
          {p.photo && (
            <img
              src={p.photo}
              alt={p.product_name}
              style={{
                width: "100%",
                maxWidth: 300,
                height: 180,
                objectFit: "contain"
              }}
            />
          )}

          <h3>{p.product_name}</h3>

          <p>Brand: {p.brand}</p>
          <p>Retail: ₹{p.retail_price}</p>
          <p>Wholesale: ₹{p.wholesale_price}</p>
          <p>Stock: {p.stock}</p>

          <p>
            {t("HSN Code", "एचएसएन कोड")}:{" "}
            <strong>
              {p.hsn_code?.trim() ||
                t("Not Provided", "दर्ज नहीं है")}
            </strong>
          </p>

          <p>
            {t("GST Rate", "जीएसटी दर")}:{" "}
            {p.gst_rate == null
              ? t("Not Provided", "दर्ज नहीं है")
              : `${p.gst_rate}%`}
          </p>

          {!p.hsn_code?.trim() ? (
            <div style={{
              background: "#fef3c7",
              color: "#92400e",
              padding: 12,
              borderRadius: 8,
              marginBottom: 10
            }}>
              ⚠️ {t(
                "HSN Code missing. Review before approval.",
                "HSN कोड दर्ज नहीं है। मंजूरी से पहले जांच करें।"
              )}
            </div>
          ) : !/^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(
            p.hsn_code
          ) ? (
            <div style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: 12,
              borderRadius: 8,
              marginBottom: 10
            }}>
              ⚠️ {t(
                "Invalid HSN format.",
                "HSN कोड का प्रारूप गलत है।"
              )}
            </div>
          ) : (
            <div style={{
              background: "#dcfce7",
              color: "#166534",
              padding: 12,
              borderRadius: 8,
              marginBottom: 10
            }}>
              ✓ {t(
                "HSN format valid. Classification verification pending.",
                "HSN प्रारूप सही है। वर्गीकरण का सत्यापन बाकी है।"
              )}
            </div>
          )}

          <p>Status: {p.status}</p>

          <button
            style={btn}
            disabled={busy}
            onClick={() =>
              update(p.id, "approved")
            }
          >
            Approve
          </button>

          <button
            style={{
              ...btn,
              background: "#b91c1c"
            }}
            disabled={busy}
            onClick={() =>
              update(p.id, "rejected")
            }
          >
            Reject
          </button>

          <button
            style={{
              ...btn,
              background: "#a16207"
            }}
            disabled={busy}
            onClick={() =>
              update(p.id, "pending")
            }
          >
            Pending
          </button>
        </div>
      ))}

      <p>© DRONA SAJIVANI</p>
    </main>
  );
          }
