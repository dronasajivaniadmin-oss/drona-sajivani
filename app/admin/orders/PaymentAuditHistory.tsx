"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";

import { createClient } from "../../../lib/supabase";

type AuditRecord = {
  id: string;
  order_id: string;
  admin_id: string;
  old_status: string;
  new_status: string;
  amount: number;
  currency: string;
  payment_method: string;
  created_at: string;
};

type Props = {
  orderId: string;
  orderNumber: number;
  hi: boolean;
  refreshVersion?: number;
};

const paymentStatusHindi: Record<string, string> = {
  pending: "भुगतान लंबित",
  paid: "भुगतान प्राप्त",
  failed: "भुगतान असफल",
  refunded: "भुगतान वापस किया गया",
};

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default function PaymentAuditHistory({
  orderId,
  orderNumber,
  hi,
  refreshVersion = 0,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const [records, setRecords] =
    useState<AuditRecord[]>([]);

  const requestId = useRef(0);

  const lastRefreshVersion =
    useRef(refreshVersion);

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  function paymentStatusLabel(status: string) {
    return hi
      ? paymentStatusHindi[status.toLowerCase()] ||
          status
      : status.toUpperCase();
  }

  function paymentMethodLabel(method: string) {
    if (method.toUpperCase() === "COD") {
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

  const loadHistory = useCallback(async () => {
    const currentRequest = ++requestId.current;

    setOpen(true);
    setLoading(true);
    setFailed(false);
    setRecords([]);

    try {
      const db = createClient();

      const { data: admin, error: adminError } =
        await db.rpc("is_admin");

      if (adminError || admin !== true) {
        throw new Error("Admin access required");
      }

      if (currentRequest !== requestId.current) {
        return;
      }

      const { data, error } = await db
        .from("payment_audit_logs")
        .select(
          "id,order_id,admin_id,old_status,new_status,amount,currency,payment_method,created_at"
        )
        .eq("order_id", orderId)
        .order("created_at", {
          ascending: false,
        })
        .limit(100);

      if (error) throw error;

      if (currentRequest !== requestId.current) {
        return;
      }

      setRecords((data || []) as AuditRecord[]);
    } catch {
      if (currentRequest === requestId.current) {
        setFailed(true);
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, [orderId]);

  useEffect(() => {
    if (
      lastRefreshVersion.current === refreshVersion
    ) {
      return;
    }

    lastRefreshVersion.current = refreshVersion;

    if (open) {
      void loadHistory();
    }
  }, [refreshVersion, open, loadHistory]);

  useEffect(() => {
    return () => {
      requestId.current++;
    };
  }, []);

  function closeHistory() {
    requestId.current++;
    setOpen(false);
    setLoading(false);
    setFailed(false);
    setRecords([]);
  }

  const btn = {
    background: "#4338ca",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
    margin: 4,
    cursor: "pointer",
  };

  return (
    <div
      lang={hi ? "hi" : "en"}
      style={{ marginTop: 12 }}
    >
      <button
        type="button"
        style={btn}
        aria-expanded={open}
        onClick={() => {
          if (open) {
            closeHistory();
          } else {
            void loadHistory();
          }
        }}
      >
        {open
          ? t(
              "Hide Payment History",
              "भुगतान रिकॉर्ड छिपाएं"
            )
          : t(
              "Payment Audit History",
              "भुगतान का रिकॉर्ड देखें"
            )}
      </button>

      {open && (
        <section
          style={{
            background: "#eef2ff",
            padding: 15,
            borderRadius: 10,
            marginTop: 10,
            border: "1px solid #c7d2fe",
            overflowWrap: "anywhere",
          }}
        >
          <h3>
            {t(
              "Payment Audit History",
              "भुगतान का रिकॉर्ड"
            )}
          </h3>

          <p>
            {t("Order", "ऑर्डर")} #{orderNumber}
          </p>

          {loading && (
            <p role="status">
              {t(
                "Loading payment history...",
                "भुगतान रिकॉर्ड लोड हो रहा है..."
              )}
            </p>
          )}

          {!loading && failed && (
            <p
              role="alert"
              style={{ color: "#b91c1c" }}
            >
              {t(
                "Unable to load payment history.",
                "भुगतान रिकॉर्ड लोड नहीं हुआ।"
              )}
            </p>
          )}

          {!loading &&
            !failed &&
            records.length === 0 && (
              <p>
                {t(
                  "No payment audit records found. Older payments may have been recorded before audit logging was enabled.",
                  "कोई भुगतान ऑडिट रिकॉर्ड नहीं मिला। पुराने भुगतान ऑडिट सुविधा शुरू होने से पहले दर्ज हुए हो सकते हैं।"
                )}
              </p>
            )}

          {!loading && !failed && (
            <p>
              {t(
                "Loaded Audit Records",
                "लोड किए गए भुगतान रिकॉर्ड"
              )}
              : {records.length}
            </p>
          )}

          {records.map(record => (
            <div
              key={record.id}
              style={{
                background: "white",
                padding: 12,
                marginBottom: 12,
                borderRadius: 8,
              }}
            >
              <h3 style={{ color: "#15803d" }}>
                {money(
                  record.amount,
                  record.currency
                )}
              </h3>

              <p>
                {t(
                  "Payment Method",
                  "भुगतान का तरीका"
                )}
                :{" "}
                {paymentMethodLabel(
                  record.payment_method
                )}
              </p>

              <p>
                {t(
                  "Previous Status",
                  "पुरानी स्थिति"
                )}
                :{" "}
                {paymentStatusLabel(
                  record.old_status
                )}
              </p>

              <p>
                {t(
                  "New Status",
                  "नई स्थिति"
                )}
                :{" "}
                {paymentStatusLabel(
                  record.new_status
                )}
              </p>

              <p>
                {t("Admin ID", "एडमिन आईडी")}:{" "}
                {record.admin_id}
              </p>

              <p>
                {t(
                  "Date and Time (IST)",
                  "तारीख और समय (IST)"
                )}
                :{" "}
                {formatDate(record.created_at)}
              </p>

              <p>
                {t(
                  "Audit Record ID",
                  "ऑडिट रिकॉर्ड आईडी"
                )}
                : {record.id}
              </p>
            </div>
          ))}

          <button
            type="button"
            style={btn}
            disabled={loading}
            onClick={() => {
              void loadHistory();
            }}
          >
            {t(
              "Refresh History",
              "रिकॉर्ड रिफ्रेश करें"
            )}
          </button>

          <p>
            <small>
              {t(
                "Read-only history. Latest 100 records.",
                "केवल देखने की सुविधा। नवीनतम 100 रिकॉर्ड।"
              )}
            </small>
          </p>
        </section>
      )}
    </div>
  );
}
