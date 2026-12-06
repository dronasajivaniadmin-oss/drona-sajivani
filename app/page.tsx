"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Language = "EN" | "HI";
type Mode = "retail" | "wholesale";

type Product = {
  id: string | number;
  product_name: string;
  category: string;
  brand: string;
  description: string;
  image_url: string | null;
  mrp: number | null;
  retail_price: number | null;
  wholesale_price: number | null;
  moq: number | null;
  stock: number | null;
  gst_rate: number | null;
  currency: string | null;
  status: string;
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
  "Cleaning Products",
  "Automotive",
];

function money(
  amount: number | null,
  currency: string | null = "INR"
) {
  if (amount === null || !Number.isFinite(Number(amount))) {
    return "—";
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency || "INR"} ${amount}`;
  }
}
function ProductImage({
  product,
}: {
  product: Product;
}) {
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setImageUrl("");
    setError("");

    async function loadImage() {
      try {
        const path = product.image_url?.trim();

        if (!path) {
          throw new Error("Image path missing");
        }

        if (/^https:\/\//i.test(path)) {
          if (active) setImageUrl(path);
          return;
        }

        const url =
          process.env.NEXT_PUBLIC_SUPABASE_URL;

        const key =
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

        if (!url || !key) {
          throw new Error("Configuration missing");
        }

        const baseUrl = url
          .replace(/\/+$/, "")
          .replace(/\/rest\/v1$/, "");

        const safePath = path
          .split("/")
          .map(encodeURIComponent)
          .join("/");

        const headers: Record<string, string> = {
          apikey: key,
          "Content-Type": "application/json",
        };

        if (key.startsWith("eyJ")) {
          headers.Authorization = `Bearer ${key}`;
        }

        const response = await fetch(
          `${baseUrl}/storage/v1/object/sign/product-images/${safePath}`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              expiresIn: 3600,
            }),
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            `Image API Error: ${response.status} - ${
              data.message || data.error || "Unknown"
            }`
          );
        }

        const signedPath =
          data.signedURL || data.signedUrl;

        if (!signedPath) {
          throw new Error("Signed URL missing");
        }

        let finalUrl = "";

        if (signedPath.startsWith("https://")) {
          finalUrl = signedPath;
        } else if (
          signedPath.startsWith("/storage/v1/")
        ) {
          finalUrl = `${baseUrl}${signedPath}`;
        } else {
          finalUrl =
            `${baseUrl}/storage/v1/` +
            signedPath.replace(/^\/+/, "");
        }

        if (active) {
          setImageUrl(finalUrl);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Image loading failed"
          );
        }
      }
    }

    loadImage();

    return () => {
      active = false;
    };
  }, [product.image_url]);

  if (!imageUrl || error) {
    return (
      <div
        style={{
          height: 200,
          background: "#e8f3eb",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 12,
          textAlign: "center",
        }}
      >
        <span style={{ fontSize: 45 }}>
          📦
        </span>

        <p
          style={{
            fontSize: 12,
            color: "#991b1b",
          }}
        >
          {error || "Loading photo..."}
        </p>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={product.product_name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() =>
        setError("Signed image could not open")
      }
      style={{
        width: "100%",
        height: 200,
        objectFit: "cover",
        display: "block",
      }}
    />
    );
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<Mode>("retail");
  const [language, setLanguage] = useState<Language>("EN");
  const [category, setCategory] = useState("All");
  const [brandFilter, setBrandFilter] = useState("all");
  const [cart, setCart] = useState<string[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [showCart, setShowCart] = useState(false);

  const hindi = language === "HI";

  const t = (en: string, hi: string) =>
    hindi ? hi : en;

  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      setLoading(true);
      setError("");

      try {
        const url =
          process.env.NEXT_PUBLIC_SUPABASE_URL;

        const key =
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

        if (!url || !key) {
          throw new Error(
            "Supabase configuration is missing."
          );
        }

        const baseUrl = url
          .replace(/\/+$/, "")
          .replace(/\/rest\/v1$/, "");

        const columns = [
          "id",
          "product_name",
          "category",
          "brand",
          "description",
          "image_url",
          "mrp",
          "retail_price",
          "wholesale_price",
          "moq",
          "stock",
          "gst_rate",
          "currency",
          "status",
        ].join(",");

        const endpoint =
          `${baseUrl}/rest/v1/products` +
          `?select=${columns}` +
          `&status=eq.approved` +
          `&order=created_at.desc`;

        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            apikey: key,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Product loading failed (${response.status}).`
          );
        }

        const data: Product[] = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid product data.");
        }

        setProducts(
          data.filter(
            (product) => product.status === "approved"
          )
        );
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load products."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => controller.abort();
  }, []);

  const allCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...categories,
          ...products
            .map((product) => product.category)
            .filter(Boolean),
        ])
      ),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const own =
        (product.brand || "").trim().toUpperCase() ===
        "DRONA SAJIVANI";

      const matchesSearch = [
        product.product_name,
        product.brand,
        product.category,
        product.description,
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

      const matchesCategory =
        category === "All" ||
        product.category === category;

      const matchesBrand =
        brandFilter === "all" ||
        (brandFilter === "own" && own) ||
        (brandFilter === "other" && !own);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesBrand
      );
    });
  }, [products, search, category, brandFilter]);

  const cartProducts = Array.from(new Set(cart))
  .map((id) => {
    const product = products.find(
      (p) => String(p.id) === id
    );

    if (!product) return null;

    return {
      ...product,
      quantity: cart.filter(
        (item) => item === id
      ).length,
    };
  })
  .filter(
    (p): p is Product & { quantity: number } =>
      p !== null
  );

  const cartTotals = cartProducts.reduce<
    Record<string, number>
  >((totals, product) => {
    const currency = product.currency || "INR";

    totals[currency] =
      (totals[currency] || 0) +
      Number(product.retail_price || 0) *
product.quantity;

    return totals;
  }, {});

  function getPrice(product: Product) {
    return mode === "retail"
      ? product.retail_price
      : product.wholesale_price;
  }

  function addToCart(product: Product) {
    const id = String(product.id);

    const quantity = cart.filter(
      (item) => item === id
    ).length;

    if (
      product.retail_price === null ||
      Number(product.stock || 0) <= quantity
    ) {
      alert(
        t(
          "Product or required quantity unavailable.",
          "प्रोडक्ट या आवश्यक मात्रा उपलब्ध नहीं है।"
        )
      );
      return;
    }

    setCart((previous) => [...previous, id]);

    alert(
      t(
        "Product added to cart.",
        "प्रोडक्ट कार्ट में जोड़ दिया गया।"
      )
    );
  }

  function increaseQuantity(product: Product) {
  const id = String(product.id);

  setCart((previous) => {
    const quantity = previous.filter(
      (item) => item === id
    ).length;

    if (
      product.retail_price === null ||
      quantity >= Number(product.stock || 0)
    ) {
      return previous;
    }

    return [...previous, id];
  });
}

function decreaseQuantity(product: Product) {
  const id = String(product.id);

  setCart((previous) => {
    const index = previous.lastIndexOf(id);

    return previous.filter(
      (_, i) => i !== index
    );
  });
}

function removeProduct(product: Product) {
  const id = String(product.id);

  setCart((previous) =>
    previous.filter((item) => item !== id)
  );
}
  function openCheckout(ids: string[]) {
  if (ids.length === 0) {
    alert(
      t(
        "Your cart is empty.",
        "आपका कार्ट खाली है।"
      )
    );
    return;
  }

  try {
    sessionStorage.setItem(
      "drona_checkout_cart",
      JSON.stringify(ids)
    );

    sessionStorage.setItem(
      "drona_checkout_language",
      language
    );

    window.location.href = "/checkout";
  } catch {
    alert(
      t(
        "Unable to open checkout.",
        "चेकआउट खोलने में समस्या आई।"
      )
    );
  }
  }
  function buyNow(product: Product) {
  if (
    product.retail_price === null ||
    Number(product.stock || 0) < 1
  ) {
    alert(
      t(
        "Product unavailable.",
        "प्रोडक्ट उपलब्ध नहीं है।"
      )
    );
    return;
  }

  openCheckout([String(product.id)]);
  }

  function requestQuote(product: Product) {
    const buyer = prompt(
      t(
        "Buyer / Business Name",
        "खरीदार / व्यवसाय का नाम"
      )
    );

    if (!buyer?.trim()) return;

    const mobile = prompt(
      t("Mobile Number", "मोबाइल नंबर")
    );

    if (!mobile?.trim()) return;

    const minimum = Math.max(
      1,
      Number(product.moq || 1)
    );

    const quantity = prompt(
      t(
        `Quantity (Minimum ${minimum})`,
        `मात्रा (न्यूनतम ${minimum})`
      )
    );

    if (
      !quantity ||
      !Number.isSafeInteger(Number(quantity)) ||
      Number(quantity) < minimum
    ) {
      alert(
        t(
          "Invalid quantity or below MOQ.",
          "गलत मात्रा या न्यूनतम मात्रा से कम।"
        )
      );
      return;
    }

    const country = prompt(
      t("Delivery Country", "डिलीवरी का देश")
    );

    if (!country?.trim()) return;

    alert(
      `DRONA SAJIVANI\n\n` +
        `Product: ${product.product_name}\n` +
        `Buyer: ${buyer}\n` +
        `Mobile: ${mobile}\n` +
        `Quantity: ${quantity}\n` +
        `Country: ${country}\n\n` +
        t(
          "Demo enquiry only. Not sent to supplier.",
          "डेमो पूछताछ। सप्लायर को नहीं भेजी गई है।"
        )
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f5f8f5",
        color: "#173b2b",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <header
        style={{
          background: "#086b3c",
          color: "white",
          padding: 16,
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: "auto",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 15,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                background: "#d4af37",
                color: "#06452b",
                padding: 12,
                borderRadius: 12,
                fontSize: 25,
                fontWeight: "bold",
              }}
            >
              DS
            </div>

            <div>
              <h1
                style={{
                  fontSize: 23,
                  margin: 0,
                }}
              >
                DRONA SAJIVANI
              </h1>

              <p
                style={{
                  fontSize: 12,
                  color: "#f3d77b",
                  marginTop: 5,
                }}
              >
                Global Retail & Wholesale Marketplace
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              style={headerButton}
              onClick={() =>
                setLanguage(hindi ? "EN" : "HI")
              }
            >
              {hindi ? "English" : "हिन्दी"}
            </button>

            <button
              style={headerButton}
              onClick={() => setShowCart(true)}
            >
              🛒 {cart.length}
            </button>
          </div>
        </div>
      </header>

      <section
        style={{
          background:
            "linear-gradient(135deg,#087544,#043d29)",
          color: "white",
          textAlign: "center",
          padding: "55px 20px",
        }}
      >
        <h2
          style={{
            fontSize: "clamp(28px,5vw,44px)",
            fontWeight: "bold",
            marginBottom: 15,
          }}
        >
          {t(
            "Your Gateway to Global Trade",
            "दुनिया का सामान, एक ही बाजार"
          )}
        </h2>

        <p style={{ marginBottom: 25 }}>
          {t(
            "Shop Retail. Buy Wholesale. Trade Worldwide.",
            "भारत और दुनिया के लिए रिटेल एवं होलसेल मार्केटप्लेस"
          )}
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <button
            onClick={() => setMode("retail")}
            style={modeButton(mode === "retail")}
          >
            🛍️ {t("Retail Shopping", "रिटेल खरीदारी")}
          </button>

          <button
            onClick={() => setMode("wholesale")}
            style={modeButton(mode === "wholesale")}
          >
            🏭 {t("Wholesale Business", "थोक व्यापार")}
          </button>
        </div>
      </section>

      <section
        style={{
          maxWidth: 1200,
          margin: "auto",
          padding: "30px 16px",
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(
            "Search products or brands...",
            "प्रोडक्ट या ब्रांड खोजें..."
          )}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: 16,
            borderRadius: 12,
            border: "1px solid #ddd",
            background: "white",
            color: "#173b2b",
            fontSize: 16,
          }}
        />

        <h2 style={sectionTitle}>
          {t("Shop by Category", "सभी कैटेगरी")}
        </h2>

        <div style={filterContainer}>
          {["All", ...allCategories].map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              style={filterButton(category === item)}
            >
              {item === "All" ? t("All", "सभी") : item}
            </button>
          ))}
        </div>

        <h2 style={sectionTitle}>
          {t("Shop by Brand", "कंपनी के अनुसार प्रोडक्ट")}
        </h2>

        <div style={filterContainer}>
          {[
            {
              id: "all",
              en: "All Brands",
              hi: "सभी कंपनियाँ",
            },
            {
              id: "own",
              en: "DRONA SAJIVANI",
              hi: "DRONA SAJIVANI",
            },
            {
              id: "other",
              en: "Other Companies",
              hi: "दूसरी कंपनियाँ",
            },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setBrandFilter(item.id)}
              style={filterButton(
                brandFilter === item.id
              )}
            >
              {hindi ? item.hi : item.en}
            </button>
          ))}
        </div>

        <h2 style={sectionTitle}>
          {mode === "retail"
            ? t("Featured Products", "लोकप्रिय प्रोडक्ट")
            : t(
                "Wholesale Product Catalogue",
                "थोक व्यापार के प्रोडक्ट"
              )}
        </h2>

        {loading && (
          <p style={noticeStyle}>
            {t(
              "Loading products...",
              "प्रोडक्ट लोड हो रहे हैं..."
            )}
          </p>
        )}

        {error && (
          <div
            style={{
              ...noticeStyle,
              color: "#991b1b",
            }}
          >
            <p>{error}</p>

            <button
              style={greenButton}
              onClick={() => window.location.reload()}
            >
              {t("Try Again", "दोबारा कोशिश करें")}
            </button>
          </div>
        )}

        {!loading && !error && (
          <p style={{ color: "#64746b" }}>
            {filteredProducts.length}{" "}
            {t("Approved Products", "स्वीकृत प्रोडक्ट")}
          </p>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(min(220px,100%),1fr))",
            gap: 20,
          }}
        >
          {filteredProducts.map((product) => {
            const price = getPrice(product);

            const mrp = Number(product.mrp || 0);

            const discount =
              mode === "retail" &&
              price !== null &&
              mrp > Number(price) &&
              mrp > 0
                ? Math.round(
                    ((mrp - Number(price)) / mrp) * 100
                  )
                : 0;

            const available =
              Number(product.stock || 0) > 0;

            return (
              <article
                key={product.id}
                style={{
                  background: "white",
                  borderRadius: 16,
                  overflow: "hidden",
                  boxShadow:
                    "0 4px 15px rgba(0,0,0,0.07)",
                }}
              >
                <div style={{ position: "relative" }}>
                  <ProductImage product={product} />

                  {discount > 0 && (
                    <span style={discountBadge}>
                      {discount}% OFF
                    </span>
                  )}
                </div>

                <div style={{ padding: 18 }}>
                  <p
                    style={{
                      color: "#087544",
                      fontWeight: "bold",
                      fontSize: 12,
                    }}
                  >
                    {product.brand}
                  </p>

                  <h3
                    style={{
                      fontSize: 18,
                      minHeight: 45,
                    }}
                  >
                    {product.product_name}
                  </h3>

                  <p
                    style={{
                      color: "#777",
                      fontSize: 13,
                    }}
                  >
                    {product.category}
                  </p>

                  <p
                    style={{
                      fontSize: 12,
                      color: "#64746b",
                    }}
                  >
                    {mode === "retail"
                      ? t("Retail Price", "खुदरा कीमत")
                      : t(
                          "Wholesale Price",
                          "थोक कीमत"
                        )}
                  </p>

                  <div style={{ margin: "12px 0" }}>
                    <strong
                      style={{
                        color: "#087544",
                        fontSize: 23,
                      }}
                    >
                      {money(price, product.currency)}
                    </strong>

                    {discount > 0 && (
                      <span
                        style={{
                          marginLeft: 10,
                          color: "#888",
                          textDecoration: "line-through",
                        }}
                      >
                        {money(
                          product.mrp,
                          product.currency
                        )}
                      </span>
                    )}
                  </div>

                  <p
                    style={{
                      color: available
                        ? "#087544"
                        : "#b91c1c",
                      fontSize: 13,
                    }}
                  >
                    {available
                      ? `${t("In Stock", "उपलब्ध स्टॉक")}: ${
                          product.stock
                        }`
                      : t(
                          "Out of Stock",
                          "स्टॉक उपलब्ध नहीं"
                        )}
                  </p>

                  {mode === "wholesale" && (
                    <p style={{ fontSize: 13 }}>
                      MOQ: {product.moq || 1}
                    </p>
                  )}

                  <button
                    onClick={() => setSelected(product)}
                    style={outlineButton}
                  >
                    {t("View Details", "पूरी जानकारी")}
                  </button>

                  {mode === "retail" ? (
                    <>
                      <button
                        disabled={
                          !available || price === null
                        }
                        onClick={() => addToCart(product)}
                        style={{
                          ...goldButton,
                          opacity:
                            available && price !== null
                              ? 1
                              : 0.5,
                        }}
                      >
                        🛒 {t("Add to Cart", "कार्ट में डालें")}
                      </button>

                      <button
                        disabled={
                          !available || price === null
                        }
                        onClick={() => buyNow(product)}
                        style={{
                          ...greenButton,
                          opacity:
                            available && price !== null
                              ? 1
                              : 0.5,
                        }}
                      >
                        {t("Buy Now", "अभी खरीदें")}
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => requestQuote(product)}
                      style={goldButton}
                    >
                      {t("Request Quote", "थोक भाव पूछें")}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {!loading &&
          !error &&
          filteredProducts.length === 0 && (
            <p style={noticeStyle}>
              {t(
                "No approved products found.",
                "कोई स्वीकृत प्रोडक्ट नहीं मिला।"
              )}
            </p>
          )}
      </section>

      <section
        style={{
          background: "#e8f3eb",
          padding: "45px 20px",
          textAlign: "center",
        }}
      >
        <h2 style={sectionTitle}>
          {t(
            "Grow Your Business With Us",
            "हमारे साथ व्यापार करें"
          )}
        </h2>

        <p>
          Retail • Wholesale • Import • Export
        </p>

        <Link
          href="/seller/register"
          style={{
            ...greenButton,
            display: "inline-block",
            width: "auto",
            padding: "15px 30px",
            textDecoration: "none",
          }}
        >
          {t("Become a Seller", "सेलर बनें")}
        </Link>
      </section>

      <footer
        style={{
          background: "#043d29",
          color: "white",
          padding: 30,
          textAlign: "center",
        }}
      >
        <h3 style={{ color: "#d4af37" }}>
          DRONA SAJIVANI
        </h3>

        <p>India • International Marketplace</p>

        <p style={{ fontSize: 13 }}>
          © {new Date().getFullYear()} DRONA SAJIVANI.
          All Rights Reserved.
        </p>
      </footer>

      {selected && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <button
              style={closeButton}
              onClick={() => setSelected(null)}
            >
              ✕
            </button>

            <ProductImage product={selected} />

            <h2>{selected.product_name}</h2>

            <p>
              {t("Brand", "कंपनी")}: {selected.brand}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              {selected.description}
            </p>

            <h2 style={{ color: "#087544" }}>
              {money(
                getPrice(selected),
                selected.currency
              )}
            </h2>

            <p>
              {t("Stock", "स्टॉक")}:{" "}
              {selected.stock ?? 0}
            </p>

            <p>
              GST:{" "}
              {selected.gst_rate === null
                ? "—"
                : `${selected.gst_rate}%`}
            </p>

            {mode === "wholesale" && (
              <p>MOQ: {selected.moq || 1}</p>
            )}

            <button
              style={greenButton}
              onClick={() =>
                mode === "retail"
                  ? addToCart(selected)
                  : requestQuote(selected)
              }
            >
              {mode === "retail"
                ? t("Add to Cart", "कार्ट में डालें")
                : t("Request Quote", "थोक भाव पूछें")}
            </button>
          </div>
        </div>
      )}

      {showCart && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <button
              style={closeButton}
              onClick={() => setShowCart(false)}
            >
              ✕
            </button>

            <h2>
              🛒 {t("Shopping Cart", "शॉपिंग कार्ट")}
            </h2>

            {cartProducts.length === 0 ? (
              <p>
                {t(
                  "Your cart is empty.",
                  "आपका कार्ट खाली है।"
                )}
              </p>
            ) : (
              <>
                {cartProducts.map((product) => (
  <div
    key={product.id}
    style={{
      borderBottom: "1px solid #ddd",
      padding: "15px 0",
    }}
  >
    <strong>
      {product.product_name}
    </strong>

    <p>
      {t("Unit Price", "प्रति यूनिट कीमत")}:{" "}
      {money(
        product.retail_price,
        product.currency
      )}
    </p>

    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        margin: "12px 0",
      }}
    >
      <button
        style={headerButton}
        onClick={() =>
          decreaseQuantity(product)
        }
      >
        −
      </button>

      <strong>
        {product.quantity}
      </strong>

      <button
        style={{
          ...headerButton,
          opacity:
            product.quantity >=
            Number(product.stock || 0)
              ? 0.5
              : 1,
        }}
        disabled={
          product.quantity >=
          Number(product.stock || 0)
        }
        onClick={() =>
          increaseQuantity(product)
        }
      >
        +
      </button>

      <button
        style={{
          background: "#fee2e2",
          color: "#991b1b",
          border: "none",
          borderRadius: 8,
          padding: 10,
          cursor: "pointer",
        }}
        onClick={() =>
          removeProduct(product)
        }
      >
        {t("Remove", "हटाएँ")}
      </button>
    </div>

    <strong
      style={{ color: "#087544" }}
    >
      {t("Subtotal", "कुल कीमत")}:{" "}
      {money(
        Number(product.retail_price || 0) *
          product.quantity,
        product.currency
      )}
        </strong>
  </div>
))}

{Object.entries(cartTotals).map(
  ([currency, total]) => (
    <h3 key={currency}>
      {t("Total", "कुल राशि")}:{" "}
      {money(total, currency)}
    </h3>
  )
)}

                <button
  style={greenButton}
  onClick={() => openCheckout(cart)}
>
  {t("Checkout", "चेकआउट")}
</button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

const headerButton = {
  background: "#d4af37",
  color: "#173b2b",
  border: "none",
  padding: "10px 15px",
  borderRadius: 8,
  fontWeight: "bold" as const,
  cursor: "pointer",
};

const sectionTitle = {
  fontSize: 26,
  fontWeight: "bold" as const,
  marginTop: 25,
  marginBottom: 22,
};

const filterContainer = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 10,
  marginBottom: 25,
};

function filterButton(active: boolean) {
  return {
    padding: "12px 16px",
    borderRadius: 25,
    border: "1px solid #ddd",
    cursor: "pointer",
    background: active ? "#087544" : "white",
    color: active ? "white" : "#173b2b",
  };
}

const greenButton = {
  background: "#087544",
  color: "white",
  border: "none",
  padding: 13,
  width: "100%",
  borderRadius: 9,
  fontWeight: "bold" as const,
  cursor: "pointer",
  marginTop: 10,
};

const goldButton = {
  ...greenButton,
  background: "#d4af37",
  color: "#173b2b",
};

const outlineButton = {
  ...greenButton,
  background: "white",
  color: "#087544",
  border: "1px solid #087544",
};

const discountBadge = {
  position: "absolute" as const,
  top: 10,
  left: 10,
  background: "#d4af37",
  color: "#173b2b",
  padding: "6px 9px",
  borderRadius: 6,
  fontSize: 12,
  fontWeight: "bold" as const,
};

const noticeStyle = {
  textAlign: "center" as const,
  padding: 25,
};

const overlayStyle = {
  position: "fixed" as const,
  inset: 0,
  background: "rgba(0,0,0,0.6)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  padding: 16,
  zIndex: 1000,
};

const modalStyle = {
  background: "white",
  color: "#173b2b",
  padding: 25,
  borderRadius: 16,
  width: "100%",
  maxWidth: 500,
  maxHeight: "85vh",
  overflowY: "auto" as const,
  position: "relative" as const,
};

const closeButton = {
  position: "absolute" as const,
  top: 12,
  right: 12,
  border: "none",
  background: "#e8f3eb",
  color: "#173b2b",
  borderRadius: 8,
  padding: 10,
  cursor: "pointer",
  zIndex: 2,
};

function modeButton(active: boolean) {
  return {
    background: active ? "#d4af37" : "white",
    color: "#173b2b",
    padding: "14px 22px",
    border: "none",
    borderRadius: 10,
    fontWeight: "bold" as const,
    cursor: "pointer",
  };
}
