
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function getTabId() {
    if (typeof window === "undefined") {
        return "server";
    }

    let tabId = sessionStorage.getItem("jikasei-tab-id");

    if (!tabId) {
        tabId = crypto.randomUUID();
        sessionStorage.setItem("jikasei-tab-id", tabId);
    }

    return tabId;
}

export const supabase = createClient(
    supabaseUrl,
    supabaseAnonKey,
    {
        auth: {
            storageKey: `jikasei-auth-${getTabId()}`,
            storage:
                typeof window !== "undefined"
                    ? window.sessionStorage
                    : undefined,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
        },
    }
);

export function formatMYTime(date: string) {
    return new Date(date).toLocaleString("en-MY", {
        timeZone: "Asia/Kuala_Lumpur",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}
