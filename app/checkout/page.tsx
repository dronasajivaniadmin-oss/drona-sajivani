"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

type Product = {
  id: string | number;
  product_name: string;
  retail_price: number | null;
  stock: number | null;
  currency: string | null;
  status: string;
};

type CartItem = Product & {
  quantity: number;
};

function money(amount: number, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default function Checkout() {
  const [language, setLanguage] = useState<"EN" | "HI">("EN");
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [payment, setPayment] = useState("UPI");
  const [review, setReview] = useState(false);

  const hindi = language === "HI";

  const t = (en: string, hi: string) =>
    hindi ? hi : en;

  const green = "#087b42";
  const gold = "#d4a62c";

  useEffect(() => {
    const controller = new AbortController();

    async function loadCart() {
      setLoading(true);
      setError("");

      try {
        const savedLanguage = sessionStorage.getItem(
          "drona_checkout_language"
        );

        setLanguage(
          savedLanguage === "HI" ? "HI" : "EN"
        );

        const savedCart = sessionStorage.getItem(
          "drona_checkout_cart"
        );

        if (!savedCart) {
          setItems([]);
          return;
        }

        const parsed: unknown = JSON.parse(savedCart);

        if (
          !Array.isArray(parsed) ||
          !parsed.every(
            (id) => typeof id === "string"
          )
        ) {
          throw new Error("Invalid shopping cart.");
        }

        const ids: string[] = parsed;

        if (ids.length === 0) {
          setItems([]);
          return;
        }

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

        const uniqueIds = Array.from(new Set(ids));

        const filter = uniqueIds
          .map((id) => JSON.stringify(id))
          .join(",");

        const endpoint =
          `${baseUrl}/rest/v1/products` +
          `?select=id,product_name,retail_price,stock,currency,status` +
          `&status=eq.approved` +
          `&id=in.(${encodeURIComponent(filter)})`;

        const headers: Record<string, string> = {
          apikey: key,
          Accept: "application/json",
        };

        if (key.startsWith("eyJ")) {
          headers.Authorization = `Bearer ${key}`;
        }

        const response = await fetch(endpoint, {
          method: "GET",
          headers,
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Cart loading failed (${response.status}).`
          );
        }

        const products: Product[] =
          await response.json();

        if (!Array.isArray(products)) {
          throw new Error("Invalid product data.");
        }

        const cartItems = uniqueIds.map((id) => {
          const product = products.find(
            (p) => String(p.id) === id
          );

          if (!product) {
            throw new Error(
              "A product is no longer available."
            );
          }

          const quantity = ids.filter(
            (item) => item === id
          ).length;

          if (
            product.retail_price === null ||
            !Number.isFinite(
              Number(product.retail_price)
            ) ||
            Number(product.retail_price) < 0
          ) {
            throw new Error(
              `${product.product_name}: Price unavailable.`
            );
          }

          if (
            quantity > Number(product.stock || 0)
          ) {
            throw new Error(
              `${product.product_name}: Insufficient stock.`
            );
          }

          return {
            ...product,
            quantity,
          };
        });

        setItems(cartItems);
      } catch (err) {
        if (controller.signal.aborted) return;

        setItems([]);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load shopping cart."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCart();

    return () => controller.abort();
  }, []);

  const totalQuantity = items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totals = items.reduce<
    Record<string, number>
  >((result, item) => {
    const currency = item.currency || "INR";

    result[currency] =
      (result[currency] || 0) +
      Number(item.retail_price || 0) *
        item.quantity;

    return result;
  }, {});

  const inputStyle = {
    width: "100%",
    padding: 13,
    marginBottom: 15,
    border: "1px solid #ddd",
    borderRadius: 9,
    boxSizing: "border-box" as const,
    fontSize: 16,
  };

  const buttonStyle = {
    background: green,
    color: "white",
    padding: 15,
    border: "none",
    borderRadius: 10,
    width: "100%",
    fontSize: 16,
    fontWeight: "bold" as const,
    cursor: "pointer",
  };

  function handleSubmit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (loading || error || items.length === 0) {
      alert(
        t(
          "Shopping cart is unavailable.",
          "शॉपिंग कार्ट उपलब्ध नहीं है।"
        )
      );
      return;
    }

    if (
      !name.trim() ||
      !address.trim() ||
      !city.trim() ||
      !state.trim()
    ) {
      alert(
        t(
          "Please complete all required details.",
          "कृपया सभी आवश्यक जानकारी भरें।"
        )
      );
      return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      alert(
        t(
          "Enter a valid 10-digit Indian mobile number.",
          "सही 10 अंकों का मोबाइल नंबर भरें।"
        )
      );
      return;
    }

    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      alert(
        t(
          "Enter a valid 6-digit Indian PIN code.",
          "सही 6 अंकों का पिन कोड भरें।"
        )
      );
      return;
    }

    setReview(true);
  }

  function renderOrderSummary() {
    return (
      <div
        style={{
          background: "#fff8e5",
          border: `1px solid ${gold}`,
          borderRadius: 10,
          padding: 15,
          marginBottom: 20,
        }}
      >
        <h3>
          📦 {t("Order Summary", "ऑर्डर का विवरण")}
        </h3>

        {loading && (
          <p>
            {t(
              "Loading shopping cart...",
              "शॉपिंग कार्ट लोड हो रहा है..."
            )}
          </p>
        )}

        {error && (
          <p style={{ color: "#b91c1c" }}>
            {error}
          </p>
        )}

        {!loading &&
          !error &&
          items.length === 0 && (
            <p>
              {t(
                "Your cart is empty.",
                "आपका कार्ट खाली है।"
              )}
            </p>
          )}

        {items.map((item) => (
          <div
            key={item.id}
            style={{
              borderBottom: "1px solid #ddd",
              padding: "12px 0",
            }}
          >
            <strong>{item.product_name}</strong>

            <p>
              {t("Unit Price", "प्रति यूनिट कीमत")}:{" "}
              {money(
                Number(item.retail_price || 0),
                item.currency || "INR"
              )}
            </p>

            <p>
              {t("Quantity", "मात्रा")}:{" "}
              {item.quantity}
            </p>

            <p>
              {t("Available Stock", "उपलब्ध स्टॉक")}:{" "}
              {item.stock || 0}
            </p>

            <strong style={{ color: green }}>
              {t("Subtotal", "कुल कीमत")}:{" "}
              {money(
                Number(item.retail_price || 0) *
                  item.quantity,
                item.currency || "INR"
              )}
            </strong>
          </div>
        ))}

        {items.length > 0 && (
          <>
            <p>
              {t("Total Quantity", "कुल मात्रा")}:{" "}
              {totalQuantity}
            </p>

            {Object.entries(totals).map(
              ([currency, total]) => (
                <h2
                  key={currency}
                  style={{ color: green }}
                >
                  {t("Product Total", "प्रोडक्ट की कुल राशि")}:{" "}
                  {money(total, currency)}
                </h2>
              )
            )}

            <p style={{ fontSize: 13 }}>
              {t(
                "Shipping and tax adjustments are not calculated in this demo.",
                "इस डेमो में डिलीवरी शुल्क और टैक्स का समायोजन नहीं किया गया है।"
              )}
            </p>
          </>
        )}

        <p style={{ fontSize: 13 }}>
          {t(
            "No payment will be collected.",
            "कोई भुगतान नहीं लिया जाएगा।"
          )}
        </p>
      </div>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f5f8f5",
        fontFamily: "Arial, sans-serif",
        color: "#173b27",
        paddingBottom: 40,
      }}
    >
      <header
        style={{
          background: green,
          color: "white",
          padding: 22,
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "inline-block",
            border: `2px solid ${gold}`,
            borderRadius: "50%",
            padding: 12,
            color: gold,
            fontSize: 25,
            fontWeight: "bold",
          }}
        >
          DS
        </div>

        <h1 style={{ fontSize: 24 }}>
          DRONA SAJIVANI
        </h1>

        <p>
          {t(
            "Guest Checkout Demo",
            "गेस्ट चेकआउट डेमो"
          )}
        </p>

        <button
          onClick={() =>
            setLanguage(hindi ? "EN" : "HI")
          }
          style={{
            background: gold,
            color: "#173b27",
            border: "none",
            padding: "10px 18px",
            borderRadius: 8,
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          {hindi ? "English" : "हिन्दी"}
        </button>
      </header>

      <section
        style={{
          maxWidth: 600,
          margin: "20px auto",
          padding: 20,
                    background: "white",
          borderRadius: 15,
        }}
      >
        <Link href="/" style={{ color: green }}>
          {t(
            "← Continue Shopping",
            "← खरीदारी जारी रखें"
          )}
        </Link>

        <h2>
          🛒 {t("Guest Checkout", "गेस्ट चेकआउट")}
        </h2>

        <p>
          {t(
            "No account required. This is a demo. No real order or payment will be processed.",
            "अकाउंट जरूरी नहीं है। यह डेमो है। कोई वास्तविक ऑर्डर या भुगतान नहीं होगा।"
          )}
        </p>

        {!review ? (
          <form onSubmit={handleSubmit}>
            {renderOrderSummary()}

            <h3>
              👤 {t("Customer Details", "ग्राहक की जानकारी")}
            </h3>

            <input
              style={inputStyle}
              placeholder={t("Full Name", "पूरा नाम")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <input
              style={inputStyle}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder={t("Mobile Number", "मोबाइल नंबर")}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />

            <input
              style={inputStyle}
              type="email"
              placeholder={t("Email (Optional)", "ईमेल (वैकल्पिक)")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <h3>
              🏠 {t("Delivery Address", "डिलीवरी का पता")}
            </h3>

            <textarea
              style={inputStyle}
              placeholder={t("House No., Street, Area", "मकान नंबर, गली, क्षेत्र")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              rows={3}
            />

            <input
              style={inputStyle}
              placeholder={t("City", "शहर")}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />

            <input
              style={inputStyle}
              placeholder={t("State", "राज्य")}
              value={state}
              onChange={(e) => setState(e.target.value)}
              required
            />

            <input
              style={inputStyle}
              inputMode="numeric"
              maxLength={6}
              placeholder={t("6-Digit PIN Code", "6 अंकों का पिन कोड")}
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              required
            />

            <h3>
              💳 {t("Payment Method", "भुगतान का तरीका")}
            </h3>

            <select
              style={inputStyle}
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              <option value="UPI">UPI</option>
              <option value="Card">Debit / Credit Card</option>
              <option value="Net Banking">Net Banking</option>
              <option value="COD">
                {t("Cash on Delivery", "डिलीवरी पर भुगतान")}
              </option>
              <option value="International">
                {t("International Payment", "अंतरराष्ट्रीय भुगतान")}
              </option>
            </select>

            <button
              type="submit"
              disabled={loading || !!error || items.length === 0}
              style={{
                ...buttonStyle,
                opacity:
                  loading || !!error || items.length === 0
                    ? 0.5
                    : 1,
              }}
            >
              {t("Review Order", "ऑर्डर की समीक्षा करें")}
            </button>
          </form>
        ) : (
          <div>
            <h3>
              ✅ {t("Review Your Order", "अपने ऑर्डर की समीक्षा करें")}
            </h3>

            {renderOrderSummary()}

            <p><strong>{t("Name", "नाम")}:</strong> {name}</p>
            <p><strong>{t("Mobile", "मोबाइल")}:</strong> {mobile}</p>
            <p><strong>Email:</strong> {email || "—"}</p>
            <p><strong>{t("Address", "पता")}:</strong> {address}</p>
            <p><strong>{t("City", "शहर")}:</strong> {city}</p>
            <p><strong>{t("State", "राज्य")}:</strong> {state}</p>
            <p><strong>PIN:</strong> {pincode}</p>
            <p><strong>{t("Payment", "भुगतान")}:</strong> {payment}</p>

            <div
              style={{
                background: "#fff8e5",
                padding: 15,
                borderRadius: 10,
                marginBottom: 20,
              }}
            >
              {t(
                "This is an order preview only. No real order has been placed.",
                "यह केवल ऑर्डर का पूर्वावलोकन है। कोई वास्तविक ऑर्डर नहीं किया गया है।"
              )}
            </div>

            <button
              type="button"
              style={buttonStyle}
              onClick={() => setReview(false)}
            >
              {t("Edit Details", "जानकारी बदलें")}
            </button>
          </div>
        )}
      </section>
    </main>
  );
            }
