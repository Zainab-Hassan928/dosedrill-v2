"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Attempt } from "@/lib/stats";

export function useAttempts() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    createClient()
      .from("attempts")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setAttempts((data ?? []) as Attempt[]);
        setLoading(false);
      });
  }, []);

  return { attempts, loading, error };
}