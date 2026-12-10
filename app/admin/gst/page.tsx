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

type GstType =
  | "regular"
  | "composition"
  | "unregistered"
  | "unknown";

type Seller = {
  id: string;
  business_name: string | null;
  owner_name: string | null;
  city: string | null;
  state: string | null;
  gst: string | null;
  status: string;
  gst_verification_status: GstStatus;
  gst_registration_type: GstType;
  gst_verified_at: string | null;
};

type AuditRecord = {
  id: string;
  seller_id: string;
  admin_id: string;
  gstin: string | null;
  old_status: GstStatus;
  new_status: GstStatus;
  old_registration_type: GstType | null;
  new_registration_type: GstType | null;
  created_at: string;
};

const gstStatuses: GstStatus[] = [
  "not_provided",
  "pending",
  "verified",
  "rejected",
  "inactive",
];

const gstTypes: GstType[] = [
  "regular",
  "composition",
  "unregistered",
  "unknown",
];

export default function AdminGSTPage() {
  const [db] = useState(() => createClient());

  const [language, setLanguage] =
    useState<Language>("HI");

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [dataReady, setDataReady] = useState(false);

  const [sellers, setSellers] =
    useState<Seller[]>([]);

  const [history, setHistory] =
    useState<AuditRecord[]>([]);

  const [filter, setFilter] =
    useState<"all" | GstStatus>("all");

  const [typeFilter, setTypeFilter] =
    useState<"all" | GstType>("all");

  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [selectedSeller, setSelectedSeller] =
    useState<string | null>(null);

  const [selectedTypes, setSelectedTypes] =
    useState<Record<string, GstType>>({});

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

  function typeLabel(type: GstType | null) {
    switch (type) {
      case "regular":
        return t("Regular", "नियमित GST");
      case "composition":
        return t("Composition", "कंपोजिशन GST");
      case "unregistered":
        return t("Unregistered", "अपंजीकृत सेलर");
      case "unknown":
        return t("Unknown", "प्रकार अज्ञात");
      default:
        return t("Not Recorded", "दर्ज नहीं है");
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
      { timeZone: "Asia/Kolkata" }
    );
  }

  async function loadData() {
    setDataReady(false);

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
          "id,business_name,owner_name,city,state,gst,status,gst_verification_status,gst_registration_type,gst_verified_at"
        )
        .order("created_at", { ascending: false });

    if (sellerError) {
      throw new Error("Seller data unavailable");
    }

    const { data: auditData, error: auditError } =
      await db
        .from("gst_verification_audit_logs")
        .select(
          "id,seller_id,admin_id,gstin,old_status,new_status,old_registration_type,new_registration_type,created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100);

    if (auditError) {
      throw new Error("Audit data unavailable");
    }

    const records = (sellerData || []) as Seller[];

    setSellers(records);
    setHistory((auditData || []) as AuditRecord[]);

    const types: Record<string, GstType> = {};

    for (const seller of records) {
      types[seller.id] =
        seller.gst_registration_type || "unknown";
    }

    setSelectedTypes(types);
    setDataReady(true);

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
        t("Refresh failed.", "डेटा रिफ्रेश नहीं हुआ।")
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function updateGST(
    seller: Seller,
    newStatus: GstStatus,
    newType: GstType
  ) {
    if (
      !authorized ||
      !dataReady ||
      actionLock.current
    ) return;

    const hasGstin = Boolean(seller.gst?.trim());

    if (
      seller.gst_verification_status === newStatus &&
      seller.gst_registration_type === newType
    ) {
      setMessage(
        t("No changes required.", "कोई बदलाव आवश्यक नहीं है।")
      );
      return;
    }

    if (!hasGstin) {
      if (
        newStatus !== "not_provided" ||
        !["unregistered", "unknown"].includes(newType)
      ) {
        setMessage(
          t("Invalid GST selection.", "GST चयन गलत है।")
        );
        return;
      }
    } else {
      if (
        newStatus === "not_provided" ||
        (
          newStatus === "verified" &&
          !["regular", "composition"].includes(newType)
        ) ||
        (
          newStatus !== "verified" &&
          newType !== "unknown"
        )
      ) {
        setMessage(
          t("Invalid GST selection.", "GST चयन गलत है।")
        );
        return;
      }
    }

    let confirmation: string;

    if (newStatus === "verified") {
      confirmation = t(
        `Have you verified the GSTIN, business identity, active registration, state and taxpayer type (${typeLabel(newType)}) on the official GST portal?`,
        `क्या आपने सरकारी GST पोर्टल पर GSTIN, व्यवसाय की पहचान, सक्रिय रजिस्ट्रेशन, राज्य और GST प्रकार (${typeLabel(newType)}) की जांच कर ली है?`
      );
    } else if (newType === "unregistered") {
      confirmation = t(
        "Have you checked that this seller is unregistered? This classification does not establish eligibility to sell through an e-commerce marketplace.",
        "क्या आपने जांच कर ली है कि यह सेलर GST में अपंजीकृत है? इससे ऑनलाइन मार्केटप्लेस पर बिक्री की कानूनी पात्रता स्वतः प्रमाणित नहीं होती।"
      );
    } else {
      confirmation = t(
        `Confirm GST status: ${statusLabel(newStatus)}, type: ${typeLabel(newType)}?`,
        `GST स्थिति: ${statusLabel(newStatus)}, प्रकार: ${typeLabel(newType)} की पुष्टि करें?`
      );
    }

    if (!window.confirm(confirmation)) return;

    actionLock.current = true;
    setBusy(true);
    setMessage("");

    let saved = false;

    try {
      const { data, error } = await db.rpc(
        "admin_verify_seller_gst_v2",
        {
          p_seller_id: seller.id,
          p_new_status: newStatus,
          p_registration_type: newType,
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
        data.changed === false
          ? t(
              "No changes required.",
              "कोई बदलाव आवश्यक नहीं है।"
            )
          : t(
              "GST details updated successfully.",
              "GST विवरण सफलतापूर्वक अपडेट हो गया।"
            )
      );

    } catch {
      setMessage(
        saved
          ? t(
              "Update saved. Please refresh the page.",
              "अपडेट सेव हो गया। कृपया पेज रिफ्रेश करें।"
            )
          : t(
              "GST update failed. Check GSTIN, state and registration type.",
              "GST अपडेट असफल रहा। GSTIN, राज्य और रजिस्ट्रेशन प्रकार जांचें।"
            )
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  const filteredSellers = sellers.filter(seller => {
    const matchesStatus =
      filter === "all" ||
      seller.gst_verification_status === filter;

    const matchesType =
      typeFilter === "all" ||
      seller.gst_registration_type === typeFilter;

    const text = [
      seller.business_name,
      seller.owner_name,
      seller.gst,
      seller.city,
      seller.state,
    ].join(" ").toLowerCase();

    return (
      matchesStatus &&
      matchesType &&
      text.includes(search.trim().toLowerCase())
    );
  });

  const filteredHistory = selectedSeller
    ? history.filter(
        item => item.seller_id === selectedSeller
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

  const inputStyle = {
    padding: 12,
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    maxWidth: "100%",
  };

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
        <h2>{t("Access denied", "प्रवेश की अनुमति नहीं है")}</h2>

        <Link href="/admin/login">
          {t("Admin Login", "एडमिन लॉगिन")}
        </Link>
      </main>
    );
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f1f5f9",
      color: "#0f172a",
      padding: 16,
    }}>

      <div style={{ maxWidth: 1100, margin: "auto" }}>

        <header style={cardStyle}>

          <h2>DRONA SAJIVANI</h2>

          <h1>
            {t(
              "GST Verification Management V2",
              "GST सत्यापन प्रबंधन V2"
            )}
          </h1>

          <div style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
          }}>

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
              {t("Official GST Portal ↗", "सरकारी GST पोर्टल ↗")}
            </a>

          </div>

          <p style={{ color: "#b45309" }}>
            {t(
              "Manual verification only. Check the official GST portal before verification.",
              "यह मैनुअल सत्यापन है। सत्यापन से पहले सरकारी GST पोर्टल पर जांच करें।"
            )}
          </p>

          <p style={{ color: "#475569" }}>
            {t(
              "GST classification does not activate tax collection or establish seller eligibility.",
              "GST वर्गीकरण से टैक्स वसूली या सेलर की कानूनी पात्रता स्वतः सक्रिय नहीं होती।"
            )}
          </p>

        </header>

        {message && (
          <div style={cardStyle} role="status">
            {message}
          </div>
        )}

        {!dataReady && (
          <div style={cardStyle}>
            {t(
              "Data unavailable. Please refresh.",
              "डेटा उपलब्ध नहीं है। कृपया रिफ्रेश करें।"
            )}
          </div>
        )}

        {dataReady && (
          <>

            <h2>
              {t("GST Status Summary", "GST स्थिति सारांश")}
            </h2>

            <section style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(140px,1fr))",
              gap: 10,
            }}>

              <div style={cardStyle}>
                <div>{t("Total Sellers", "कुल सेलर")}</div>
                <strong style={{ fontSize: 28 }}>
                  {sellers.length}
                </strong>
              </div>

              {gstStatuses.map(status => (
                <div key={status} style={cardStyle}>
                  <div>{statusLabel(status)}</div>

                  <strong style={{
                    fontSize: 28,
                    color: statusColor(status),
                  }}>
                    {sellers.filter(
                      s => s.gst_verification_status === status
                    ).length}
                  </strong>
                </div>
              ))}

            </section>

            <h2>
              {t("Registration Type Summary", "GST रजिस्ट्रेशन प्रकार सारांश")}
            </h2>

            <section style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(140px,1fr))",
              gap: 10,
            }}>

              {gstTypes.map(type => (
                <div key={type} style={cardStyle}>

                  <div>{typeLabel(type)}</div>

                  <strong style={{ fontSize: 28 }}>
                    {sellers.filter(
                      s => s.gst_registration_type === type
                    ).length}
                  </strong>

                </div>
              ))}

            </section>

            <section style={cardStyle}>

              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t(
                  "Search seller or GSTIN...",
                  "सेलर या GST नंबर खोजें..."
                )}
                style={{
                  ...inputStyle,
                  width: "100%",
                  boxSizing: "border-box",
                  marginBottom: 12,
                }}
              />

              <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
              }}>

                <select
                  aria-label={t("GST Status", "GST स्थिति")}
                  value={filter}
                  onChange={e =>
                    setFilter(e.target.value as "all" | GstStatus)
                  }
                  style={inputStyle}
                >
                  <option value="all">
                    {t("All GST Statuses", "सभी GST स्थितियां")}
                  </option>

                  {gstStatuses.map(status => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={t("GST Type", "GST प्रकार")}
                  value={typeFilter}
                  onChange={e =>
                    setTypeFilter(e.target.value as "all" | GstType)
                  }
                  style={inputStyle}
                >
                  <option value="all">
                    {t("All Registration Types", "सभी रजिस्ट्रेशन प्रकार")}
                  </option>

                  {gstTypes.map(type => (
                    <option key={type} value={type}>
                      {typeLabel(type)}
                    </option>
                  ))}
                </select>

                <button
                  style={{
                    ...buttonStyle,
                    background: "#475569",
                  }}
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                    setTypeFilter("all");
                  }}
                >
                  {t("Reset Filters", "फिल्टर रीसेट करें")}
                </button>

              </div>

              <p>
                {t("Matching Sellers", "मिलने वाले सेलर")}:
                {" "}{filteredSellers.length}
              </p>

            </section>

            <h2>
              {t("Seller GST Records", "सेलर GST रिकॉर्ड")}
            </h2>

            {filteredSellers.length === 0 && (
              <div style={cardStyle}>
                {t("No sellers found.", "कोई सेलर नहीं मिला।")}
              </div>
            )}

            {filteredSellers.map(seller => {
              const hasGstin = Boolean(seller.gst?.trim());

              const selectedType =
                selectedTypes[seller.id] || "unknown";

              return (
                <article key={seller.id} style={cardStyle}>

                  <h3>{seller.business_name || "—"}</h3>

                  <p>
                    {t("Owner", "मालिक")}:
                    {" "}{seller.owner_name || "—"}
                  </p>

                  <p>
                    {t("Location", "स्थान")}:
                    {" "}
                    {[seller.city, seller.state]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </p>

                  <p>
                    {t("Seller Status", "सेलर स्थिति")}:
                    {" "}{statusLabel(seller.status)}
                  </p>

                  <p>
                    GSTIN: <strong>{seller.gst || "—"}</strong>
                  </p>

                  <p>
                    {t("GST Status", "GST स्थिति")}:
                    {" "}
                    <strong style={{
                      color: statusColor(
                        seller.gst_verification_status
                      ),
                    }}>
                      {statusLabel(
                        seller.gst_verification_status
                      )}
                    </strong>
                  </p>

                  <p>
                    {t("Registration Type", "रजिस्ट्रेशन प्रकार")}:
                    {" "}
                    <strong>
                      {typeLabel(seller.gst_registration_type)}
                    </strong>
                  </p>

                  <p>
                    {t("Verified At", "सत्यापन तारीख")}:
                    {" "}{formatDate(seller.gst_verified_at)}
                  </p>

                  <div style={{
                    background: "#f8fafc",
                    padding: 12,
                    borderRadius: 8,
                    marginBottom: 12,
                  }}>

                    <label>
                      {t(
                        "Select Registration Type",
                        "रजिस्ट्रेशन प्रकार चुनें"
                      )}

                      <select
                        disabled={busy}
                        value={selectedType}
                        onChange={e =>
                          setSelectedTypes(old => ({
                            ...old,
                            [seller.id]: e.target.value as GstType,
                          }))
                        }
                        style={{
                          ...inputStyle,
                          display: "block",
                          marginTop: 8,
                          marginBottom: 12,
                          width: "100%",
                          boxSizing: "border-box",
                        }}
                      >
                        <option value="unknown">
                          {typeLabel("unknown")}
                        </option>

                        {hasGstin ? (
                          <>
                            <option value="regular">
                              {typeLabel("regular")}
                            </option>

                            <option value="composition">
                              {typeLabel("composition")}
                            </option>
                          </>
                        ) : (
                          <option value="unregistered">
                            {typeLabel("unregistered")}
                          </option>
                        )}
                      </select>
                    </label>

                    {hasGstin ? (
                      <div style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                      }}>

                        <button
                          disabled={
                            busy ||
                            !["regular", "composition"].includes(
                              selectedType
                            ) ||
                            (
                              seller.gst_verification_status === "verified" &&
                              seller.gst_registration_type === selectedType
                            )
                          }
                          style={{
                            ...buttonStyle,
                            background: "#15803d",
                          }}
                          onClick={() =>
                            void updateGST(
                              seller,
                              "verified",
                              selectedType
                            )
                          }
                        >
                          ✓ {t("Verify GST", "GST सत्यापित करें")}
                        </button>

                        {(
                          ["rejected", "inactive", "pending"] as GstStatus[]
                        ).map(status => (
                          <button
                            key={status}
                            disabled={
                              busy ||
                              (
                                seller.gst_verification_status === status &&
                                seller.gst_registration_type === "unknown"
                              )
                            }
                            style={{
                              ...buttonStyle,
                              background: statusColor(status),
                            }}
                            onClick={() =>
                              void updateGST(
                                seller,
                                status,
                                "unknown"
                              )
                            }
                          >
                            {statusLabel(status)}
                          </button>
                        ))}

                      </div>
                    ) : (
                      <>

                        <p style={{ color: "#64748b" }}>
                          {t(
                            "No GSTIN provided. Select Unregistered only after checking the seller's registration position.",
                            "GST नंबर नहीं दिया गया है। सेलर की रजिस्ट्रेशन स्थिति जांचने के बाद ही अपंजीकृत चुनें।"
                          )}
                        </p>

                        <button
                          disabled={
                            busy ||
                            !["unknown", "unregistered"].includes(
                              selectedType
                            ) ||
                            (
                              seller.gst_verification_status === "not_provided" &&
                              seller.gst_registration_type === selectedType
                            )
                          }
                          style={{
                            ...buttonStyle,
                            background: "#2563eb",
                          }}
                          onClick={() =>
                            void updateGST(
                              seller,
                              "not_provided",
                              selectedType
                            )
                          }
                        >
                          {t(
                            "Save Registration Type",
                            "रजिस्ट्रेशन प्रकार सेव करें"
                          )}
                        </button>

                      </>
                    )}

                  </div>

                  <button
                    style={{
                      ...buttonStyle,
                      background: "#334155",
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
              );
            })}

            <section id="gst-history" style={cardStyle}>

              <h2>
                {t(
                  "GST Verification History",
                  "GST सत्यापन हिस्ट्री"
                )}
              </h2>

              <p>
                {t(
                  "Latest 100 audit records across all sellers",
                  "सभी सेलर्स के नवीनतम 100 ऑडिट रिकॉर्ड"
                )}
              </p>

              {selectedSeller && (
                <>

                  <p>
                    {t("Selected Seller", "चयनित सेलर")}:
                    {" "}
                    {sellers.find(
                      s => s.id === selectedSeller
                    )?.business_name || selectedSeller}
                  </p>

                  <button
                    style={{
                      ...buttonStyle,
                      background: "#334155",
                    }}
                    onClick={() => setSelectedSeller(null)}
                  >
                    {t("Show All History", "सभी हिस्ट्री देखें")}
                  </button>

                </>
              )}

              {filteredHistory.length === 0 && (
                <p>
                  {t(
                    "No matching records in the latest audit history.",
                    "नवीनतम ऑडिट हिस्ट्री में कोई संबंधित रिकॉर्ड नहीं मिला।"
                  )}
                </p>
              )}

              {filteredHistory.map(item => (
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
                      s => s.id === item.seller_id
                    )?.business_name || item.seller_id}
                  </strong>

                  <p>GSTIN: {item.gstin || "—"}</p>

                  <p>
                    {t("GST Status", "GST स्थिति")}:
                    {" "}
                    {statusLabel(item.old_status)}
                    {" → "}
                    {statusLabel(item.new_status)}
                  </p>

                  <p>
                    {t("Registration Type", "रजिस्ट्रेशन प्रकार")}:
                    {" "}
                    {typeLabel(item.old_registration_type)}
                    {" → "}
                    {typeLabel(item.new_registration_type)}
                  </p>

                  <p>Admin ID: {item.admin_id}</p>

                  <p>{formatDate(item.created_at)}</p>

                </div>
              ))}

            </section>

          </>
        )}

        <footer style={{
          textAlign: "center",
          padding: 20,
          color: "#64748b",
        }}>
          DRONA SAJIVANI — Admin GST Management V2
        </footer>

      </div>

    </main>
  );
    }
