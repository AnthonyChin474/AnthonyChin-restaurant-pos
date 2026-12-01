
import { supabase } from "./supabase";

export async function getCurrentUser() {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
}

function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() ?? "";
}

export function isAdmin(email?: string | null) {
  return normalizeEmail(email) === "admin@jikasei.com";
}

export function isCashier(email?: string | null) {
  return normalizeEmail(email) === "cashier@jikasei.com";
}

export function isKitchen(email?: string | null) {
  return normalizeEmail(email) === "kitchen@jikasei.com";
}
