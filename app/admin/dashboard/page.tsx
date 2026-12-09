"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type VerificationStatus =
  | "pending"
  | "verified"
  | "rejected";

type Product = {
  id: string;
  product_name: string;
  brand: string;
  retail_price: number;
  wholesale_price: number;
  stock: number;
  hsn_code: string | null;
  gst_rate: number | null;
  hsn_verification_status: VerificationStatus;
  hsn_verified_by: string | null;
  hsn_verified_at: string | null;
  hsn_verification_remarks: string | null;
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

type HsnHistory = {
  id: string;
  product_id: string;
  hsn_code: string | null;
  gst_rate: number | null;
  old_status: string;
  new_status: string;
  verified_by: string | null;
  remarks: string | null;
  created_at: string;
};

export default function AdminDashboard() {
  const router = useRouter();

  const [products, setProducts] =
    useState<Product[]>([]);

  const [sellers, setSellers] =
    useState<Seller[]>([]);

  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(true);
  const [msg, setMsg] = useState("");

  const [remarks, setRemarks] =
    useState<Record<string, string>>({});

  const [history, setHistory] =
    useState<HsnHistory[]>([]);

  const [historyProduct, setHistoryProduct] =
    useState<string | null>(null);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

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
.select(
  "id,product_name,brand,retail_price,wholesale_price,stock,hsn_code,gst_rate,hsn_verification_status,status,image_url"
)
.order("created_at", {
  ascending: false
});

        if (error) throw error;

const {
  data: privateDetails,
  error: privateError
} = await db.rpc("get_admin_hsn_details");

if (privateError) throw privateError;

const privateMap = new Map<
  string,
  Partial<Product>
>();

for (const detail of privateDetails || []) {
  privateMap.set(detail.product_id, {
    hsn_verified_by: detail.hsn_verified_by,
    hsn_verified_at: detail.hsn_verified_at,
    hsn_verification_remarks:
      detail.hsn_verification_remarks
  });
}

const mergedProducts = (data || []).map(p => ({
  ...p,
  hsn_verified_by: null,
  hsn_verified_at: null,
  hsn_verification_remarks: null,
  ...privateMap.get(p.id)
})) as Product[];

const items = await Promise.all(
  mergedProducts.map(
    async p => {
              if (!p.image_url) return p;

              const { data: img } =
                await db.storage
                  .from("product-images")
                  .createSignedUrl(
                    p.image_url,
                    3600
                  );

              return {
                ...p,
                photo: img?.signedUrl
              };
            }
          )
        );

        setProducts(items);

        const {
          data: sellerData,
          error: sellerError
        } = await db
          .from("seller_registration")
          .select("*");

        if (sellerError) throw sellerError;

        setSellers(
          (sellerData || []) as Seller[]
        );

        setReady(true);

      } catch {
        setMsg("Unable to load dashboard.");
      }
    }

    load();
  }, [router]);

  function validHsn(code: string | null) {
    return /^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/
      .test(code || "");
  }

  function verificationText(status: string) {
    if (status === "verified") {
      return t("Verified", "सत्यापित");
    }

    if (status === "rejected") {
      return t("Rejected", "अस्वीकृत");
    }

    return t("Pending", "सत्यापन बाकी");
  }

  function verificationColor(status: string) {
    if (status === "verified") {
      return "#166534";
    }

    if (status === "rejected") {
      return "#b91c1c";
    }

    return "#a16207";
  }

  function formatDate(value: string | null) {
    if (!value) return "—";

    return new Date(value).toLocaleString(
      hi ? "hi-IN" : "en-IN",
      {
        timeZone: "Asia/Kolkata"
      }
    );
  }

  async function update(
    id: string,
    status: string
  ) {
    if (busy || !ready) return;

    if (!window.confirm(
      t(
        "Confirm status change?",
        "प्रोडक्ट की स्थिति बदलें?"
      )
    )) return;

    setBusy(true);
    setMsg("");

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

      setMsg(t(
        "Status updated.",
        "प्रोडक्ट की स्थिति बदल गई।"
      ));

    } catch {
      setMsg(t(
        "Update failed.",
        "अपडेट असफल रहा।"
      ));
    } finally {
      setBusy(false);
    }
  }

  async function updateSeller(
    id: string,
    status: string
  ) {
    if (busy || !ready) return;

    if (!window.confirm(
      t(
        "Confirm seller status change?",
        "सेलर की स्थिति बदलें?"
      )
    )) return;

    setBusy(true);
    setMsg("");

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

      setMsg(t(
        "Seller status updated.",
        "सेलर की स्थिति बदल गई।"
      ));

    } catch {
      setMsg(t(
        "Seller update failed.",
        "सेलर अपडेट असफल रहा।"
      ));
    } finally {
      setBusy(false);
    }
  }

  async function loadHistory(id: string) {
    setHistoryProduct(id);
    setHistoryLoading(true);
    setHistoryError("");
    setHistory([]);

    try {
      const db = createClient();

      const { data, error } = await db
        .from("hsn_verification_history")
        .select("*")
        .eq("product_id", id)
        .order("created_at", {
          ascending: false
        })
        .limit(50);

      if (error) throw error;

      setHistory(
        (data || []) as HsnHistory[]
      );

    } catch {
      setHistoryError(t(
        "Unable to load history.",
        "सत्यापन हिस्ट्री लोड नहीं हुई।"
      ));
    } finally {
      setHistoryLoading(false);
    }
  }

  async function verifyHsn(
    product: Product,
    status: VerificationStatus
  ) {
    if (busy || !ready || historyLoading) {
      return;
    }

    const note =
      (remarks[product.id] || "").trim();

    if (!note) {
      setMsg(t(
        "Verification remarks required.",
        "सत्यापन की टिप्पणी दर्ज करें।"
      ));
      return;
    }

    if (note.length > 1000) {
      setMsg(t(
        "Maximum 1000 characters allowed.",
        "अधिकतम 1000 अक्षर स्वीकार हैं।"
      ));
      return;
    }

    if (
      status === "verified" &&
      !validHsn(product.hsn_code)
    ) {
      setMsg(t(
        "Valid HSN code required.",
        "सही HSN कोड आवश्यक है।"
      ));
      return;
    }

    if (
      status === "verified" &&
      (
        product.gst_rate == null ||
        product.gst_rate < 0 ||
        product.gst_rate > 100
      )
    ) {
      setMsg(t(
        "Invalid GST rate.",
        "GST दर गलत है।"
      ));
      return;
    }

    const confirmText =
      status === "verified"
        ? t(
            "Have you checked the actual HSN classification and applicable GST rate?",
            "क्या आपने वास्तविक HSN वर्गीकरण और लागू GST दर की जांच कर ली है?"
          )
        : t(
            "Confirm verification status change?",
            "सत्यापन की स्थिति बदलें?"
          );

    if (!window.confirm(confirmText)) {
      return;
    }

    setBusy(true);
    setMsg("");

    try {
      const db = createClient();

      const { data, error } = await db.rpc(
        "verify_product_hsn",
        {
          p_product_id: product.id,
          p_status: status,
          p_remarks: note
        }
      );

      if (error) throw error;

      if (!data?.success) {
        throw new Error(
          "Verification failed."
        );
      }

      const {
  data: updatedPublic,
  error: publicReadError
} = await db
  .from("products")
  .select(
    "hsn_code,gst_rate,hsn_verification_status"
  )
  .eq("id", product.id)
  .single();

const {
  data: updatedPrivate,
  error: privateReadError
} = await db.rpc("get_admin_hsn_details");

const privateDetail = (updatedPrivate || []).find(
  (d: { product_id: string }) =>
    d.product_id === product.id
);

const readError =
  publicReadError || privateReadError;

const updated =
  updatedPublic && privateDetail
    ? {
        ...updatedPublic,
        hsn_verified_by:
          privateDetail.hsn_verified_by,
        hsn_verified_at:
          privateDetail.hsn_verified_at,
        hsn_verification_remarks:
          privateDetail.hsn_verification_remarks
      }
    : null;

      if (readError || !updated) {
        setMsg(t(
          "Verification saved. Refresh the page to see the result.",
          "सत्यापन सेव हो गया। परिणाम देखने के लिए पेज रिफ्रेश करें।"
        ));
        return;
      }

      setProducts(old =>
        old.map(p =>
          p.id === product.id
            ? { ...p, ...updated }
            : p
        )
      );

      setRemarks(old => ({
        ...old,
        [product.id]: ""
      }));

      setMsg(t(
        "HSN verification updated.",
        "HSN सत्यापन अपडेट हो गया।"
      ));

      if (historyProduct === product.id) {
        await loadHistory(product.id);
      }

    } catch (error) {
      const detail =
        error &&
        typeof error === "object" &&
        "message" in error
          ? String(error.message)
          : "";

      setMsg(
        t(
          "HSN verification failed.",
          "HSN सत्यापन असफल रहा।"
        ) + (detail ? ` ${detail}` : "")
      );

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
    margin: 4,
    cursor: "pointer"
  };

  const card = {
    background: "white",
    padding: 18,
    marginBottom: 15,
    borderRadius: 12,
    border: "1px solid #bbf7d0"
  };

  if (!ready) {
    return (
      <main>
        {msg || "Checking admin access..."}
      </main>
    );
  }

  return (
    <main style={{
      background: "#f0fdf4",
      minHeight: "100vh",
      padding: 20,
      color: "#14532d"
    }}>

      <h1>DRONA SAJIVANI</h1>

      <h2>
        {t(
          "Admin Dashboard",
          "एडमिन डैशबोर्ड"
        )}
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

      <section style={{
        ...card,
        marginTop: 15
      }}>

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
            background: "#1d4ed8"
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

      <section style={card}>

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
            background: "#7c3aed"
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

      <section style={card}>

        <h2>
          {t(
            "Product Summary",
            "प्रोडक्ट सारांश"
          )}
        </h2>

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

      </section>

      <section style={card}>

        <h2>
          {t(
            "HSN Verification Summary",
            "HSN सत्यापन सारांश"
          )}
        </h2>

        <p style={{ color: "#a16207" }}>
          🟡 {t(
            "HSN Pending",
            "HSN सत्यापन बाकी"
          )}: {
            products.filter(
              p =>
                p.hsn_verification_status ===
                "pending"
            ).length
          }
        </p>

        <p style={{ color: "#166534" }}>
          🟢 {t(
            "HSN Verified",
            "HSN सत्यापित"
          )}: {
            products.filter(
              p =>
                p.hsn_verification_status ===
                "verified"
            ).length
          }
        </p>

        <p style={{ color: "#b91c1c" }}>
          🔴 {t(
            "HSN Rejected",
            "HSN अस्वीकृत"
          )}: {
            products.filter(
              p =>
                p.hsn_verification_status ===
                "rejected"
            ).length
          }
        </p>

        <p style={{ color: "#b45309" }}>
          ⚠️ {t(
            "Products without HSN",
            "बिना HSN वाले उत्पाद"
          )}: {
            products.filter(
              p => !p.hsn_code?.trim()
            ).length
          }
        </p>

      </section>

      {msg && (
        <p
          role="status"
          style={{
            background: "#dbeafe",
            color: "#1e40af",
            padding: 12,
            borderRadius: 8
          }}
        >
          {msg}
        </p>
      )}

      <h2>
        {t(
          "Seller Management",
          "सेलर प्रबंधन"
        )}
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
        <div key={s.id} style={card}>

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
              s.user_id
                ? "Linked"
                : "Not linked"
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
        {t(
          "Product Management",
          "प्रोडक्ट प्रबंधन"
        )}
      </h2>

      {products.map(p => (
        <div key={p.id} style={card}>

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
            {t("HSN Code", "एचएसएन कोड")}:
            {" "}
            <strong>
              {p.hsn_code ||
                t(
                  "Not Provided",
                  "दर्ज नहीं है"
                )}
            </strong>
          </p>

          <p>
            {t("GST Rate", "जीएसटी दर")}:
            {" "}
            {p.gst_rate == null
              ? "—"
              : `${p.gst_rate}%`}
          </p>

          {!p.hsn_code ? (
            <p style={{ color: "#b45309" }}>
              ⚠️ {t(
                "HSN Code missing.",
                "HSN कोड दर्ज नहीं है।"
              )}
            </p>
          ) : !validHsn(p.hsn_code) ? (
            <p style={{ color: "#b91c1c" }}>
              ⚠️ {t(
                "Invalid HSN format.",
                "HSN प्रारूप गलत है।"
              )}
            </p>
          ) : (
            <p style={{ color: "#166534" }}>
              ✓ {t(
                "HSN format valid.",
                "HSN प्रारूप सही है।"
              )}
            </p>
          )}

          <section style={{
            background: "#f8fafc",
            padding: 15,
            borderRadius: 10,
            border: "1px solid #cbd5e1",
            marginBottom: 15
          }}>

            <h3>
              {t(
                "HSN Verification",
                "HSN सत्यापन"
              )}
            </h3>

            <p style={{
              fontWeight: "bold",
              color: verificationColor(
                p.hsn_verification_status
              )
            }}>
              {verificationText(
                p.hsn_verification_status
              )}
            </p>

            <p>
              {t(
                "Verified At",
                "सत्यापन का समय"
              )}: {
                formatDate(p.hsn_verified_at)
              }
            </p>

            <p>
              {t(
                "Previous Remarks",
                "पिछली टिप्पणी"
              )}: {
                p.hsn_verification_remarks ||
                "—"
              }
            </p>

            <label>
              {t(
                "Verification Remarks",
                "सत्यापन की टिप्पणी"
              )}
            </label>

            <textarea
              value={remarks[p.id] || ""}
              maxLength={1000}
              rows={3}
              disabled={busy}
              placeholder={t(
                "Enter verification remarks...",
                "सत्यापन की टिप्पणी लिखें..."
              )}
              onChange={e =>
                setRemarks(old => ({
                  ...old,
                  [p.id]: e.target.value
                }))
              }
              style={{
                display: "block",
                width: "100%",
                boxSizing: "border-box",
                padding: 10,
                marginTop: 8,
                marginBottom: 10,
                borderRadius: 8,
                border: "1px solid #94a3b8"
              }}
            />

            <button
              style={btn}
              disabled={
                busy ||
                historyLoading ||
                !validHsn(p.hsn_code)
              }
              onClick={() =>
                verifyHsn(p, "verified")
              }
            >
              ✓ {t(
                "Verify HSN",
                "HSN सत्यापित करें"
              )}
            </button>

            <button
              style={{
                ...btn,
                background: "#b91c1c"
              }}
              disabled={busy || historyLoading}
              onClick={() =>
                verifyHsn(p, "rejected")
              }
            >
              {t(
                "Reject HSN",
                "HSN अस्वीकार करें"
              )}
            </button>

            <button
              style={{
                ...btn,
                background: "#a16207"
              }}
              disabled={busy || historyLoading}
              onClick={() =>
                verifyHsn(p, "pending")
              }
            >
              {t(
                "Reset Verification",
                "दोबारा सत्यापन"
              )}
            </button>

            <button
              style={{
                ...btn,
                background: "#1d4ed8"
              }}
              disabled={busy || historyLoading}
              onClick={() => {
                if (historyProduct === p.id) {
                  setHistoryProduct(null);
                  setHistory([]);
                } else {
                  void loadHistory(p.id);
                }
              }}
            >
              {historyProduct === p.id
                ? t(
                    "Hide History",
                    "हिस्ट्री बंद करें"
                  )
                : t(
                    "View History",
                    "सत्यापन हिस्ट्री"
                  )}
            </button>

            {historyProduct === p.id && (
              <div style={{
                marginTop: 15,
                padding: 12,
                background: "white",
                borderRadius: 8
              }}>

                <h4>
                  {t(
                    "Verification History",
                    "सत्यापन हिस्ट्री"
                  )}
                </h4>

                {historyLoading && (
                  <p>
                    {t(
                      "Loading...",
                      "लोड हो रहा है..."
                    )}
                  </p>
                )}

                {historyError && (
                  <p style={{ color: "red" }}>
                    {historyError}
                  </p>
                )}

                {!historyLoading &&
                  !historyError &&
                  history.length === 0 && (
                    <p>
                      {t(
                        "No history found.",
                        "अभी कोई हिस्ट्री नहीं है।"
                      )}
                    </p>
                  )}

                {history.map(h => (
                  <div
                    key={h.id}
                    style={{
                      borderBottom:
                        "1px solid #e2e8f0",
                      padding: 10
                    }}
                  >

                    <p>
                      {formatDate(h.created_at)}
                    </p>

                    <p>
                      HSN: {h.hsn_code || "—"}
                    </p>

                    <p>
                      GST: {
                        h.gst_rate == null
                          ? "—"
                          : `${h.gst_rate}%`
                      }
                    </p>

                    <p>
                      {verificationText(
                        h.old_status
                      )}
                      {" → "}
                      {verificationText(
                        h.new_status
                      )}
                    </p>

                    <p>
                      {t(
                        "Remarks",
                        "टिप्पणी"
                      )}: {h.remarks || "—"}
                    </p>

                    <p style={{
                      fontSize: 12,
                      overflowWrap: "anywhere"
                    }}>
                      Admin ID: {
                        h.verified_by || "—"
                      }
                    </p>

                  </div>
                ))}

              </div>
            )}

          </section>

          <h4>
            {t(
              "Product Approval",
              "प्रोडक्ट मंजूरी"
            )}
          </h4>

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
