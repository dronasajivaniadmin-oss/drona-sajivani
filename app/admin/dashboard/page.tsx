"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type Product = {
  id: string;
  product_name: string;
  brand: string;
  seller_id: string;
  retail_price: number;
  wholesale_price: number;
  stock: number;
  status: string;
  image_url: string | null;
  photo?: string;
};

export default function AdminDashboard() {
  const router = useRouter();
  const [hi, setHi] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [message, setMessage] = useState("");

  const t = (en: string, hindi: string) => hi ? hindi : en;

  useEffect(() => {
    async function load() {
      try {
        const db = createClient();
        const { data: auth } = await db.auth.getUser();
        const { data: admin, error: checkError } =
          await db.rpc("is_admin");

        if (!auth.user || checkError || admin !== true) {
          router.replace("/admin/login");
          return;
        }

        const { data, error } = await db
          .from("products")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;

        const items = await Promise.all(
          ((data || []) as Product[]).map(async (p) => {
            if (!p.image_url) return p;

            const { data: img } = await db.storage
              .from("product-images")
              .createSignedUrl(p.image_url, 3600);

            return { ...p, photo: img?.signedUrl };
          })
        );

        setProducts(items);
        setReady(true);
      } catch {
        setMessage("Unable to load dashboard.");
      }
    }

    load();
  }, [router]);

  async function update(id: string, status: string) {
    if (busy || !ready) return;
    if (!window.confirm(t("Confirm status change?", "स्थिति बदलने की पुष्टि करें?"))) return;

    setBusy(true);
    setMessage("");

    try {
      const db = createClient();
      const { data, error } = await db
        .from("products")
        .update({ status })
        .eq("id", id)
        .select("id,status")
        .single();

      if (error || !data) throw error;

      setProducts((old) =>
        old.map((p) => p.id === id ? { ...p, status: data.status } : p)
      );

      setMessage(t("Status updated.", "स्थिति बदल दी गई है।"));
    } catch {
      setMessage(t("Update failed.", "स्थिति नहीं बदली गई।"));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    const db = createClient();
    const { error } = await db.auth.signOut();
    if (error) {
      setMessage("Logout failed.");
      return;
    }
    router.replace("/admin/login");
  }

  const btn = {
    background: "#15803d",
    color: "white",
    padding: 12,
    border: 0,
    borderRadius: 8,
    margin: 4,
  };

  if (!ready) {
    return <main style={{padding:30}}>{message || "Checking
