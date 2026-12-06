"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type Seller = {
  business_name: string;
  owner_name: string;
  mobile: string;
  email: string;
  business_type: string;
  city: string;
  state: string;
  country: string;
  selling_type: string;
  status: string;
};

export default function SellerDashboard() {
  const router = useRouter();

  const [hi, setHi] = useState(true);
  const [email, setEmail] = useState("");
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    async function loadDashboard() {
      try {
        const supabase = createClient();

        const { data, error } =
          await supabase.auth.getUser();

        if (error || !data.user) {
          router.replace("/seller/login");
          return;
        }

        setEmail(data.user.email || "");

        const { data: registration, error: sellerError } =
          await supabase
            .from("seller_registration")
            .select(
              "business_name,owner_name,mobile,email,business_type,city,state,country,selling_type,status"
            )
            .eq("user_id", data.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (sellerError) {
          console.error(
            "Seller dashboard error:",
            sellerError.code
          );

          setLoadError(true);
          return;
        }

        setSeller(registration);

      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [router]);

  async function logout() {
    try {
      const supabase = createClient();

      const { error } =
        await supabase.auth.signOut();

      if (error) throw error;

      router.replace("/seller/login");

    } catch {
      setMessage(
        t(
          "Logout failed. Try again.",
          "लॉगआउट नहीं हुआ। फिर प्रयास करें।"
        )
      );
    }
  }

  const approved = seller?.status === "approved";

  const buttonStyle = {
    background: "#15803d",
    color: "white",
    border: "none",
    borderRadius: 8,
    padding: "12px 18px",
    cursor: "pointer",
    textDecoration: "none",
    display: "inline-block",
    fontWeight: "bold" as const,
  };

  const cardStyle = {
    background: "white",
    padding: 22,
    borderRadius: 15,
    border: "1px solid #bbf7d0",
    boxShadow: "0 3px 10px #00000010",
    overflowWrap: "anywhere" as const,
  };

  function approvalText() {
    if (loadError) {
      return t(
        "Status unavailable",
        "स्थिति उपलब्ध नहीं है"
      );
    }

    if (!seller) {
      return t(
        "Registration not found",
        "रजिस्ट्रेशन नहीं मिला"
      );
    }

    switch (seller.status) {
      case "approved":
        return t(
          "Approved",
          "व्यवसाय स्वीकृत है"
        );

      case "pending":
        return t(
          "Waiting for admin approval",
          "एडमिन की मंजूरी का इंतजार है"
        );

      case "rejected":
        return t(
          "Registration rejected",
          "रजिस्ट्रेशन अस्वीकृत है"
        );

      default:
        return t(
          "Unknown status",
          "स्थिति अज्ञात है"
        );
    }
  }

  const statusColor = approved
    ? "#15803d"
    : seller?.status === "rejected"
    ? "#b91c1c"
    : "#92400e";

  const statusBackground = approved
    ? "#dcfce7"
    : seller?.status === "rejected"
    ? "#fee2e2"
    : "#fef3c7";

  const sections = [
    {
      icon: "🛒",
      title: t("Orders", "ऑर्डर"),
      description: t(
        "Manage retail and wholesale orders",
        "खुदरा और थोक ऑर्डर देखें"
      ),
    },
    {
      icon: "📊",
      title: t("Sales Report", "बिक्री रिपोर्ट"),
      description: t(
        "View business sales reports",
        "बिजनेस की बिक्री रिपोर्ट देखें"
      ),
    },
    {
      icon: "💰",
      title: t("Payments", "भुगतान"),
      description: t(
        "Manage payments and settlements",
        "भुगतान और सेटलमेंट देखें"
      ),
    },
  ];

  if (loading) {
    return (
      <main style={{
        padding: 40,
        textAlign: "center",
        color: "#14532d",
      }}>
        <h2>DRONA SAJIVANI</h2>
        <p>
          {t(
            "Loading Seller Dashboard...",
            "सेलर डैशबोर्ड खुल रहा है..."
          )}
        </p>
      </main>
    );
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f0fdf4",
      padding: 20,
      color: "#14532d",
    }}>

      <div style={{
        maxWidth: 1200,
        margin: "auto",
      }}>

        <header style={{
          background: "#14532d",
          color: "white",
          padding: 25,
          borderRadius: 15,
          overflowWrap: "anywhere",
        }}>

          <h1>DRONA SAJIVANI</h1>

          <p>Global Retail & Wholesale Marketplace</p>

          <h2>
            {t("Seller Dashboard", "सेलर डैशबोर्ड")}
          </h2>

          <p>{email}</p>

          <button
            style={buttonStyle}
            onClick={() => setHi(!hi)}
          >
            {hi ? "English" : "हिंदी"}
          </button>

          {" "}

          <button
            onClick={logout}
            style={{
              ...buttonStyle,
              background: "#b91c1c",
            }}
          >
            {t("Logout", "लॉगआउट")}
          </button>

        </header>

        {message && (
          <p style={{ color: "red" }}>
            {message}
          </p>
        )}

        {loadError && (
          <div style={{
            ...cardStyle,
            marginTop: 20,
            color: "#b91c1c",
          }}>
            <p>
              {t(
                "Unable to load registration.",
                "रजिस्ट्रेशन की जानकारी नहीं मिल सकी।"
              )}
            </p>

            <button
              style={buttonStyle}
              onClick={() => window.location.reload()}
            >
              {t("Try Again", "दोबारा प्रयास करें")}
            </button>
          </div>
        )}

        <h2>
          {t("Welcome", "स्वागत है")}
          {" "}
          {seller?.owner_name ||
            t("Seller", "सेलर")}
        </h2>

        <div style={{
          background: statusBackground,
          color: statusColor,
          padding: 20,
          borderRadius: 12,
          marginBottom: 20,
          fontWeight: "bold",
        }}>
          🛡️ {approvalText()}
        </div>

        {!seller && !loadError && (
          <div style={{
            ...cardStyle,
            marginBottom: 20,
          }}>

            <p>
              {t(
                "Please complete seller registration.",
                "कृपया सेलर रजिस्ट्रेशन पूरा करें।"
              )}
            </p>

            <Link
              href="/seller/register"
              style={buttonStyle}
            >
              {t("Register Now", "रजिस्टर करें")}
            </Link>

          </div>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
          gap: 18,
        }}>

          <div style={cardStyle}>

            <div style={{ fontSize: 35 }}>👤</div>

            <h3>
              {t("Seller Profile", "सेलर प्रोफाइल")}
            </h3>

            <p>
              <strong>{t("Name", "नाम")}:</strong>
              {" "}{seller?.owner_name || "-"}
            </p>

            <p>
              <strong>{t("Mobile", "मोबाइल")}:</strong>
              {" "}{seller?.mobile || "-"}
            </p>

            <p>
              <strong>{t("Email", "ईमेल")}:</strong>
              {" "}{email}
            </p>

          </div>

          <div style={cardStyle}>

            <div style={{ fontSize: 35 }}>🏢</div>

            <h3>
              {t("Business Status", "बिजनेस स्थिति")}
            </h3>

            <p>
              <strong>
                {t("Business Name", "व्यवसाय का नाम")}:
              </strong>
              {" "}{seller?.business_name || "-"}
            </p>

            <p>
              <strong>
                {t("Business Type", "व्यवसाय का प्रकार")}:
              </strong>
              {" "}{seller?.business_type || "-"}
            </p>

            <p>
              <strong>
                {t("Selling Type", "बिक्री का प्रकार")}:
              </strong>
              {" "}{seller?.selling_type || "-"}
            </p>

            <p>
              {seller
                ? [
                    seller.city,
                    seller.state,
                    seller.country,
                  ].filter(Boolean).join(", ")
                : "-"}
            </p>

          </div>

          <div style={cardStyle}>

            <div style={{ fontSize: 35 }}>🛡️</div>

            <h3>
              {t("Admin Approval", "एडमिन की मंजूरी")}
            </h3>

            <p style={{
              color: statusColor,
              fontWeight: "bold",
            }}>
              {approvalText()}
            </p>

            <button
              style={buttonStyle}
              onClick={() => window.location.reload()}
            >
              {t("Refresh Status", "स्थिति अपडेट करें")}
            </button>

          </div>

          <div style={cardStyle}>

            <div style={{ fontSize: 35 }}>➕</div>

            <h3>
              {t("Add Product", "नया उत्पाद जोड़ें")}
            </h3>

            <p>
              {t(
                "Upload products, photos and prices",
                "उत्पाद, फोटो और कीमत जोड़ें"
              )}
            </p>

            {approved ? (
              <Link
                href="/seller/products/add"
                style={buttonStyle}
              >
                {t("Open", "खोलें")}
              </Link>
            ) : (
              <span style={{
                color: "#92400e",
                background: "#fef3c7",
                padding: "10px 15px",
                borderRadius: 8,
                display: "inline-block",
              }}>
                🔒 {t(
                  "Admin approval required",
                  "एडमिन की मंजूरी आवश्यक है"
                )}
              </span>
            )}

          </div>

          <div style={cardStyle}>

            <div style={{ fontSize: 35 }}>📦</div>

            <h3>
              {t("My Products", "मेरे उत्पाद")}
            </h3>

            <p>
              {t(
                "View products, stock and approval status",
                "उत्पाद, स्टॉक और मंजूरी की स्थिति देखें"
              )}
            </p>

            <Link
              href="/seller/products"
              style={buttonStyle}
            >
              {t("Open", "खोलें")}
            </Link>

          </div>

          {sections.map((section, index) => (
            <div key={index} style={cardStyle}>

              <div style={{ fontSize: 35 }}>
                {section.icon}
              </div>

              <h3>{section.title}</h3>

              <p>{section.description}</p>

              <span style={{
                display: "inline-block",
                background: "#fef3c7",
                color: "#92400e",
                padding: "10px 15px",
                borderRadius: 8,
              }}>
                {t("Coming Soon", "जल्द उपलब्ध होगा")}
              </span>

            </div>
          ))}

        </div>

        <br />

        <Link href="/" style={buttonStyle}>
          {t(
            "Back to Marketplace",
            "मार्केटप्लेस पर वापस जाएं"
          )}
        </Link>

        <footer style={{
          textAlign: "center",
          marginTop: 30,
          padding: 15,
        }}>
          © DRONA SAJIVANI
        </footer>

      </div>
    </main>
  );
}
