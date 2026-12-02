"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

export default function SellerDashboard() {
  const router = useRouter();

  const [hi, setHi] = useState(true);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) => hi ? hindi : en;

  useEffect(() => {
    async function checkLogin() {
      try {
        const supabase = createClient();

        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
          router.replace("/seller/login");
          return;
        }

        setEmail(data.user.email || "");
        setLoading(false);

      } catch {
        router.replace("/seller/login");
      }
    }

    checkLogin();
  }, [router]);

  async function logout() {
    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      router.replace("/seller/login");

    } catch {
      setMessage(
        t("Logout failed. Try again.", "लॉगआउट नहीं हुआ। फिर प्रयास करें।")
      );
    }
  }

  const sections = [
    {
      icon: "👤",
      title: t("Seller Profile", "सेलर प्रोफाइल"),
      description: t(
        "Manage your personal information",
        "अपनी व्यक्तिगत जानकारी देखें"
      ),
      href: "",
    },
    {
      icon: "🏢",
      title: t("Business Status", "बिजनेस स्थिति"),
      description: t(
        "View business registration status",
        "बिजनेस रजिस्ट्रेशन की स्थिति देखें"
      ),
      href: "",
    },
    {
      icon: "🛡️",
      title: t("Admin Approval", "एडमिन की मंजूरी"),
      description: t(
        "Check seller approval status",
        "सेलर की मंजूरी की स्थिति देखें"
      ),
      href: "",
    },
    {
      icon: "➕",
      title: t("Add Product", "नया उत्पाद जोड़ें"),
      description: t(
        "Upload products, photos and prices",
        "उत्पाद, फोटो और कीमत जोड़ें"
      ),
      href: "/seller/products/add",
    },
    {
      icon: "📦",
      title: t("My Products", "मेरे उत्पाद"),
      description: t(
        "View products, stock and approval status",
        "उत्पाद, स्टॉक और मंजूरी की स्थिति देखें"
      ),
      href: "/seller/products",
    },
    {
      icon: "🛒",
      title: t("Orders", "ऑर्डर"),
      description: t(
        "Manage retail and wholesale orders",
        "खुदरा और थोक ऑर्डर देखें"
      ),
      href: "",
    },
    {
      icon: "📊",
      title: t("Sales Report", "बिक्री रिपोर्ट"),
      description: t(
        "View business sales reports",
        "बिजनेस की बिक्री रिपोर्ट देखें"
      ),
      href: "",
    },
    {
      icon: "💰",
      title: t("Payments", "भुगतान"),
      description: t(
        "Manage payments and settlements",
        "भुगतान और सेटलमेंट देखें"
      ),
      href: "",
    },
  ];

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

  if (loading) {
    return (
      <main style={{
        padding: 40,
        textAlign: "center",
        color: "#14532d",
      }}>
        <h2>DRONA SAJIVANI</h2>
        <p>Loading Seller Dashboard...</p>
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
          <p style={{ color: "red" }}>{message}</p>
        )}

        <h2>
          {t("Welcome Seller", "सेलर का स्वागत है")}
        </h2>

        <div style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 18,
        }}>

          {sections.map((section, index) => (
            <div
              key={index}
              style={{
                background: "white",
                padding: 22,
                borderRadius: 15,
                border: "1px solid #bbf7d0",
                boxShadow: "0 3px 10px #00000010",
              }}
            >

              <div style={{ fontSize: 35 }}>
                {section.icon}
              </div>

              <h3>{section.title}</h3>

              <p>{section.description}</p>

              {section.href ? (
                <Link
                  href={section.href}
                  style={buttonStyle}
                >
                  {t("Open", "खोलें")}
                </Link>
              ) : (
                <span style={{
                  display: "inline-block",
                  background: "#fef3c7",
                  color: "#92400e",
                  padding: "10px 15px",
                  borderRadius: 8,
                }}>
                  {t("Coming Soon", "जल्द उपलब्ध होगा")}
                </span>
              )}

            </div>
          ))}

        </div>

        <br />

        <Link href="/" style={buttonStyle}>
          {t("Back to Marketplace", "मार्केटप्लेस पर वापस जाएं")}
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
