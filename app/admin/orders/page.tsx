"use client";

import {
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";
import PaymentAuditHistory from "./PaymentAuditHistory";

type OrderItem = {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number | null;
  currency: string;
};

type Order = {
  id: string;
  order_number: number;
  customer_name: string;
  mobile: string;
  email: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  currency: string;
  subtotal: number;
  shipping_charge: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  status: string;
  created_at: string;
};

type NextStatus =
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

type SearchParams = {
  search: string;
  status: string;
  page: number;
  pageSize: number;
};

type SearchResult = {
  success: boolean;
  orders: Order[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_previous: boolean;
  has_next: boolean;
};

const statuses = [
  "all",
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

const orderStatusHindi: Record<string, string> = {
  all: "सभी",
  pending: "लंबित",
  confirmed: "स्वीकृत",
  shipped: "भेजा गया",
  delivered: "डिलीवरी पूर्ण",
  cancelled: "रद्द",
};

const paymentStatusHindi: Record<string, string> = {
  pending: "भुगतान लंबित",
  paid: "भुगतान प्राप्त",
  failed: "भुगतान असफल",
  refunded: "भुगतान वापस किया गया",
};

function money(value: number, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

export default function AdminOrders() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [ready, setReady] = useState(false);
  const [hi, setHi] = useState(true);
  const [msg, setMsg] = useState("");
  const [accessError, setAccessError] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [hasNext, setHasNext] = useState(false);

  const [loadingOrders, setLoadingOrders] = useState(true);
  const [searchError, setSearchError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState(false);

  const [selected, setSelected] =
    useState<string | null>(null);

  const [auditRefreshVersions, setAuditRefreshVersions] =
    useState<Record<string, number>>({});

  const actionLock = useRef(false);
  const itemRequest = useRef(0);
  const orderRequest = useRef(0);

  const currentQuery = useRef<SearchParams>({
    search: "",
    status: "all",
    page: 1,
    pageSize: 20,
  });

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  function orderStatusLabel(status: string) {
    return hi
      ? orderStatusHindi[status] || status
      : status.toUpperCase();
  }

  function paymentStatusLabel(status: string) {
    return hi
      ? paymentStatusHindi[status] || status
      : status.toUpperCase();
  }

  function paymentMethodLabel(method: string) {
    if (method === "COD") {
      return t(
        "Cash on Delivery (COD)",
        "डिलीवरी पर भुगतान (COD)"
      );
    }

    return method;
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString(
      hi ? "hi-IN" : "en-IN",
      {
        timeZone: "Asia/Kolkata",
      }
    );
  }

  const loadOrders = useCallback(
    async (params: SearchParams) => {
      const request = ++orderRequest.current;

      setLoadingOrders(true);
      setSearchError(false);

      try {
        const db = createClient();

        let requestedPage = params.page;

        const fetchPage = async (targetPage: number) => {
          const { data, error } = await db.rpc(
            "admin_search_orders",
            {
              p_search: params.search.trim(),
              p_status: params.status,
              p_page: targetPage,
              p_page_size: params.pageSize,
            }
          );

          if (error) throw error;

          const result = data as SearchResult;

          if (
            !result ||
            result.success !== true ||
            !Array.isArray(result.orders)
          ) {
            throw new Error("Order search failed");
          }

          return result;
        };

        let result = await fetchPage(requestedPage);

        if (request !== orderRequest.current) return;

        const lastPage = Math.max(
          1,
          Number(result.total_pages)
        );

        if (requestedPage > lastPage) {
          requestedPage = lastPage;
          result = await fetchPage(requestedPage);
        }

        if (request !== orderRequest.current) return;

        currentQuery.current = {
          ...params,
          page: requestedPage,
        };

        setPage(requestedPage);
        setOrders(result.orders);
        setTotalCount(Number(result.total_count));
        setTotalPages(Number(result.total_pages));
        setHasPrevious(result.has_previous === true);
        setHasNext(result.has_next === true);

        setSelected(previous => {
          if (
            previous &&
            !result.orders.some(o => o.id === previous)
          ) {
            return null;
          }

          return previous;
        });
      } catch (error) {
        if (request !== orderRequest.current) return;

        setSearchError(true);
        throw error;
      } finally {
        if (request === orderRequest.current) {
          setLoadingOrders(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      try {
        const db = createClient();

        const { data: admin, error } =
          await db.rpc("is_admin");

        if (!active) return;

        if (error || admin !== true) {
          router.replace("/admin/login");
          return;
        }

        setReady(true);
      } catch {
        if (active) {
          setAccessError(true);
        }
      }
    }

    void checkAdmin();

    return () => {
      active = false;
      orderRequest.current++;
      itemRequest.current++;
    };
  }, [router]);

  useEffect(() => {
    if (!ready) return;

    const timer = window.setTimeout(() => {
      void loadOrders(currentQuery.current).catch(
        () => {}
      );
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    ready,
    search,
    filter,
    page,
    pageSize,
    loadOrders,
  ]);

  function changeQuery(params: SearchParams) {
    if (actionLock.current) return;

    orderRequest.current++;
    itemRequest.current++;

    currentQuery.current = params;

    setSearch(params.search);
    setFilter(params.status);
    setPage(params.page);
    setPageSize(params.pageSize);

    setSelected(null);
    setItems([]);
    setLoadingItems(false);
    setItemsError(false);
    setMsg("");
    setSearchError(false);
    setLoadingOrders(true);
  }

  async function refreshOrders() {
    await loadOrders(currentQuery.current);
  }

  async function updateStatus(
    order: Order,
    newStatus: NextStatus
  ) {
    if (actionLock.current || loadingOrders || searchError) {
      return;
    }

    const allowed =
      (order.status === "pending" &&
        ["confirmed", "cancelled"].includes(newStatus)) ||
      (order.status === "confirmed" &&
        ["shipped", "cancelled"].includes(newStatus)) ||
      (order.status === "shipped" &&
        newStatus === "delivered");

    if (!allowed) {
      setMsg(
        t(
          "Invalid order status change.",
          "ऑर्डर की स्थिति बदलना संभव नहीं है।"
        )
      );
      return;
    }

    const question =
      newStatus === "cancelled"
        ? t(
            `Cancel Order #${order.order_number}? Stock will be restored.`,
            `ऑर्डर #${order.order_number} रद्द करें? स्टॉक वापस जुड़ जाएगा।`
          )
        : t(
            `Change Order #${order.order_number} to ${newStatus.toUpperCase()}?`,
            `ऑर्डर #${order.order_number} की स्थिति "${orderStatusLabel(newStatus)}" करें?`
          );

    if (!window.confirm(question)) return;

    actionLock.current = true;
    setBusy(order.id);
    setMsg("");

    let updated = false;

    try {
      const db = createClient();

      const { data, error } = await db.rpc(
        "admin_update_order_status",
        {
          p_order_id: order.id,
          p_new_status: newStatus,
        }
      );

      if (error) throw error;

      if (!data || data.success !== true) {
        throw new Error("Order update failed");
      }

      updated = true;

      setOrders(previous =>
        previous.map(o =>
          o.id === order.id
            ? { ...o, status: data.status }
            : o
        )
      );

      await refreshOrders();

      setMsg(
        t(
          `Order #${order.order_number}: ${data.status.toUpperCase()}`,
          `ऑर्डर #${order.order_number}: ${orderStatusLabel(data.status)}`
        )
      );
    } catch {
      setMsg(
        updated
          ? t(
              "Order updated. Please refresh orders.",
              "ऑर्डर अपडेट हो गया है। ऑर्डर रिफ्रेश करें।"
            )
          : t(
              "Unable to verify order update. Refresh before retrying.",
              "ऑर्डर अपडेट की पुष्टि नहीं हुई। दोबारा प्रयास से पहले रिफ्रेश करें।"
            )
      );

      if (!updated) {
        setSearchError(true);
      }
    } finally {
      actionLock.current = false;
      setBusy(null);
    }
  }

  async function markPaymentReceived(order: Order) {
    if (actionLock.current || loadingOrders || searchError) {
      return;
    }

    if (
      order.status !== "delivered" ||
      order.payment_method !== "COD" ||
      order.payment_status !== "pending"
    ) {
      setMsg(
        t(
          "Payment update is not allowed.",
          "भुगतान अपडेट करने की अनुमति नहीं है।"
        )
      );
      return;
    }

    const amount = money(
      order.total_amount,
      order.currency
    );

    const confirmed = window.confirm(
      t(
        `Confirm that ${amount} has actually been received for Order #${order.order_number}?`,
        `क्या ऑर्डर #${order.order_number} का ${amount} भुगतान वास्तव में प्राप्त हो चुका है?`
      )
    );

    if (!confirmed) return;

    actionLock.current = true;
    setBusy(order.id);
    setMsg("");

    let updated = false;

    try {
      const db = createClient();

      const { data, error } = await db.rpc(
        "admin_mark_cod_paid",
        {
          p_order_id: order.id,
        }
      );

      if (error) throw error;

      if (
        !data ||
        data.success !== true ||
        data.payment_status !== "paid"
      ) {
        throw new Error("Payment update failed");
      }

      updated = true;

      setOrders(previous =>
        previous.map(o =>
          o.id === order.id
            ? { ...o, payment_status: "paid" }
            : o
        )
      );

      setAuditRefreshVersions(previous => ({
        ...previous,
        [order.id]: (previous[order.id] ?? 0) + 1,
      }));

      await refreshOrders();

      setMsg(
        data.changed === false
          ? t(
              `Order #${order.order_number}: Payment already recorded.`,
              `ऑर्डर #${order.order_number}: भुगतान पहले से दर्ज है।`
            )
          : t(
              `Order #${order.order_number}: Payment received ${amount}.`,
              `ऑर्डर #${order.order_number}: ${amount} भुगतान प्राप्त हुआ।`
            )
      );
    } catch {
      setMsg(
        updated
          ? t(
              "Payment recorded. Please refresh orders.",
              "भुगतान दर्ज हो गया है। ऑर्डर रिफ्रेश करें।"
            )
          : t(
              "Unable to verify payment update. Refresh before retrying.",
              "भुगतान अपडेट की पुष्टि नहीं हुई। दोबारा प्रयास से पहले रिफ्रेश करें।"
            )
      );

      if (!updated) {
        setSearchError(true);
      }
    } finally {
      actionLock.current = false;
      setBusy(null);
    }
  }

  async function viewItems(id: string) {
    const request = ++itemRequest.current;

    setSelected(id);
    setItems([]);
    setItemsError(false);
    setLoadingItems(true);

    try {
      const db = createClient();

      const { data, error } = await db
        .from("order_items")
        .select(
          "id,order_id,product_id,product_name,unit_price,quantity,subtotal,currency"
        )
        .eq("order_id", id);

      if (error) throw error;

      if (request !== itemRequest.current) return;

      setItems((data || []) as OrderItem[]);
    } catch {
      if (request === itemRequest.current) {
        setItemsError(true);
      }
    } finally {
      if (request === itemRequest.current) {
        setLoadingItems(false);
      }
    }
  }

  const btn = {
    background: "#15803d",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
    margin: 4,
    cursor: "pointer",
  };

  const cancelBtn = {
    ...btn,
    background: "#dc2626",
  };

  const shipBtn = {
    ...btn,
    background: "#2563eb",
  };

  const paymentBtn = {
    ...btn,
    background: "#047857",
  };

  const disabledBtn = {
    ...btn,
    opacity: 0.5,
    cursor: "not-allowed",
  };

  const card = {
    background: "white",
    padding: 16,
    marginBottom: 15,
    borderRadius: 12,
    border: "1px solid #dcfce7",
    overflowWrap: "anywhere" as const,
  };

  const input = {
    padding: 12,
    width: "100%",
    borderRadius: 8,
    border: "1px solid #86efac",
    marginBottom: 12,
    boxSizing: "border-box" as const,
  };

  const actionsDisabled =
    busy !== null || loadingOrders || searchError;

  const previousDisabled =
    actionsDisabled || !hasPrevious;

  const nextDisabled =
    actionsDisabled || !hasNext;

  function pagination() {
    return (
      <div
        style={{
          textAlign: "center",
          padding: 12,
          marginBottom: 12,
        }}
      >
        <p>
          {t("Page", "पेज")}{" "}
          {totalPages === 0 ? 0 : page}{" "}
          {t("of", "/")}{" "}
          {totalPages}
        </p>

        <button
          style={previousDisabled ? disabledBtn : btn}
          disabled={previousDisabled}
          onClick={() =>
            changeQuery({
              ...currentQuery.current,
              page: Math.max(1, page - 1),
            })
          }
        >
          {t("← Previous", "← पिछला पेज")}
        </button>

        <button
          style={nextDisabled ? disabledBtn : btn}
          disabled={nextDisabled}
          onClick={() =>
            changeQuery({
              ...currentQuery.current,
              page: page + 1,
            })
          }
        >
          {t("Next →", "अगला पेज →")}
        </button>
      </div>
    );
  }

  if (!ready) {
    return (
      <main style={{ padding: 25 }}>
        {accessError
          ? t(
              "Unable to check admin access. Refresh the page.",
              "एडमिन की अनुमति की जाँच नहीं हुई। पेज रिफ्रेश करें।"
            )
          : t(
              "Checking admin access...",
              "एडमिन की अनुमति की जाँच हो रही है..."
            )}
      </main>
    );
  }

  return (
    <main
      lang={hi ? "hi" : "en"}
      style={{
        background: "#f0fdf4",
        minHeight: "100vh",
        padding: 20,
        color: "#14532d",
      }}
    >
      <h1>DRONA SAJIVANI</h1>

      <h2>
        {t("Order Management", "ऑर्डर प्रबंधन")}
      </h2>

      <Link href="/admin/dashboard">
        {t("← Admin Dashboard", "← एडमिन डैशबोर्ड")}
      </Link>

      <button
        style={busy !== null ? disabledBtn : btn}
        disabled={busy !== null}
        onClick={() => {
          setHi(!hi);
          setMsg("");
        }}
      >
        {hi ? "English" : "हिंदी"}
      </button>

      <div style={card}>
        <h3>
          {t(
            "Advanced Order Search",
            "एडवांस ऑर्डर खोज"
          )}
        </h3>

        <input
          style={input}
          value={search}
          maxLength={100}
          disabled={busy !== null}
          onChange={e =>
            changeQuery({
              ...currentQuery.current,
              search: e.target.value,
              page: 1,
            })
          }
          aria-label={t(
            "Search orders",
            "ऑर्डर खोजें"
          )}
          placeholder={t(
            "Search order, customer or mobile",
            "ऑर्डर, ग्राहक या मोबाइल खोजें"
          )}
        />

        <label>
          {t("Order Status", "ऑर्डर की स्थिति")}
        </label>

        <select
          style={input}
          value={filter}
          disabled={busy !== null}
          aria-label={t(
            "Filter by order status",
            "ऑर्डर की स्थिति के अनुसार चुनें"
          )}
          onChange={e =>
            changeQuery({
              ...currentQuery.current,
              status: e.target.value,
              page: 1,
            })
          }
        >
          {statuses.map(status => (
            <option key={status} value={status}>
              {orderStatusLabel(status)}
            </option>
          ))}
        </select>

        <label>
          {t("Orders per page", "प्रति पेज ऑर्डर")}
        </label>

        <select
          style={input}
          value={pageSize}
          disabled={busy !== null}
          aria-label={t(
            "Orders per page",
            "प्रति पेज ऑर्डर"
          )}
          onChange={e =>
            changeQuery({
              ...currentQuery.current,
              pageSize: Number(e.target.value),
              page: 1,
            })
          }
        >
          <option value={20}>20</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>

        <button
          style={busy !== null ? disabledBtn : btn}
          disabled={busy !== null}
          onClick={() => {
            const params: SearchParams = {
              search: "",
              status: "all",
              page: 1,
              pageSize: 20,
            };

            changeQuery(params);

            void loadOrders(params).catch(() => {});
          }}
        >
          {t("Reset Search", "खोज रीसेट करें")}
        </button>

        <button
          style={
            busy !== null || loadingOrders
              ? disabledBtn
              : btn
          }
          disabled={busy !== null || loadingOrders}
          onClick={() => {
            setMsg("");
            void refreshOrders().catch(() => {});
          }}
        >
          {t("Refresh Orders", "ऑर्डर रिफ्रेश करें")}
        </button>
      </div>

      {loadingOrders && (
        <p role="status">
          {t(
            "Loading orders...",
            "ऑर्डर लोड हो रहे हैं..."
          )}
        </p>
      )}

      {searchError && (
        <div
          role="alert"
          style={{
            ...card,
            color: "#dc2626",
          }}
        >
          {t(
            "Unable to load or verify orders. Refresh before continuing.",
            "ऑर्डर लोड या सत्यापित नहीं हुए। आगे बढ़ने से पहले रिफ्रेश करें।"
          )}
        </div>
      )}

      {!loadingOrders && !searchError && (
        <>
          <div style={card}>
            <h3>
              {t(
                "Total Matching Orders",
                "कुल मिलान वाले ऑर्डर"
              )}:{" "}
              {totalCount}
            </h3>

            <p>
              {t(
                "Orders on Current Page",
                "वर्तमान पेज के ऑर्डर"
              )}:{" "}
              {orders.length}
            </p>

            <p>
              {t("Total Pages", "कुल पेज")}:{" "}
              {totalPages}
            </p>
          </div>

          <div style={card}>
            <h3>
              {t(
                "Current Page Order Summary",
                "वर्तमान पेज का ऑर्डर सारांश"
              )}
            </h3>

            {statuses.slice(1).map(status => (
              <p key={status}>
                {orderStatusLabel(status)}:{" "}
                {
                  orders.filter(
                    o => o.status === status
                  ).length
                }
              </p>
            ))}
          </div>

          <div style={card}>
            <h3>
              {t(
                "Current Page COD Payment Summary",
                "वर्तमान पेज का COD भुगतान सारांश"
              )}
            </h3>

            <p>
              {t(
                "Paid COD Orders",
                "भुगतान प्राप्त ऑर्डर"
              )}:{" "}
              {
                orders.filter(
                  o =>
                    o.payment_method === "COD" &&
                    o.payment_status === "paid"
                ).length
              }
            </p>

            <p>
              {t(
                "Delivered COD Payment Pending",
                "डिलीवर हुए ऑर्डर का बाकी भुगतान"
              )}:{" "}
              {
                orders.filter(
                  o =>
                    o.payment_method === "COD" &&
                    o.status === "delivered" &&
                    o.payment_status === "pending"
                ).length
              }
            </p>

            <small>
              {t(
                "Summary of current page orders only.",
                "केवल वर्तमान पेज के ऑर्डर का सारांश।"
              )}
            </small>
          </div>

          {pagination()}
        </>
      )}

      <p role="status">{msg}</p>

      {!loadingOrders &&
        !searchError &&
        orders.length === 0 && (
          <p>
            {t(
              "No orders found.",
              "कोई ऑर्डर नहीं मिला।"
            )}
          </p>
        )}

      <div
        aria-busy={loadingOrders}
        style={{
          display:
            loadingOrders || searchError
              ? "none"
              : "block",
        }}
      >
        {orders.map(order => (
          <div key={order.id} style={card}>
            <h2>
              {t("Order", "ऑर्डर")} #{order.order_number}
            </h2>

            <p>
              {t(
                "Date & Time (IST)",
                "तारीख और समय (IST)"
              )}:{" "}
              {formatDate(order.created_at)}
            </p>

            <p>
              {t("Customer", "ग्राहक")}:{" "}
              {order.customer_name}
            </p>

            <p>
              {t("Mobile", "मोबाइल")}:{" "}
              {order.mobile}
            </p>

            <p>
              {t("Email", "ईमेल")}:{" "}
              {order.email || "—"}
            </p>

            <h3>
              {t(
                "Delivery Address",
                "डिलीवरी का पता"
              )}
            </h3>

            <p>{order.address}</p>

            <p>
              {order.city}, {order.state}
            </p>

            <p>
              {order.pincode}, {order.country}
            </p>

            <hr />

            <p>
              {t("Subtotal", "उप-योग")}:{" "}
              {money(order.subtotal, order.currency)}
            </p>

            <p>
              {t("Shipping", "डिलीवरी शुल्क")}:{" "}
              {money(
                order.shipping_charge,
                order.currency
              )}
            </p>

            <p>
              {t("Tax", "कर")}:{" "}
              {money(order.tax_amount, order.currency)}
            </p>

            <h3>
              {t("Total", "कुल राशि")}:{" "}
              {money(
                order.total_amount,
                order.currency
              )}
            </h3>

            <p>
              {t(
                "Payment Method",
                "भुगतान का तरीका"
              )}:{" "}
              {paymentMethodLabel(order.payment_method)}
            </p>

            <p>
              {t(
                "Payment Status",
                "भुगतान की स्थिति"
              )}:{" "}
              <strong
                style={{
                  color:
                    order.payment_status === "paid"
                      ? "#15803d"
                      : "#b45309",
                }}
              >
                {paymentStatusLabel(
                  order.payment_status
                )}
              </strong>
            </p>

            <p>
              {t(
                "Order Status",
                "ऑर्डर की स्थिति"
              )}:{" "}
              <strong>
                {orderStatusLabel(order.status)}
              </strong>
            </p>

            {order.status === "pending" && (
              <button
                style={
                  actionsDisabled ? disabledBtn : btn
                }
                disabled={actionsDisabled}
                onClick={() =>
                  updateStatus(order, "confirmed")
                }
              >
                {t(
                  "Confirm Order",
                  "ऑर्डर स्वीकार करें"
                )}
              </button>
            )}

            {order.status === "confirmed" && (
              <button
                style={
                  actionsDisabled
                    ? disabledBtn
                    : shipBtn
                }
                disabled={actionsDisabled}
                onClick={() =>
                  updateStatus(order, "shipped")
                }
              >
                {t("Ship Order", "ऑर्डर भेजें")}
              </button>
            )}

            {order.status === "shipped" && (
              <button
                style={
                  actionsDisabled ? disabledBtn : btn
                }
                disabled={actionsDisabled}
                onClick={() =>
                  updateStatus(order, "delivered")
                }
              >
                {t(
                  "Mark Delivered",
                  "डिलीवरी पूरी करें"
                )}
              </button>
            )}

            {["pending", "confirmed"].includes(
              order.status
            ) && (
              <button
                style={
                  actionsDisabled
                    ? disabledBtn
                    : cancelBtn
                }
                disabled={actionsDisabled}
                onClick={() =>
                  updateStatus(order, "cancelled")
                }
              >
                {t(
                  "Cancel Order",
                  "ऑर्डर रद्द करें"
                )}
              </button>
            )}

            {order.status === "cancelled" && (
              <p style={{ color: "#dc2626" }}>
                {t(
                  "Order Cancelled",
                  "ऑर्डर रद्द हो चुका है"
                )}
              </p>
            )}

            {order.status === "delivered" && (
              <p style={{ color: "#15803d" }}>
                {t(
                  "Order Delivered",
                  "ऑर्डर की डिलीवरी पूरी हो चुकी है"
                )}
              </p>
            )}

            {order.status === "delivered" &&
              order.payment_method === "COD" &&
              order.payment_status === "pending" && (
                <button
                  style={
                    actionsDisabled
                      ? disabledBtn
                      : paymentBtn
                  }
                  disabled={actionsDisabled}
                  onClick={() =>
                    markPaymentReceived(order)
                  }
                >
                  {t(
                    "Mark Payment Received",
                    "भुगतान प्राप्त हुआ"
                  )}
                </button>
              )}

            {order.payment_status === "paid" && (
              <p
                style={{
                  color: "#15803d",
                  fontWeight: "bold",
                }}
              >
                {t(
                  "Payment Received",
                  "भुगतान प्राप्त हो चुका है"
                )}{" "}
                ✓
              </p>
            )}

            <PaymentAuditHistory
              orderId={order.id}
              orderNumber={order.order_number}
              hi={hi}
              refreshVersion={
                auditRefreshVersions[order.id] ?? 0
              }
            />

            {busy === order.id && (
              <p>
                {t(
                  "Updating...",
                  "अपडेट हो रहा है..."
                )}
              </p>
            )}

            <button
              style={btn}
              onClick={() => {
                if (selected === order.id) {
                  itemRequest.current++;
                  setSelected(null);
                  setItems([]);
                  setLoadingItems(false);
                  setItemsError(false);
                } else {
                  void viewItems(order.id);
                }
              }}
            >
              {selected === order.id
                ? t(
                    "Hide Products",
                    "प्रोडक्ट छिपाएं"
                  )
                : t(
                    "View Products",
                    "प्रोडक्ट देखें"
                  )}
            </button>

            {selected === order.id && (
              <div
                style={{
                  background: "#f0fdf4",
                  padding: 12,
                  borderRadius: 8,
                  marginTop: 12,
                }}
              >
                {loadingItems && (
                  <p>
                    {t(
                      "Loading products...",
                      "प्रोडक्ट लोड हो रहे हैं..."
                    )}
                  </p>
                )}

                {itemsError && (
                  <p style={{ color: "#dc2626" }}>
                    {t(
                      "Unable to load products. Please retry.",
                      "प्रोडक्ट लोड नहीं हुए। दोबारा प्रयास करें।"
                    )}
                  </p>
                )}

                {!loadingItems &&
                  !itemsError &&
                  items.length === 0 && (
                    <p>
                      {t(
                        "No products to display.",
                        "दिखाने के लिए कोई प्रोडक्ट नहीं है।"
                      )}
                    </p>
                  )}

                {items
                  .filter(i => i.order_id === order.id)
                  .map(item => (
                    <div key={item.id}>
                      <h4>{item.product_name}</h4>

                      <p>
                        {t("Quantity", "मात्रा")}:{" "}
                        {item.quantity}
                      </p>

                      <p>
                        {t(
                          "Unit Price",
                          "प्रति यूनिट मूल्य"
                        )}:{" "}
                        {money(
                          item.unit_price,
                          item.currency
                        )}
                      </p>

                      <p>
                        {t("Total", "कुल राशि")}:{" "}
                        {money(
                          item.subtotal ??
                            item.unit_price *
                              item.quantity,
                          item.currency
                        )}
                      </p>

                      <hr />
                    </div>
                  ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {!loadingOrders &&
        !searchError &&
        totalPages > 1 &&
        pagination()}

      <p>© DRONA SAJIVANI</p>
    </main>
  );
             }
