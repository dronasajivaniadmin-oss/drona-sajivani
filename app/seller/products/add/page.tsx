"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export default function AddProduct() {
  const [language, setLanguage] = useState<"HI" | "EN">("HI");
  const [message, setMessage] = useState("");

  const hi = language === "HI";
  const t = (en: string, hindi: string) => hi ? hindi : en;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage(
      t(
        "Demo form completed. Product is not saved yet.",
        "फॉर्म पूरा हो गया है। प्रोडक्ट अभी डेटाबेस में सेव नहीं हुआ है।"
      )
    );
  }

  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "8px",
    boxSizing: "border-box" as const,
    fontSize: "16px",
    marginBottom: "15px",
  };

  return (
    <main style={{
      background: "#f0fdf4",
      minHeight: "100vh",
      padding: "20px",
      color: "#14532d",
    }}>

      <div style={{
        maxWidth: "750px",
        margin: "auto",
        background: "white",
        padding: "25px",
        borderRadius: "15px",
      }}>

        <h1>DRONA SAJIVANI</h1>

        <button
          type="button"
          onClick={() => setLanguage(hi ? "EN" : "HI")}
          style={{
            background: "#15803d",
            color: "white",
            padding: "10px 20px",
            border: "none",
            borderRadius: "8px",
          }}
        >
          {hi ? "English" : "हिंदी"}
        </button>

        <h2>{t("Add New Product", "नया प्रोडक्ट जोड़ें")}</h2>

        <form onSubmit={submit}>

          <label>{t("Product Name", "उत्पाद का नाम")}</label>
          <input
            name="productName"
            required
            style={inputStyle}
          />

          <label>{t("Category", "श्रेणी")}</label>
          <select name="category" required style={inputStyle}>
            <option value="">
              {t("Select Category", "श्रेणी चुनें")}
            </option>
            <option>Fashion</option>
            <option>Electronics</option>
            <option>Grocery</option>
            <option>Home & Kitchen</option>
            <option>Beauty</option>
            <option>Agriculture</option>
            <option>Industrial</option>
            <option>Machinery</option>
            <option>Bathroom Cleaning</option>
            <option>Car Wash Shampoo</option>
            <option>Other</option>
          </select>

          <label>{t("Brand Name", "ब्रांड का नाम")}</label>
          <input name="brand" required style={inputStyle} />

          <label>{t("Product Photo", "उत्पाद की फोटो")}</label>
          <input
            name="photo"
            type="file"
            accept="image/*"
            style={inputStyle}
          />

          <label>{t("Description", "उत्पाद का विवरण")}</label>
          <textarea
            name="description"
            required
            rows={4}
            style={inputStyle}
          />

          <label>MRP (₹)</label>
          <input
            name="mrp"
            type="number"
            min="0"
            step="0.01"
            required
            style={inputStyle}
          />

          <label>{t("Retail Price", "खुदरा मूल्य")} (₹)</label>
          <input
            name="retailPrice"
            type="number"
            min="0"
            step="0.01"
            required
            style={inputStyle}
          />

          <label>{t("Wholesale Price", "थोक मूल्य")} (₹)</label>
          <input
            name="wholesalePrice"
            type="number"
            min="0"
            step="0.01"
            required
            style={inputStyle}
          />

          <label>{t("Minimum Order Quantity", "न्यूनतम ऑर्डर मात्रा")}</label>
          <input
            name="moq"
            type="number"
            min="1"
            required
            style={inputStyle}
          />

          <label>{t("Available Stock", "उपलब्ध स्टॉक")}</label>
          <input
            name="stock"
            type="number"
            min="0"
            required
            style={inputStyle}
          />

          <label>{t("GST Rate", "जीएसटी दर")} (%)</label>
          <input
            name="gst"
            type="number"
            min="0"
            max="100"
            step="0.01"
            required
            style={inputStyle}
          />

          <button
            type="submit"
            style={{
              width: "100%",
              padding: "15px",
              background: "#15803d",
              color: "white",
              border: "none",
              borderRadius: "10px",
              fontSize: "18px",
              fontWeight: "bold",
            }}
          >
            {t("Submit Product", "प्रोडक्ट जमा करें")}
          </button>

        </form>

        {message && <p role="status">{message}</p>}

        <br />

        <Link href="/seller/dashboard">
          {t("Back to Dashboard", "डैशबोर्ड पर वापस जाएं")}
        </Link>

      </div>
    </main>
  );
            }
