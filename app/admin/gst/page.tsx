"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";

type Language = "HI" | "EN";

type GstStatus =
  | "not_provided"
  | "pending"
  | "verified"
  | "rejected"
  | "inactive";

type Seller = {
  id: string;
  business_name: string | null;
  owner_name: string | null;
  city: string | null;
  state: string | null;
  gst: string | null;
  status: string;
  gst_verification_status: GstStatus;
  gst_verified_at: string | null;
};

type AuditRecord = {
  id: string;
  seller_id: string;
  admin_id: string;
  gstin: string;
  old_status: GstStatus;
  new_status: GstStatus;
  created_at: string;
};

export default function AdminGSTPage() {
  const [db] = useState(() => createClient());

  const [language, setLanguage] =
    useState<Language>("HI");

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const [sellers, setSellers] = useState<Seller[]>([]);
  const [history, setHistory] = useState<AuditRecord[]>([]);

  const [filter, setFilter] =
    useState<"all" | GstStatus>("all");

  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [selectedSeller, setSelectedSeller] =
    useState<string | null>(null);

  const actionLock = useRef(false);

  const hi = language === "HI";

  function t(en: string, hindi: string) {
    return hi ? hindi : en;
  }

  function statusLabel(status: string) {
    switch (status) {
      case "not_provided":
        return t("Not Provided", "GST नहीं दिया");
      case "pending":
        return t("Pending", "सत्यापन बाकी");
      case "verified":
        return t("Verified", "सत्यापित");
      case "rejected":
        return t("Rejected", "अस्वीकृत");
      case "inactive":
        return t("Inactive", "निष्क्रिय");
      case "approved":
        return t("Approved", "स्वीकृत");
      default:
        return status;
    }
  }

  function statusColor(status: string) {
    switch (status) {
      case "verified":
      case "approved":
        return "#15803d";
      case "pending":
        return "#b45309";
      case "rejected":
        return "#dc2626";
      case "inactive":
        return "#475569";
      default:
        return "#64748b";
    }
  }

  function formatDate(value: string | null) {
    if (!value) return "—";

    return new Date(value).toLocaleString(
      hi ? "hi-IN" : "en-IN",
      {
        timeZone: "Asia/Kolkata",
      }
    );
  }

  async function loadData() {
    const { data: userData, error: userError } =
      await db.auth.getUser();

    if (userError || !userData.user) {
      setAuthorized(false);
      setSellers([]);
      setHistory([]);
      return false;
    }

    const { data: admin, error: adminError } =
      await db.rpc("is_admin");

    if (adminError || admin !== true) {
      setAuthorized(false);
      setSellers([]);
      setHistory([]);
      return false;
    }

    setAuthorized(true);

    const { data: sellerData, error: sellerError } =
      await db
        .from("seller_registration")
        .select(
          "id,business_name,owner_name,city,state,gst,status,gst_verification_status,gst_verified_at"
        )
        .order("created_at", { ascending: false });

    if (sellerError) {
      throw new Error("Seller data unavailable");
    }

    const { data: auditData, error: auditError } =
      await db
        .from("gst_verification_audit_logs")
        .select(
          "id,seller_id,admin_id,gstin,old_status,new_status,created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100);

    if (auditError) {
      throw new Error("Audit data unavailable");
    }

    setSellers((sellerData || []) as Seller[]);
    setHistory((auditData || []) as AuditRecord[]);

    return true;
  }

  useEffect(() => {
    async function initialize() {
      try {
        await loadData();
      } catch {
        setMessage(
          "Data loading failed / डेटा लोड नहीं हुआ"
        );
      } finally {
        setLoading(false);
      }
    }

    void initialize();
  }, []);

  async function refreshData() {
    if (actionLock.current) return;

    actionLock.current = true;
    setBusy(true);
    setMessage("");

    try {
      await loadData();
    } catch {
      setMessage(
        t(
          "Refresh failed.",
          "डेटा रिफ्रेश नहीं हुआ।"
        )
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function updateGST(
    seller: Seller,
    newStatus: GstStatus
  ) {
    if (
      !authorized ||
      actionLock.current ||
      !seller.gst ||
      newStatus === "not_provided" ||
      seller.gst_verification_status === newStatus
    ) {
      return;
    }

    if (newStatus === "verified") {
      const confirmed = window.confirm(
        t(
          "Have you checked this GSTIN, business identity and active registration on the official GST portal?",
          "क्या आपने सरकारी GST पोर्टल पर GSTIN, व्यवसाय की पहचान और सक्रिय रजिस्ट्रेशन की जांच कर ली है?"
        )
      );

      if (!confirmed) return;
    } else {
      const confirmed = window.confirm(
        t(
          `Change GST status to ${statusLabel(newStatus)}?`,
          `GST स्थिति ${statusLabel(newStatus)} करें?`
        )
      );

      if (!confirmed) return;
    }

    actionLock.current = true;
    setBusy(true);
    setMessage("");

    let saved = false;

    try {
      const { data, error } = await db.rpc(
        "admin_verify_seller_gst",
        {
          p_seller_id: seller.id,
          p_new_status: newStatus,
        }
      );

      if (error || data?.success !== true) {
        throw new Error("GST update failed");
      }

      saved = true;

      const refreshed = await loadData();

      if (!refreshed) {
        throw new Error("Refresh failed");
      }

      setMessage(
        t(
          "GST status updated successfully.",
          "GST स्थिति सफलतापूर्वक अपडेट हो गई।"
        )
      );
    } catch {
      setMessage(
        saved
          ? t(
              "Status saved. Please refresh the page.",
              "स्थिति सेव हो गई। कृपया पेज रिफ्रेश करें।"
            )
          : t(
              "GST status update failed.",
              "GST स्थिति अपडेट नहीं हुई।"
            )
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  const filteredSellers = sellers.filter((seller) => {
    const matchesStatus =
      filter === "all" ||
      seller.gst_verification_status === filter;

    const text = [
      seller.business_name,
      seller.owner_name,
      seller.gst,
      seller.city,
      seller.state,
    ]
      .join(" ")
      .toLowerCase();

    return (
      matchesStatus &&
      text.includes(search.trim().toLowerCase())
    );
  });

  const filteredHistory = selectedSeller
    ? history.filter(
        (item) => item.seller_id === selectedSeller
      )
    : history;

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  };

  const buttonStyle = {
    border: "none",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: busy ? "not-allowed" : "pointer",
    fontWeight: 600,
    color: "#ffffff",
  } as const;

  if (loading) {
    return (
      <main style={{ padding: 24 }}>
        {t("Checking access...", "प्रवेश की जांच हो रही है...")}
      </main>
    );
  }

  if (!authorized) {
    return (
      <main style={{ padding: 24 }}>
        <h2>
          {t("Access denied", "प्रवेश की अनुमति नहीं है")}
        </h2>

        <Link href="/admin/login">
          {t("Admin Login", "एडमिन लॉगिन")}
        </Link>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f1f5f9",
        color: "#0f172a",
        padding: 16,
      }}
    >
      <div style={{ maxWidth: 1100, margin: "auto" }}>

        <header style={cardStyle}>
          <h2>DRONA SAJIVANI</h2>

          <h1>
            {t(
              "GST Verification Management",
              "GST सत्यापन प्रबंधन"
            )}
          </h1>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              alignItems: "center",
            }}
          >
            <Link href="/admin/dashboard">
              ← {t("Dashboard", "डैशबोर्ड")}
            </Link>

            <button
              style={{
                ...buttonStyle,
                background: "#334155",
              }}
              onClick={() =>
                setLanguage(hi ? "EN" : "HI")
              }
            >
              {hi ? "English" : "हिन्दी"}
            </button>

            <button
              disabled={busy}
              style={{
                ...buttonStyle,
                background: "#2563eb",
              }}
              onClick={() => void refreshData()}
            >
              {t("Refresh", "रिफ्रेश")}
            </button>

            <a
              href="https://services.gst.gov.in/services/searchtp"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                ...buttonStyle,
                background: "#15803d",
                textDecoration: "none",
              }}
            >
              {t(
                "Official GST Portal ↗",
                "सरकारी GST पोर्टल ↗"
              )}
            </a>
          </div>

          <p style={{ color: "#b45309" }}>
            {t(
              "Manual verification only. Verify GST details on the official portal before approving.",
              "यह मैनुअल सत्यापन है। GST स्वीकृत करने से पहले सरकारी पोर्टल पर जांच करें।"
            )}
          </p>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(140px, 1fr))",
            gap: 10,
          }}
        >
          {[
            {
              label: t("Total Sellers", "कुल सेलर"),
              count: sellers.length,
            },
            {
              label: t("Not Provided", "GST नहीं दिया"),
              count: sellers.filter(
                (s) =>
                  s.gst_verification_status === "not_provided"
              ).length,
            },
            {
              label: t("Pending", "सत्यापन बाकी"),
              count: sellers.filter(
                (s) =>
                  s.gst_verification_status === "pending"
              ).length,
            },
            {
              label: t("Verified", "सत्यापित"),
              count: sellers.filter(
                (s) =>
                  s.gst_verification_status === "verified"
              ).length,
            },
            {
              label: t("Rejected", "अस्वीकृत"),
              count: sellers.filter(
                (s) =>
                  s.gst_verification_status === "rejected"
              ).length,
            },
            {
              label: t("Inactive", "निष्क्रिय"),
              count: sellers.filter(
                (s) =>
                  s.gst_verification_status === "inactive"
              ).length,
            },
          ].map((item) => (
            <div key={item.label} style={cardStyle}>
              <div>{item.label}</div>

              <strong style={{ fontSize: 28 }}>
                {item.count}
              </strong>
            </div>
          ))}
        </section>

        {message && (
          <div style={cardStyle} role="status">
            {message}
          </div>
        )}

        <section style={cardStyle}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              "Search seller or GSTIN...",
              "सेलर या GST नंबर खोजें..."
            )}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: 12,
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              marginBottom: 12,
            }}
          />

          <select
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value as "all" | GstStatus)
            }
            style={{
              padding: 10,
              borderRadius: 8,
              maxWidth: "100%",
            }}
          >
            <option value="all">
              {t("All GST Statuses", "सभी GST स्थितियां")}
            </option>

            <option value="not_provided">
              {statusLabel("not_provided")}
            </option>

            <option value="pending">
              {statusLabel("pending")}
            </option>

            <option value="verified">
              {statusLabel("verified")}
            </option>

            <option value="rejected">
              {statusLabel("rejected")}
            </option>

            <option value="inactive">
              {statusLabel("inactive")}
            </option>
          </select>
        </section>

        <h2>{t("Seller GST Records", "सेलर GST रिकॉर्ड")}</h2>

        {filteredSellers.length === 0 && (
          <div style={cardStyle}>
            {t("No sellers found.", "कोई सेलर नहीं मिला।")}
          </div>
        )}

        {filteredSellers.map((seller) => (
          <article key={seller.id} style={cardStyle}>

            <h3>{seller.business_name || "—"}</h3>

            <p>
              {t("Owner", "मालिक")}:{" "}
              {seller.owner_name || "—"}
            </p>

            <p>
              {t("Location", "स्थान")}:{" "}
              {[seller.city, seller.state]
                .filter(Boolean)
                .join(", ") || "—"}
            </p>

            <p>
              {t("Seller Status", "सेलर स्थिति")}:{" "}
              {statusLabel(seller.status)}
            </p>

            <p>
              GSTIN: <strong>{seller.gst || "—"}</strong>
            </p>

            <p>
              {t("GST Status", "GST स्थिति")}:{" "}

              <strong
                style={{
                  color: statusColor(
                    seller.gst_verification_status
                  ),
                }}
              >
                {statusLabel(
                  seller.gst_verification_status
                )}
              </strong>
            </p>

            <p>
              {t("Verified At", "सत्यापन तारीख")}:{" "}
              {formatDate(seller.gst_verified_at)}
            </p>

            {seller.gst ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                {(
                  [
                    "verified",
                    "rejected",
                    "inactive",
                    "pending",
                  ] as GstStatus[]
                ).map((status) => (
                  <button
                    key={status}
                    disabled={
                      busy ||
                      seller.gst_verification_status === status
                    }
                    onClick={() =>
                      void updateGST(seller, status)
                    }
                    style={{
                      ...buttonStyle,
                      background: statusColor(status),
                      opacity:
                        seller.gst_verification_status === status
                          ? 0.5
                          : 1,
                    }}
                  >
                    {statusLabel(status)}
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ color: "#64748b" }}>
                {t(
                  "GSTIN required before verification.",
                  "सत्यापन के लिए GST नंबर आवश्यक है।"
                )}
              </p>
            )}

            <button
              style={{
                ...buttonStyle,
                background: "#334155",
                marginTop: 12,
              }}
              onClick={() => {
                setSelectedSeller(seller.id);

                document
                  .getElementById("gst-history")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {t("View GST History", "GST हिस्ट्री देखें")}
            </button>
          </article>
        ))}

        <section id="gst-history" style={cardStyle}>
          <h2>
            {t(
              "GST Verification History",
              "GST सत्यापन हिस्ट्री"
            )}
          </h2>

          <p>
            {t(
              "Latest 100 audit records",
              "नवीनतम 100 ऑडिट रिकॉर्ड"
            )}
          </p>

          {selectedSeller && (
            <button
              style={{
                ...buttonStyle,
                background: "#334155",
              }}
              onClick={() => setSelectedSeller(null)}
            >
              {t("Show All History", "सभी हिस्ट्री देखें")}
            </button>
          )}

          {filteredHistory.length === 0 && (
            <p>
              {t(
                "No GST audit records found.",
                "कोई GST ऑडिट रिकॉर्ड नहीं मिला।"
              )}
            </p>
          )}

          {filteredHistory.map((item) => (
            <div
              key={item.id}
              style={{
                borderBottom: "1px solid #e2e8f0",
                padding: "12px 0",
                overflowWrap: "anywhere",
              }}
            >
              <strong>
                {sellers.find(
                  (s) => s.id === item.seller_id
                )?.business_name || item.seller_id}
              </strong>

              <p>GSTIN: {item.gstin}</p>

              <p>
                {statusLabel(item.old_status)}
                {" → "}
                {statusLabel(item.new_status)}
              </p>

              <p>Admin ID: {item.admin_id}</p>

              <p>{formatDate(item.created_at)}</p>
            </div>
          ))}
        </section>

        <footer
          style={{
            textAlign: "center",
            padding: 20,
            color: "#64748b",
          }}
        >
          DRONA SAJIVANI — Admin GST Management
        </footer>
      </div>
    </main>
  );
    }
