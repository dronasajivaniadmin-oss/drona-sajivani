"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";

type SellerForm = {
  businessName: string;
  ownerName: string;
  mobile: string;
  email: string;
  businessType: string;
  gst: string;
  address: string;
  city: string;
  state: string;
  country: string;
  sellingType: string;
};

const initialForm: SellerForm = {
  businessName: "",
  ownerName: "",
  mobile: "",
  email: "",
  businessType: "",
  gst: "",
  address: "",
  city: "",
  state: "",
  country: "India",
  sellingType: "Both",
};

export default function SellerRegistration() {
  const [language, setLanguage] = useState<"HI" | "EN">("HI");
  const [form, setForm] = useState<SellerForm>(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  
const [checkingAuth, setCheckingAuth] = useState(true);
const [loggedIn, setLoggedIn] = useState(false);
const [verifiedEmail, setVerifiedEmail] = useState("");
  const hindi = language === "HI";
  useEffect(() => {
  async function checkAuth() {
    try {
      const supabase = createClient();

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        setLoggedIn(false);
        return;
      }

      setLoggedIn(true);

      if (user.email && user.email_confirmed_at) {
        setVerifiedEmail(user.email);

        setForm((previous) => ({
          ...previous,
          email: user.email || "",
        }));
      }
    } catch {
      setLoggedIn(false);
    } finally {
      setCheckingAuth(false);
    }
  }

  checkAuth();
}, []);

  function t(en: string, hi: string) {
    return hindi ? hi : en;
  }

  function update(
    e: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

setLoading(true);
setMessage("");
setSuccess(false);

try {
  const supabase = createClient();

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error(
      t(
        "Please login first.",
        "कृपया पहले लॉगिन करें।"
      )
    );
  }

  if (!verifiedEmail) {
    throw new Error(
      t(
        "Email verification required.",
        "ईमेल वेरिफिकेशन जरूरी है।"
      )
    );
  }

  const response = await fetch("/api/seller/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      businessName: form.businessName.trim(),
      ownerName: form.ownerName.trim(),
      mobile: form.mobile.trim(),
      businessType: form.businessType,
      gst: form.gst.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      country: form.country.trim(),
      sellingType: form.sellingType,
    }),
  });

  if (!response.ok) {

    
        const errorData = await response.json().catch(() => null);

if (
  response.status === 400 &&
  errorData?.error === "Invalid GSTIN checksum"
) {
  throw new Error(
    t(
      "Invalid GSTIN checksum. Please check your GST number.",
      "GST नंबर का चेकसम गलत है। कृपया अपना GST नंबर दोबारा जांचें।"
    )
  );
}

if (
  response.status === 400 &&
  errorData?.error === "Invalid GSTIN format"
) {
  throw new Error(
    t(
      "Invalid GSTIN format. Please enter a valid 15-character GSTIN.",
      "GST नंबर का फॉर्मेट गलत है। कृपया सही 15 अक्षरों और अंकों वाला GST नंबर दर्ज करें।"
    )
  );
}

        if (response.status === 409) {
          throw new Error(
            t(
              "Your mobile number or email is already registered.",
              "आपका मोबाइल नंबर या ईमेल पहले से रजिस्टर्ड है।"
            )
          );
        }

        console.error("Seller registration error:", errorData);

        throw new Error(
          t(
            "Registration failed. Please try again.",
            "रजिस्ट्रेशन असफल रहा। कृपया दोबारा प्रयास करें।"
          )
        );
      }

      setSuccess(true);

      setMessage(
  t(
    "Registration successful. Waiting for admin approval.",
    "रजिस्ट्रेशन सफल हुआ। एडमिन की मंजूरी का इंतजार है।"
  )
);

setForm({ ...initialForm, email: verifiedEmail });

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : t(
              "Registration failed.",
              "रजिस्ट्रेशन असफल रहा।"
            )
      );
    } finally {
      setLoading(false);
    }
  }

  const fields: {
    name: keyof SellerForm;
    en: string;
    hi: string;
    required?: boolean;
  }[] = [
    {
      name: "businessName",
      en: "Business Name",
      hi: "व्यवसाय का नाम",
      required: true,
    },
    {
      name: "ownerName",
      en: "Owner Name",
      hi: "मालिक का नाम",
      required: true,
    },
    {
      name: "mobile",
      en: "Mobile Number",
      hi: "मोबाइल नंबर",
      required: true,
    },
    {
      name: "email",
      en: "Email Address",
      hi: "ईमेल पता",
      required: true,
    },
    {
      name: "gst",
      en: "GST Number (Optional)",
      hi: "GST नंबर (वैकल्पिक)",
    },
    {
      name: "address",
      en: "Business Address",
      hi: "व्यवसाय का पता",
      required: true,
    },
    {
      name: "city",
      en: "City",
      hi: "शहर",
      required: true,
    },
    {
      name: "state",
      en: "State",
      hi: "राज्य",
      required: true,
    },
    {
      name: "country",
      en: "Country",
      hi: "देश",
      required: true,
    },
  ];

  return (
    <main
      style={{
        maxWidth: "700px",
        margin: "40px auto",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <Link href="/">
          {t("Back to Home", "होम पेज पर जाएँ")}
        </Link>

        <button
          type="button"
          onClick={() =>
            setLanguage(language === "HI" ? "EN" : "HI")
          }
          style={{
            padding: "10px",
            cursor: "pointer",
          }}
        >
          {language === "HI" ? "English" : "हिंदी"}
        </button>
      </div>

      <h1
        style={{
          textAlign: "center",
          marginTop: "30px",
        }}
      >
        DRONA SAJIVANI
      </h1>

      <h2 style={{ textAlign: "center" }}>
        {t("Seller Registration", "सेलर रजिस्ट्रेशन")}
      </h2>

      <p style={{ textAlign: "center" }}>
        {t(
          "Register your business to sell products online.",
          "ऑनलाइन सामान बेचने के लिए अपना व्यवसाय रजिस्टर करें।"
        )}
      </p>

      {checkingAuth ? (
  <p>{t("Checking login...", "लॉगिन की जाँच हो रही है...")}</p>
) : !loggedIn ? (
  <div style={{ padding: "15px", background: "#fef3c7" }}>
    <p>
      {t(
        "Please login or create a seller account first.",
        "कृपया पहले लॉगिन करें या सेलर अकाउंट बनाएँ।"
      )}
    </p>
    <Link href="/seller/login">
      {t("Seller Login / Signup", "सेलर लॉगिन / साइनअप")}
    </Link>
  </div>
) : !verifiedEmail ? (
  <p style={{ color: "red" }}>
    {t(
      "Please verify your email address.",
      "कृपया अपना ईमेल वेरिफाई करें।"
    )}
  </p>
) : (
  <p style={{ color: "green" }}>
    {t("Verified Email:", "सत्यापित ईमेल:")} {verifiedEmail}
  </p>
)}
      <form onSubmit={submit}>
        {fields.map((field) => (
          <div
            key={field.name}
            style={{ marginBottom: "18px" }}
          >
            <label
              htmlFor={field.name}
              style={{
                display: "block",
                marginBottom: "6px",
                fontWeight: "bold",
              }}
            >
              {t(field.en, field.hi)}
            </label>

            <input
              id={field.name}
              name={field.name}
              type={
                field.name === "email"
                  ? "email"
                  : field.name === "mobile"
                  ? "tel"
                  : "text"
              }
              value={form[field.name]}
              readOnly={field.name === "email"}
              onChange={update}
              required={field.required}
              maxLength={
                field.name === "mobile" ? 15 : undefined
              }
              style={{
                width: "100%",
                padding: "12px",
                border: "1px solid #ccc",
                borderRadius: "6px",
                boxSizing: "border-box",
              }}
            />
          </div>
        ))}

        <div style={{ marginBottom: "18px" }}>
          <label
            htmlFor="businessType"
            style={{
              display: "block",
              marginBottom: "6px",
              fontWeight: "bold",
            }}
          >
            {t("Business Type", "व्यवसाय का प्रकार")}
          </label>

          <select
            id="businessType"
            name="businessType"
            value={form.businessType}
            onChange={update}
            required
            style={{
              width: "100%",
              padding: "12px",
            }}
          >
            <option value="">
              {t("Select Business Type", "व्यवसाय चुनें")}
            </option>

            <option value="Individual">
              {t("Individual", "व्यक्तिगत")}
            </option>

            <option value="Proprietorship">
              {t("Proprietorship", "प्रोपराइटरशिप")}
            </option>

            <option value="Partnership">
              {t("Partnership", "पार्टनरशिप")}
            </option>

            <option value="LLP">LLP</option>

            <option value="Private Limited">
              Private Limited
            </option>

            <option value="Other">
              {t("Other", "अन्य")}
            </option>
          </select>
        </div>

        <div style={{ marginBottom: "20px" }}>
          <label
            htmlFor="sellingType"
            style={{
              display: "block",
              marginBottom: "6px",
              fontWeight: "bold",
            }}
          >
            {t("Selling Type", "बिक्री का प्रकार")}
          </label>

          <select
            id="sellingType"
            name="sellingType"
            value={form.sellingType}
            onChange={update}
            style={{
              width: "100%",
              padding: "12px",
            }}
          >
            <option value="Retail">
              {t("Retail", "रिटेल")}
            </option>

            <option value="Wholesale">
              {t("Wholesale", "होलसेल")}
            </option>

            <option value="Both">
              {t("Both", "दोनों")}
            </option>
          </select>
        </div>

        <button
          type="submit"
        disabled={loading || checkingAuth || !loggedIn || !verifiedEmail || success}
          style={{
            width: "100%",
            padding: "15px",
            backgroundColor: "#166534",
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontSize: "17px",
            cursor: loading ? "wait" : "pointer",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading
            ? t("Submitting...", "जमा हो रहा है...")
            : t("Register as Seller", "सेलर रजिस्टर करें")}
        </button>

        {message && (
          <p
            role="status"
            style={{
              marginTop: "18px",
              padding: "12px",
              borderRadius: "6px",
              backgroundColor: success
                ? "#dcfce7"
                : "#fee2e2",
              color: success ? "#166534" : "#991b1b",
              overflowWrap: "anywhere",
            }}
          >
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
