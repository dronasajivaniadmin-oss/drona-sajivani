"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../../lib/supabase";

export default function AddProduct() {
  const router = useRouter();

  const [hi, setHi] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const t = (en: string, hindi: string) => hi ? hindi : en;

  useEffect(() => {
    let active = true;

    async function checkLogin() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();

        if (!active) return;

        if (error || !data.user) {
          router.replace("/seller/login");
          return;
        }

        setAuthorized(true);
      } catch {
        if (active) router.replace("/seller/login");
      }
    }

    checkLogin();

    return () => {
      active = false;
    };
  }, [router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading || !authorized) return;

    const form = e.currentTarget;
    const fd = new FormData(form);

    setLoading(true);
    setMessage("");
    setSuccess(false);

    let imagePath = "";
    let productSaved = false;

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        router.replace("/seller/login");
        return;
      }

      const sellerId = data.user.id;

      const text = (name: string) =>
        String(fd.get(name) || "").trim();

      const mrp = Number(fd.get("mrp"));
      const retail = Number(fd.get("retailPrice"));
      const wholesale = Number(fd.get("wholesalePrice"));
      const moq = Number(fd.get("moq"));
      const stock = Number(fd.get("stock"));
      const gst = Number(fd.get("gst"));

      if (
        !text("productName") ||
        !text("category") ||
        !text("brand") ||
        !text("description")
      ) {
        throw new Error("Complete all required fields.");
      }

      if (
        ![mrp, retail, wholesale, moq, stock, gst].every(Number.isFinite) ||
        mrp < 0 ||
        retail < 0 ||
        wholesale < 0 ||
        retail > mrp ||
        wholesale > retail ||
        !Number.isInteger(moq) ||
        moq < 1 ||
        !Number.isInteger(stock) ||
        stock < 0 ||
        gst < 0 ||
        gst > 100
      ) {
        throw new Error("Check prices, MOQ, stock and GST.");
      }

      const photo = fd.get("photo");

      if (!(photo instanceof File) || photo.size === 0) {
        throw new Error("Select a product photo.");
      }

      if (photo.size > 5 * 1024 * 1024) {
        throw new Error("Maximum photo size is 5 MB.");
      }

      const extensions: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      };

      const ext = extensions[photo.type];

      if (!ext) {
        throw new Error("Only JPG, PNG and WEBP allowed.");
      }

      const path = `${sellerId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, photo, {
          contentType: photo.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      imagePath = path;

      const { error: insertError } = await supabase
        .from("products")
        .insert({
          seller_id: sellerId,
          product_name: text("productName"),
          category: text("category"),
          brand: text("brand"),
          description: text("description"),
          image_url: imagePath,
          mrp: mrp,
          retail_price: retail,
          wholesale_price: wholesale,
          moq: moq,
          stock: stock,
          gst_rate: gst,
          currency: "INR",
        });

      if (insertError) throw insertError;

      productSaved = true;
      setSuccess(true);

      setMessage(
        t(
          "Product saved. Waiting for admin approval.",
          "प्रोडक्ट सेव हो गया है। एडमिन की मंजूरी का इंतजार है।"
        )
      );

      form.reset();

    } catch (error) {
      if (imagePath && !productSaved) {
        try {
          const supabase = createClient();

          await supabase.storage
            .from("product-images")
            .remove([imagePath]);
        } catch {
          // Cleanup failed.
        }
      }

      const detail =
        typeof error === "object" &&
        error !== null &&
        "message" in error
          ? String(error.message)
          : "Unknown error";

      setMessage(
        t(
          "Product could not be saved: ",
          "प्रोडक्ट सेव नहीं हुआ: "
        ) + detail
      );

    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "8px",
    boxSizing: "border-box" as const,
    marginBottom: "15px",
    fontSize: "16px",
  };

  const buttonStyle = {
    background: "#15803d",
    color: "white",
    padding: "12px 20px",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    cursor: "pointer",
  };

  const categories = [
    "Fashion",
    "Electronics",
    "Grocery",
    "Home & Kitchen",
    "Beauty",
    "Agriculture",
    "Industrial",
    "Machinery",
    "Bathroom Cleaning",
    "Car Wash Shampoo",
    "Other",
  ];

  const prices = [
    { name: "mrp", label: "MRP (₹)" },
    {
      name: "retailPrice",
      label: t("Retail Price (₹)", "खुदरा मूल्य (₹)"),
    },
    {
      name: "wholesalePrice",
      label: t("Wholesale Price (₹)", "थोक मूल्य (₹)"),
    },
  ];

  if (!authorized) {
    return (
      <main style={{ padding: 40, textAlign: "center" }}>
        <h2>DRONA SAJIVANI</h2>
        <p>लॉगिन सेशन की जाँच हो रही है...</p>
      </main>
    );
  }

  return (
    <main style={{
      background: "#f0fdf4",
      minHeight: "100vh",
      padding: 20,
      color: "#14532d",
    }}>
      <div style={{
        maxWidth: 750,
        margin: "auto",
        background: "white",
        padding: 25,
        borderRadius: 15,
      }}>

        <h1>DRONA SAJIVANI</h1>

        <button
          type="button"
          style={buttonStyle}
          onClick={() => setHi(!hi)}
        >
          {hi ? "English" : "हिंदी"}
        </button>

        <h2>
          {t("Add New Product", "नया प्रोडक्ट जोड़ें")}
        </h2>

        <form onSubmit={submit}>

          <fieldset
            disabled={loading}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >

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

              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <label>{t("Brand", "ब्रांड का नाम")}</label>
            <input name="brand" required style={inputStyle} />

            <label>{t("Product Photo", "प्रोडक्ट की फोटो")}</label>
            <input
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              style={inputStyle}
            />

            <p>JPG, PNG, WEBP — Max 5 MB</p>

            <label>{t("Description", "उत्पाद का विवरण")}</label>
            <textarea
              name="description"
              rows={4}
              required
              style={inputStyle}
            />

            {prices.map((price) => (
              <div key={price.name}>
                <label>{price.label}</label>
                <input
                  name={price.name}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  style={inputStyle}
                />
              </div>
            ))}

            <label>{t("Minimum Order Quantity", "न्यूनतम ऑर्डर मात्रा")}</label>
            <input
              name="moq"
              type="number"
              min="1"
              step="1"
              required
              style={inputStyle}
            />

            <label>{t("Available Stock", "उपलब्ध स्टॉक")}</label>
            <input
              name="stock"
              type="number"
              min="0"
              step="1"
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
              disabled={loading}
              style={{ ...buttonStyle, width: "100%" }}
            >
              {loading
                ? t("Saving...", "सेव हो रहा है...")
                : t("Submit Product", "प्रोडक्ट जमा करें")}
            </button>

          </fieldset>
        </form>

        {message && (
          <p
            role="status"
            style={{
              padding: 15,
              borderRadius: 8,
              background: success ? "#dcfce7" : "#fee2e2",
              color: success ? "#166534" : "#991b1b",
            }}
          >
            {message}
          </p>
        )}

        <br />

        <Link href="/seller/dashboard">
          {t("Back to Dashboard", "डैशबोर्ड पर वापस जाएं")}
        </Link>

      </div>
    </main>
  );
    }
