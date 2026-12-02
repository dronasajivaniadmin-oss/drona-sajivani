"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../../lib/supabase";

export default function AddProduct() {
  const router = useRouter();

  const [language, setLanguage] = useState<"HI" | "EN">("HI");
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const hi = language === "HI";

  const t = (en: string, hindi: string) =>
    hi ? hindi : en;

  useEffect(() => {
    let active = true;

    async function checkLogin() {
      try {
        const supabase = createClient();

        const { data, error } =
          await supabase.auth.getUser();

        if (!active) return;

        if (error || !data.user) {
          router.replace("/seller/login");
          return;
        }

        setAuthorized(true);
      } catch {
        if (active) {
          router.replace("/seller/login");
        }
      }
    }

    checkLogin();

    return () => {
      active = false;
    };
  }, [router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading || !authorized) return;

    const form = e.currentTarget;
    const formData = new FormData(form);

    setLoading(true);
    setMessage("");
    setSuccess(false);

    let imagePath: string | null = null;
    let productSaved = false;

    const supabase = createClient();

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/seller/login");
        return;
      }

      const sellerId = authData.user.id;

      const productName = String(
        formData.get("productName") || ""
      ).trim();

      const category = String(
        formData.get("category") || ""
      ).trim();

      const brand = String(
        formData.get("brand") || ""
      ).trim();

      const description = String(
        formData.get("description") || ""
      ).trim();

      const mrp = Number(formData.get("mrp"));
      const retailPrice = Number(formData.get("retailPrice"));
      const wholesalePrice = Number(formData.get("wholesalePrice"));
      const moq = Number(formData.get("moq"));
      const stock = Number(formData.get("stock"));
      const gst = Number(formData.get("gst"));

      if (!productName || !category || !brand || !description) {
        throw new Error(
          t(
            "Please complete all required fields.",
            "सभी जरूरी जानकारी भरें।"
          )
        );
      }

      if (
        ![mrp, retailPrice, wholesalePrice, moq, stock, gst]
          .every(Number.isFinite) ||
        mrp < 0 ||
        retailPrice < 0 ||
        wholesalePrice < 0 ||
        retailPrice > mrp ||
        wholesalePrice > retailPrice ||
        !Number.isInteger(moq) ||
        moq < 1 ||
        !Number.isInteger(stock) ||
        stock < 0 ||
        gst < 0 ||
        gst > 100
      ) {
        throw new Error(
          t(
            "Please check prices, stock, MOQ and GST.",
            "कीमत, स्टॉक, न्यूनतम मात्रा और GST की जाँच करें।"
          )
        );
      }

      const photo = formData.get("photo");

      if (!(photo instanceof File) || photo.size === 0) {
        throw new Error(
          t(
            "Please select a product photo.",
            "प्रोडक्ट की फोटो चुनें।"
          )
        );
      }

      if (photo.size > 5 * 1024 * 1024) {
        throw new Error(
          t(
            "Photo must be smaller than 5 MB.",
            "फोटो 5 MB से अधिक नहीं होनी चाहिए।"
          )
        );
      }

      const extensions: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      };

      const extension = extensions[photo.type];

      if (!extension) {
        throw new Error(
          t(
            "Only JPG, PNG and WEBP images are allowed.",
            "केवल JPG, PNG और WEBP फोटो स्वीकार हैं।"
          )
        );
      }

      const filePath =
        `${sellerId}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("product-images")
          .upload(filePath, photo, {
            contentType: photo.type,
            upsert: false,
          });

      if (uploadError) throw uploadError;

      imagePath = filePath;

      const { error: insertError } =
        await supabase
          .from("products")
          .insert({
            seller_id: sellerId,
            product_name: productName,
            category: category,
            brand: brand,
            description: description,
            image_url: imagePath,
            mrp: mrp,
            retail_price: retailPrice,
            wholesale_price: wholesalePrice,
            moq: moq,
            stock: stock,
            gst_rate: gst,
            currency: "INR",
          });

      if (insertError) throw insertError;

      productSaved = true;
      setSuccess(true);

      setMessage(
        t(
          "Product saved successfully. Waiting for admin approval.",
          "प्रोडक्ट सफलतापूर्वक सेव हो गया है। एडमिन की मंजूरी का इंतजार है।"
        )
      );

      form.reset();

    } catch (error) {
      if (imagePath && !productSaved) {
        try {
          await supabase.storage
            .from("product-images")
            .remove([imagePath]);
        } catch {
          // Cleanup failed.
        }
      }

      const detail =
        typeof error === "object" &&
        error !== null &&
        "message" in error
          ? String(error.message)
          : "";

      setMessage(
        t(
          "Product could not be saved. ",
          "प्र
