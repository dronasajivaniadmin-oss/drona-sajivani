"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../../lib/supabase";

type AccessStatus =
  | "checking"
  | "approved"
  | "pending"
  | "rejected"
  | "not_registered"
  | "error";

export default function AddProduct() {
  const router = useRouter();

  const [hi, setHi] = useState(true);

  const [access, setAccess] =
    useState<AccessStatus>("checking");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    let active = true;

    async function checkApproval() {
      try {
        const supabase = createClient();

        const { data, error } =
          await supabase.auth.getUser();

        if (!active) return;

        if (error || !data.user) {
          router.replace("/seller/login");
          return;
        }

        const { data: seller, error: sellerError } =
          await supabase
            .from("seller_registration")
            .select("status")
            .eq("user_id", data.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (!active) return;

        if (sellerError) {
          setAccess("error");
          return;
        }

        if (!seller) {
          setAccess("not_registered");
          return;
        }

        if (seller.status === "approved") {
          setAccess("approved");
        } else if (seller.status === "pending") {
          setAccess("pending");
        } else if (seller.status === "rejected") {
          setAccess("rejected");
        } else {
          setAccess("error");
        }

      } catch {
        if (active) setAccess("error");
      }
    }

    checkApproval();

    return () => {
      active = false;
    };
  }, [router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading || access !== "approved") return;

    const form = e.currentTarget;
    const fd = new FormData(form);

    setLoading(true);
    setMessage("");
    setSuccess(false);

    let imagePath = "";
    let productSaved = false;

    try {
      const supabase = createClient();

      const { data, error } =
        await supabase.auth.getUser();

      if (error || !data.user) {
        router.replace("/seller/login");
        return;
      }

      const sellerId = data.user.id;

      const { data: seller, error: approvalError } =
        await supabase
          .from("seller_registration")
          .select("status")
          .eq("user_id", sellerId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

      if (approvalError) {
        setAccess("error");
        return;
      }

      if (!seller) {
        setAccess("not_registered");
        return;
      }

      if (seller.status !== "approved") {
        setAccess(
          seller.status === "pending"
            ? "pending"
            : seller.status === "rejected"
            ? "rejected"
            : "error"
        );
        return;
      }

      const text = (name: string) =>
        String(fd.get(name) || "").trim();

      const mrp = Number(fd.get("mrp"));
      const retail = Number(fd.get("retailPrice"));
      const wholesale = Number(fd.get("wholesalePrice"));
      const moq = Number(fd.get("moq"));
      const stock = Number(fd.get("stock"));
      const gst = Number(fd.get("gst"));
      const hsn = text("hsnCode");

if (hsn && !/^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(hsn)) {
  throw new Error(
    t(
      "HSN code must contain 4, 6 or 8 digits.",
      "HSN कोड 4, 6 या 8 अंकों का होना चाहिए।"
    )
  );
}

      if (
        !text("productName") ||
        !text("category") ||
        !text("brand") ||
        !text("description")
      ) {
        throw new Error(
          t(
            "Complete all required fields.",
            "सभी आवश्यक जानकारी भरें।"
          )
        );
      }

      if (
        ![mrp, retail, wholesale, moq, stock, gst]
          .every(Number.isFinite) ||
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
        throw new Error(
          t(
            "Check prices, MOQ, stock and GST.",
            "कीमत, MOQ, स्टॉक और GST की जाँच करें।"
          )
        );
      }

      const photo = fd.get("photo");

      if (!(photo instanceof File) || photo.size === 0) {
        throw new Error(
          t(
            "Select a product photo.",
            "प्रोडक्ट की फोटो चुनें।"
          )
        );
      }

      if (photo.size > 5 * 1024 * 1024) {
        throw new Error(
          t(
            "Maximum photo size is 5 MB.",
            "फोटो अधिकतम 5 MB हो सकती है।"
          )
        );
      }

      const extensions: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      };

      const ext = extensions[photo.type];

      if (!ext) {
        throw new Error(
          t(
            "Only JPG, PNG and WEBP allowed.",
            "केवल JPG, PNG और WEBP मान्य हैं।"
          )
        );
      }

      const path =
        `${sellerId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } =
        await supabase.storage
          .from("product-images")
          .upload(path, photo, {
            contentType: photo.type,
            upsert: false,
          });

      if (uploadError) throw uploadError;

      imagePath = path;

      const { error: insertError } =
        await supabase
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
            hsn_code: hsn || null,
            currency: "INR",
            status: "pending",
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

          const { error: cleanupError } =
            await supabase.storage
              .from("product-images")
              .remove([imagePath]);

          if (cleanupError) {
            console.error("Image cleanup failed");
          }

        } catch {
          console.error("Image cleanup failed");
        }
      }

      console.error("Product submission failed", error);
      if (
  error instanceof Error &&
  (
    error.message === "HSN code must contain 4, 6 or 8 digits." ||
    error.message === "HSN कोड 4, 6 या 8 अंकों का होना चाहिए।"
  )
) {
  setMessage(error.message);
  return;
      }

      setMessage(
        t(
          "Product could not be saved. Please try again.",
          "प्रोडक्ट सेव नहीं हुआ। कृपया दोबारा प्रयास करें।"
        )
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
    textDecoration: "none",
    display: "inline-block",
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
    {
      name: "mrp",
      label: "MRP (₹)",
    },
    {
      name: "retailPrice",
      label: t("Retail Price (₹)", "खुदरा मूल्य (₹)"),
    },
    {
      name: "wholesalePrice",
      label: t("Wholesale Price (₹)", "थोक मूल्य (₹)"),
    },
  ];

  if (access === "checking") {
    return (
      <main style={{
        padding: 40,
        textAlign: "center",
        color: "#14532d",
      }}>
        <h2>DRONA SAJIVANI</h2>

        <p>
          {t(
            "Checking seller approval...",
            "सेलर की मंजूरी की जाँच हो रही है..."
          )}
        </p>
      </main>
    );
  }

  if (access !== "approved") {
    return (
      <main style={{
        minHeight: "100vh",
        background: "#f0fdf4",
        padding: 20,
        color: "#14532d",
      }}>

        <div style={{
          maxWidth: 600,
          margin: "40px auto",
          background: "white",
          padding: 25,
          borderRadius: 15,
          textAlign: "center",
        }}>

          <h1>DRONA SAJIVANI</h1>

          <button
            style={buttonStyle}
            onClick={() => setHi(!hi)}
          >
            {hi ? "English" : "हिंदी"}
          </button>

          <div style={{
            fontSize: 50,
            marginTop: 20,
          }}>
            🔒
          </div>

          <h2>
            {t(
              "Product Access Restricted",
              "प्रोडक्ट जोड़ने की अनुमति नहीं है"
            )}
          </h2>

          {access === "pending" && (
            <p style={{ color: "#92400e" }}>
              {t(
                "Waiting for admin approval.",
                "एडमिन की मंजूरी का इंतजार है।"
              )}
            </p>
          )}

          {access === "rejected" && (
            <p style={{ color: "#b91c1c" }}>
              {t(
                "Your seller registration was rejected.",
                "आपका सेलर रजिस्ट्रेशन अस्वीकृत है।"
              )}
            </p>
          )}

          {access === "not_registered" && (
            <p>
              {t(
                "Please complete seller registration.",
                "कृपया सेलर रजिस्ट्रेशन पूरा करें।"
              )}
            </p>
          )}

          {access === "error" && (
            <p style={{ color: "#b91c1c" }}>
              {t(
                "Unable to verify approval. Try again.",
                "मंजूरी की जाँच नहीं हो सकी। दोबारा प्रयास करें।"
              )}
            </p>
          )}

          {access === "not_registered" && (
            <Link
              href="/seller/register"
              style={buttonStyle}
            >
              {t("Register Now", "रजिस्टर करें")}
            </Link>
          )}

          <br />
          <br />

          <button
            style={buttonStyle}
            onClick={() => window.location.reload()}
          >
            {t("Refresh Status", "स्थिति अपडेट करें")}
          </button>

          <br />
          <br />

          <Link
            href="/seller/dashboard"
            style={buttonStyle}
          >
            {t(
              "Back to Dashboard",
              "डैशबोर्ड पर वापस जाएं"
            )}
          </Link>

        </div>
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

        <p style={{
          background: "#dcfce7",
          color: "#166534",
          padding: 12,
          borderRadius: 8,
        }}>
          ✅ {t(
            "Approved Seller",
            "स्वीकृत सेलर"
          )}
        </p>

        <h2>
          {t(
            "Add New Product",
            "नया प्रोडक्ट जोड़ें"
          )}
        </h2>

        <form onSubmit={submit}>

          <fieldset
            disabled={loading}
            style={{
              border: 0,
              padding: 0,
              margin: 0,
              minWidth: 0,
            }}
          >

            <label>
              {t("Product Name", "उत्पाद का नाम")}
            </label>

            <input
              name="productName"
              required
              style={inputStyle}
            />

            <label>
              {t("Category", "श्रेणी")}
            </label>

            <select
              name="category"
              required
                           style={inputStyle}
            >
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

            <label>
  {t("HSN Code (Optional)", "एचएसएन कोड (वैकल्पिक)")}
</label>

<input
  name="hsnCode"
  type="text"
  inputMode="numeric"
  maxLength={8}
  pattern="[0-9]{4}|[0-9]{6}|[0-9]{8}"
  placeholder="4, 6 or 8 digits"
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
