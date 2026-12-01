"use client";

import { useCallback, useEffect, useState } from "react";

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const RETRY_DELAYS_MS = [1000, 3000];

// Shared across components so the checkout script is fetched once per page.
let pending: Promise<void> | null = null;

function hasRazorpay() {
  return typeof window !== "undefined" && "Razorpay" in window;
}

function injectScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (hasRazorpay() ? resolve() : reject(new Error("Razorpay missing after load")));
    script.onerror = () => {
      // Remove the failed tag so a retry starts clean.
      script.remove();
      reject(new Error("Failed to load Razorpay checkout"));
    };
    document.body.appendChild(script);
  });
}

async function loadWithRetries() {
  for (let attempt = 0; ; attempt++) {
    try {
      await injectScript();
      return;
    } catch (error) {
      if (attempt >= RETRY_DELAYS_MS.length) throw error;
      await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
    }
  }
}

function loadRazorpay(): Promise<void> {
  if (hasRazorpay()) return Promise.resolve();
  if (!pending) {
    pending = loadWithRetries().catch((error) => {
      pending = null; // allow a manual retry
      throw error;
    });
  }
  return pending;
}

/**
 * Loads Razorpay Checkout with automatic retries. On a flaky mobile network a
 * single failed download used to leave the pay button stuck on "Loading
 * Payment..." for good; now it retries, then exposes `failed` + `retry` so
 * the UI can offer a retry button.
 */
export function useRazorpayScript() {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  const load = useCallback(() => {
    setStatus(hasRazorpay() ? "ready" : "loading");
    let active = true;
    loadRazorpay()
      .then(() => active && setStatus("ready"))
      .catch((error) => {
        console.error(error);
        if (active) setStatus("failed");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  return {
    isReady: status === "ready",
    failed: status === "failed",
    retry: () => {
      load();
    },
  };
}
