"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

export default function AdminLogin() {
  const router = useRouter();

  const [hi, setHi] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setMessage(
          t(
            "Invalid email or password.",
            "ईमेल या पासवर्ड गलत है।"
          )
        );
        return;
      }

      const { data, error } =
        await supabase.rpc("is_admin");

      if (error || data !== true) {
        await supabase.auth.signOut();

        setMessage(
          t(
            "Access denied. Admin account required.",
            "प्रवेश की अनुमति नहीं है। एडमिन अकाउंट आवश्यक है।"
          )
        );
        return;
      }

      router.replace("/admin/dashboard");

    } catch {
      setMessage(
        t(
          "Login failed. Please try again.",
          "लॉगिन नहीं हुआ। दोबारा प्रयास करें।"
        )
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "14px",
    border: "1px solid #ccc",
    borderRadius: 8,
    marginBottom: 18,
    fontSize: 16,
    boxSizing: "border-box" as const,
  };

  const buttonStyle = {
    background: "#15803d",
    color: "white",
    padding: "13px 20px",
    border: "none",
    borderRadius: 8,
    fontSize: 16,
    cursor: "pointer",
  };

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f0fdf4",
      padding: 20,
      color: "#14532d",
    }}>

      <div style={{
        maxWidth: 450,
        margin: "40px auto",
        background: "white",
        padding: 25,
        borderRadius: 15,
        boxShadow: "0 4px 20px #00000015",
      }}>

        <header style={{ textAlign: "center" }}>

          <div style={{
            background: "#14532d",
            color: "white",
            width: 70,
            height: 70,
            borderRadius: 15,
            display: "grid",
            placeItems: "center",
            margin: "auto",
            fontSize: 30,
            fontWeight: "bold",
          }}>
            DS
          </div>

          <h1>DRONA SAJIVANI</h1>

          <p>Global Retail & Wholesale Marketplace</p>

          <button
            type="button"
            style={buttonStyle}
            onClick={() => setHi(!hi)}
          >
            {hi ? "English" : "हिंदी"}
          </button>

          <h2>
