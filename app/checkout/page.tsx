"use client";

import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
} from "react";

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
  const [language, setLanguage] =
    useState<"EN" | "HI">("EN");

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

  const [payment, setPayment] = useState("COD");
  const [review, setReview] = useState(false);

  const [placingOrder, setPlacingOrder] =
    useState(false);

  const [orderError, setOrderError] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [orderTotal, setOrderTotal] = useState(0);

  const [pendingOrder, setPendingOrder] =
    useState("");

  const orderLock = useRef(false);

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

        const savedPendingOrder =
          sessionStorage.getItem(
            "drona_pending_order"
          );

        if (savedPendingOrder) {
          setPendingOrder(savedPendingOrder);
          setPayment("COD");
          setReview(true);
          return;
        }

        const savedCart = sessionStorage.getItem(
          "drona_checkout_cart"
        );

        if (!savedCart) {
          setItems([]);
          return;
        }

        const parsed: unknown =
          JSON.parse(savedCart);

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

        const uniqueIds =
          Array.from(new Set(ids));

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
            "Unable to load shopping cart."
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
              `${product.product_name}: Invalid price.`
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

    const productSubtotal =
    Math.round((totals["INR"] || 0) * 100) / 100;

  const isDomesticRetailCart =
    items.length > 0 &&
    items.every(
      (item) => (item.currency || "INR") === "INR"
    );

  const shippingCharge =
    isDomesticRetailCart && productSubtotal < 499
      ? 49
      : 0;

  const payableTotal =
    Math.round(
      (productSubtotal + shippingCharge) * 100
    ) / 100;

  const freeDeliveryRemaining =
    Math.max(
      0,
      Math.round((499 - productSubtotal) * 100) / 100
    );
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

  // END OF PART 1
  function handleSubmit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (loading || error || items.length === 0) {
      alert(
        t(
          "Shopping cart unavailable.",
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
          "Complete all required details.",
          "सभी आवश्यक जानकारी भरें।"
        )
      );
      return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      alert(
        t(
          "Enter a valid mobile number.",
          "सही 10 अंकों का मोबाइल नंबर भरें।"
        )
      );
      return;
    }

    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      alert(
        t(
          "Enter a valid PIN code.",
          "सही 6 अंकों का पिन कोड भरें।"
        )
      );
      return;
    }

    setOrderError("");
    setReview(true);
  }

  async function placeOrder() {
    if (orderLock.current || orderNumber) return;

    setOrderError("");
    orderLock.current = true;
    setPlacingOrder(true);

    try {
      let payload = sessionStorage.getItem(
        "drona_pending_order"
      );

      if (!payload) {
        if (payment !== "COD") {
          throw new Error("Only COD is supported.");
        }

        if (loading || error || items.length === 0) {
          throw new Error("Shopping cart unavailable.");
        }

        if (
          items.some(
            (item) =>
              (item.currency || "INR") !== "INR"
          )
        ) {
          throw new Error(
            "Only INR orders are supported."
          );
        }

        payload = JSON.stringify({
          idempotency_key: crypto.randomUUID(),
          payment_method: "COD",
          customer: {
            name,
            mobile,
            email,
            address,
            city,
            state,
            pincode,
          },
          items: items.map((item) => ({
            product_id: String(item.id),
            quantity: item.quantity,
          })),
        });

        sessionStorage.setItem(
          "drona_pending_order",
          payload
        );
      }

      setPendingOrder(payload);

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: payload,
      });

      const result = await response.json();

      if (
        response.status === 503 &&
        result.error ===
          "Order placement is not enabled yet."
      ) {
        setOrderError(
          t(
            "COD ordering is currently under testing.",
            "COD ऑर्डर की टेस्टिंग अभी जारी है।"
          )
        );
        return;
      }

      if (
        !response.ok ||
        !result.success ||
        !result.order_number
      ) {
        throw new Error(
          result.error || "Unable to place order."
        );
      }

      setOrderNumber(
        String(result.order_number)
      );

      setOrderTotal(
        Number(result.total_amount)
      );

      sessionStorage.removeItem(
        "drona_checkout_cart"
      );

      sessionStorage.removeItem(
        "drona_order_request_id"
      );

      sessionStorage.removeItem(
        "drona_pending_order"
      );

      setPendingOrder("");
      setItems([]);

    } catch (err) {
      setOrderError(
        err instanceof Error
          ? err.message
          : "Unable to place order."
      );

    } finally {
      orderLock.current = false;
      setPlacingOrder(false);
    }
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
              "Loading cart...",
              "कार्ट लोड हो रहा है..."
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
                  {t("Product Total", "कुल राशि")}:{" "}
                  {money(total, currency)}
                </h2>
              )
            )}

                        {isDomesticRetailCart ? (
              <div
                style={{
                  background: "white",
                  border: "1px solid #ddd",
                  borderRadius: 10,
                  padding: 15,
                  marginTop: 15,
                }}
              >
                <p>
                  <strong>
                    {t(
                      "Delivery Charge",
                      "डिलीवरी शुल्क"
                    )}:
                  </strong>{" "}
                  {shippingCharge === 0 ? (
                    <strong style={{ color: green }}>
                      {t("FREE", "मुफ्त")}
                    </strong>
                  ) : (
                    money(shippingCharge, "INR")
                  )}
                </p>

                {shippingCharge === 0 ? (
                  <p
                    style={{
                      color: green,
                      fontWeight: "bold",
                    }}
                  >
                    {t(
                      "Congratulations! Free Delivery.",
                      "बधाई हो! मुफ्त डिलीवरी।"
                    )}
                  </p>
                ) : (
                  <p
                    style={{
                      color: "#925c00",
                      fontSize: 14,
                    }}
                  >
                    {t(
                      `Shop for ${money(
                        freeDeliveryRemaining
                      )} more to get Free Delivery.`,
                      `मुफ्त डिलीवरी के लिए ${money(
                        freeDeliveryRemaining
                      )} की और खरीदारी करें।`
                    )}
                  </p>
                )}

                <hr />

                <h2 style={{ color: green }}>
                  {t(
                    "Total Payable",
                    "कुल देय राशि"
                  )}:{" "}
                  {money(payableTotal, "INR")}
                </h2>

                <p style={{ fontSize: 13 }}>
                  {t(
                    "Estimated total including delivery. Tax calculation is not enabled yet. Final amount is calculated securely by the server.",
                    "डिलीवरी सहित अनुमानित कुल राशि। टैक्स की गणना अभी चालू नहीं है। अंतिम राशि सर्वर द्वारा सुरक्षित रूप से तय की जाती है।"
                  )}
                </p>
              </div>
            ) : (
              <p style={{ color: "#b91c1c" }}>
                {t(
                  "Only domestic INR retail checkout is supported.",
                  "अभी केवल भारत में रुपये वाले रिटेल ऑर्डर उपलब्ध हैं।"
                )}
              </p>
            )}
          </>
        )}

                <p style={{ fontSize: 13 }}>
          {t(
            "No online payment will be collected.",
            "कोई ऑनलाइन भुगतान नहीं लिया जाएगा।"
          )}
        </p>
      </div>
    );
  }

  // END OF PART 2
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

        <h1>DRONA SAJIVANI</h1>

        <p>
          {t("Guest Checkout", "गेस्ट चेकआउट")}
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
            "COD ordering is currently under testing.",
            "COD ऑर्डर की टेस्टिंग अभी जारी है।"
          )}
        </p>

        {orderNumber ? (
          <div
            style={{
              background: "#e8f5e9",
              border: `2px solid ${green}`,
              borderRadius: 15,
              padding: 25,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 50 }}>
              ✅
            </div>

            <h2>
              {t(
                "Order Placed Successfully!",
                "ऑर्डर सफलतापूर्वक दर्ज हो गया!"
              )}
            </h2>

            <p>
              {t(
                "Thank you for shopping with DRONA SAJIVANI.",
                "DRONA SAJIVANI से खरीदारी करने के लिए धन्यवाद।"
              )}
            </p>

            <h3>
              {t("Order Number", "ऑर्डर नंबर")}:
              {" #"}{orderNumber}
            </h3>

            <h2 style={{ color: green }}>
              {money(orderTotal, "INR")}
            </h2>

            <p>
              {t(
                "Cash on Delivery",
                "डिलीवरी पर भुगतान"
              )}
            </p>

            <p>
              {t(
                "Order Status: Pending Confirmation",
                "ऑर्डर की स्थिति: पुष्टि का इंतजार"
              )}
            </p>

            <Link
              href="/"
              style={{
                ...buttonStyle,
                display: "block",
                boxSizing: "border-box",
                textDecoration: "none",
              }}
            >
              {t(
                "Continue Shopping",
                "खरीदारी जारी रखें"
              )}
            </Link>
          </div>
        ) : pendingOrder ? (
          <div
            style={{
              background: "#fff8e5",
              padding: 20,
              borderRadius: 12,
            }}
          >
            <h3>
              {t(
                "Order Request Pending",
                "ऑर्डर अनुरोध लंबित है"
              )}
            </h3>

            <p>
              {t(
                "Retry the same request to confirm your order result.",
                "ऑर्डर का परिणाम जानने के लिए उसी अनुरोध का दोबारा प्रयास करें।"
              )}
            </p>

            {orderError && (
              <p style={{ color: "#b91c1c" }}>
                {orderError}
              </p>
            )}

            <button
              type="button"
              onClick={placeOrder}
              disabled={placingOrder}
              style={{
                ...buttonStyle,
                opacity: placingOrder ? 0.5 : 1,
              }}
            >
              {placingOrder
                ? t("Processing...", "प्रक्रिया जारी है...")
                : t("Retry Order", "दोबारा प्रयास करें")}
            </button>
          </div>
        ) : !review ? (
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

            {/* END OF PART 3A */}
                        <h3>
              💳 {t("Payment Method", "भुगतान का तरीका")}
            </h3>

            <select
              style={inputStyle}
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              <option value="COD">
                {t("Cash on Delivery", "डिलीवरी पर भुगतान")}
              </option>

              <option value="UPI" disabled>
                UPI - Coming Soon
              </option>

              <option value="Card" disabled>
                Debit / Credit Card - Coming Soon
              </option>

              <option value="Net Banking" disabled>
                Net Banking - Coming Soon
              </option>

              <option value="International" disabled>
                International Payment - Coming Soon
              </option>
            </select>

            <button
              type="submit"
              disabled={
                loading || !!error || items.length === 0
              }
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
              {t("Review Your Order", "अपने ऑर्डर की समीक्षा करें")}
            </h3>

            {renderOrderSummary()}

            {/* END OF PART 3B */}
                        <p>
              <strong>{t("Name", "नाम")}:</strong> {name}
            </p>

            <p>
              <strong>{t("Mobile", "मोबाइल")}:</strong> {mobile}
            </p>

            <p>
              <strong>Email:</strong> {email || "—"}
            </p>

            <p>
              <strong>{t("Address", "पता")}:</strong> {address}
            </p>

            <p>
              <strong>{t("City", "शहर")}:</strong> {city}
            </p>

            <p>
              <strong>{t("State", "राज्य")}:</strong> {state}
            </p>

            <p>
              <strong>PIN:</strong> {pincode}
            </p>

            <p>
              <strong>{t("Payment", "भुगतान")}:</strong> COD
            </p>

            {orderError && (
              <p style={{ color: "#b91c1c" }}>
                {orderError}
              </p>
            )}

            <button
              type="button"
              onClick={placeOrder}
              disabled={
                placingOrder ||
                loading ||
                !!error ||
                items.length === 0 ||
                payment !== "COD"
              }
              style={{
                ...buttonStyle,
                marginBottom: 12,
              }}
            >
              {placingOrder
                ? t("Placing Order...", "ऑर्डर भेजा जा रहा है...")
                : t("Place Order", "ऑर्डर करें")}
            </button>

            <button
              type="button"
              disabled={placingOrder}
              style={{
                ...buttonStyle,
                background: gold,
                color: "#173b27",
              }}
              onClick={() => {
                setOrderError("");
                setReview(false);
              }}
            >
              {t("Edit Details", "जानकारी बदलें")}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

// END OF PART 3
