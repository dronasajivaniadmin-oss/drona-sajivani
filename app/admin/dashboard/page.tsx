"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";

type VerificationStatus =
  | "pending"
  | "verified"
  | "rejected";

type Product = {
  id: string;
  product_name: string;
  brand: string;
  retail_price: number;
  wholesale_price: number;
  stock: number;
  hsn_code: string | null;
  gst_rate: number | null;
  hsn_verification_status: VerificationStatus;
  hsn_verified_by: string | null;
  hsn_verified_at: string | null;
  hsn_verification_remarks: string | null;
  status: string;
  image_url: string | null;
  photo?: string;
};

type Seller = {
  id: string;
  user_id: string | null;
  business_name: string;
  owner_name: string;
  email: string;
  mobile: string;
  business_type: string;
  city: string;
  state: string;
  country: string;
  selling_type: string;
  gst: string | null;
  status: string;
};

type HsnHistory = {
  id: string;
  product_id: string;
  hsn_code: string | null;
  gst_rate: number | null;
  old_status: string;
  new_status: string;
  verified_by: string | null;
  remarks: string | null;
  created_at: string;
};

export default function AdminDashboard() {
  const router = useRouter();

  const [products, setProducts] =
    useState<Product[]>([]);

  const [sellers, setSellers] =
    useState<Seller[]>([]);

  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(true);
  const [msg, setMsg] = useState("");

  const [remarks, setRemarks] =
    useState<Record<string, string>>({});

  const [history, setHistory] =
    useState<HsnHistory[]>([]);

  const [historyProduct, setHistoryProduct] =
    useState<string | null>(null);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    async function load() {
      try {
        const db = createClient();

        const { data: admin, error: check } =
          await db.rpc("is_admin");

        if (check || admin !== true) {
          router.replace("/admin/login");
          return;
        }

        const { data, error } = await db
          .from("products")
          .select("*")
          .order("created_at", {
            ascending: false
          });

        if (error) throw error;

        const items = await Promise.all(
          ((data || []) as Product[]).map(
            async p => {
              if (!p.image_url) return p;

              const { data: img } =
                await db.storage
                  .from("product-images
