"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type Product = {
  id: string;
  product_name: string;
  category: string;
  brand: string;
  image_url: string | null;
  mrp: number;
  retail_price: number;
  wholesale_price: number;
  moq: number;
  stock: number;
  hsn_code: string | null;
  gst_rate: number;
  status: string;
  photo?: string;
};

export default function MyProducts() {
  const router = useRouter();

  const [hi, setHi] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    async function loadProducts() {
      try {
        const supabase = createClient();

        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (authError || !auth.user) {
          router.replace("/seller/login");
          return;
        }

        const { data, error } = await supabase
  .from("products")
  .select(
    "id,product_name,category,brand,image_url,mrp,retail_price,wholesale_price,moq,stock,hsn_code,gst_rate,status"
  )
  .eq("seller_id", auth.user.id)
  .order("created_at", { ascending: false });

        if (error) throw error;

        const items = await Promise.all(
          ((data || []) as Product[]).map(
            async (product) => {
              if (!product.image_url) return product;

              const { data: image } = await supabase.storage
                .from("product-images")
                .createSignedUrl(product.image_url, 3600);

              return {
                ...product,
                photo: image?.signedUrl,
              };
            }
          )
        );

        setProducts(items);

      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to load products."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProducts();
  }, [router]);

  const buttonStyle = {
    display: "inline-block",
    background: "#15803d",
    color: "white",
    padding: "12px 18px",
    borderRadius: 8,
    border: "none",
    textDecoration: "none",
    cursor: "pointer",
  };

  function statusText(status: string) {
    if (status === "approved") {
      return t("Approved", "स्वीकृत");
    }

    if (status === "rejected") {
      return t("Rejected", "अस्वीकृत");
    }

    return t("Pending Approval", "मंजूरी बाकी है");
  }

  function statusColor(status: string) {
    if (status === "approved") return "#166534";
    if (status === "rejected") return "#b91c1c";
    return "#a16207";
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f0fdf4",
      color: "#14532d",
      padding: 20,
    }}>

      <div style={{
        maxWidth: 1100,
        margin: "auto",
      }}>

        <h1>DRONA SAJIVANI</h1>

        <button
          style={buttonStyle}
          onClick={() => setHi(!hi)}
        >
          {hi ? "English" : "हिंदी"}
        </button>

        <h2>{t("My Products", "मेरे उत्पाद")}</h2>

        <Link
          href="/seller/dashboard"
          style={buttonStyle}
        >
          {t("Dashboard", "डैशबोर्ड")}
        </Link>

        {" "}

        <Link
          href="/seller/products/add"
          style={buttonStyle}
        >
          {t("+ Add Product", "+ नया उत्पाद")}
        </Link>

        <p>
          {t("Total Products", "कुल उत्पाद")}: {products.length}
        </p>

        {loading && (
          <p>{t("Loading...", "लोड हो रहा है...")}</p>
        )}

        {message && (
          <p style={{ color: "red" }}>{message}</p>
        )}

        {!loading && !message && products.length === 0 && (
          <p>
            {t(
              "No products found.",
              "अभी कोई उत्पाद नहीं है।"
            )}
          </p>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 20,
        }}>

          {products.map((product) => (
            <div
              key={product.id}
              style={{
                background: "white",
                padding: 18,
                borderRadius: 14,
                border: "1px solid #bbf7d0",
                boxShadow: "0 3px 10px #00000010",
              }}
            >

              {product.photo ? (
                <img
                  src={product.photo}
                  alt={product.product_name}
                  style={{
                    width: "100%",
                    height: 200,
                    objectFit: "contain",
                    borderRadius: 10,
                  }}
                />
              ) : (
                <div style={{
                  height: 200,
                  background: "#f3f4f6",
                  display: "grid",
                  placeItems: "center",
                }}>
                  {t("No Photo", "फोटो उपलब्ध नहीं")}
                </div>
              )}

              <h3>{product.product_name}</h3>

              <p>
                {t("Category", "श्रेणी")}: {product.category}
              </p>

              <p>
                {t("Brand", "ब्रांड")}: {product.brand}
              </p>

              <p>MRP: ₹{product.mrp}</p>

              <p>
                {t("Retail Price", "खुदरा मूल्य")}:
                ₹{product.retail_price}
              </p>

              <p>
                {t("Wholesale Price", "थोक मूल्य")}:
                ₹{product.wholesale_price}
              </p>

              <p>MOQ: {product.moq}</p>

              <p>
                {t("Stock", "स्टॉक")}: {product.stock}
              </p>

              <p>
                {t("HSN Code", "एचएसएन कोड")}:{" "}
                {product.hsn_code ||
                  t("Not Provided", "दर्ज नहीं है")}
              </p>

              <p>GST: {product.gst_rate}%</p>

              <div style={{
                padding: 12,
                background: "#f3f4f6",
                borderRadius: 8,
                fontWeight: "bold",
                color: statusColor(product.status),
              }}>
                {statusText(product.status)}
              </div>

            </div>
          ))}

        </div>
      </div>
    </main>
  );
             }
