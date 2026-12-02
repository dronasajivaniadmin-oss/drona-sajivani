"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

export default function AdminLogin() {
  const router = useRouter();
  const [hi, setHi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) => hi ? hindi : en;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: String(form.get("email")).trim(),
          password: String(form.get("password")),
        });

      if (loginError) {
        setMessage(t("Invalid login", "ईमेल या पासवर्ड गलत है"));
        return;
      }

      const { data, error } = await supabase.rpc("is_admin");

      if (error || data !== true) {
        await supabase.auth.signOut();
        setMessage(t("Access denied", "प्रवेश की अनुमति नहीं है"));
        return;
      }

      router.replace("/admin/dashboard");
    } catch {
      setMessage(t("Login failed", "लॉगिन नहीं हुआ"));
    } finally {
      setLoading(false);
    }
  }

  const input = {
    width: "100%",
    padding: 12,
    marginBottom: 15,
    border: "1px solid #ccc",
    borderRadius: 8,
    boxSizing: "border-box" as const,
  };

  const button = {
    background: "#15803d",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
  };

  return (
    <main style={{background:"#f0fdf4",minHeight:"100vh",padding:20,color:"#14532d"}}>
      <div style={{maxWidth:450,margin:"40px auto",background:"white",padding:25,borderRadius:15}}>
        <h1>DRONA SAJIVANI</h1>
        <p>Global Retail & Wholesale Marketplace</p>

        <button style={button} onClick={() => setHi(!hi)}>
          {hi ? "English" : "हिंदी"}
        </button>

        <h2>{t("Admin Login","एडमिन लॉगिन")}</h2>

        <form onSubmit={submit}>
          <label>{t("Email","ईमेल")}</label>
          <input name="email" type="email" required style={input} />

          <label>{t("Password","पासवर्ड")}</label>
          <input name="password" type="password" required style={input} />

          <button type="submit" disabled={loading} style={{...button,width:"100%"}}>
            {loading ? t("Checking...","जाँच हो रही है...") : t("Login","लॉगिन")}
          </button>
        </form>

        <p style={{color:"red"}} role="alert">{message}</p>

        <Link href="/">
          {t("Back to Marketplace","मार्केटप्लेस पर वापस जाएं")}
        </Link>

        <p>© DRONA SAJIVANI</p>
      </div>
    </main>
  );
}
