
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
    isAdmin,
    isCashier,
    isKitchen,
} from "@/lib/auth";

export default function LoginPage() {
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    async function login() {
        if (loading) return;

        if (!email.trim() || !password) {
            alert("Please enter your email and password.");
            return;
        }

        setLoading(true);

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email.trim().toLowerCase(),
                password,
            });

            if (error) {
                alert(error.message);
                return;
            }

            const user = data.user;

            if (!user) {
                alert("Unable to retrieve user account.");
                return;
            }

            if (isAdmin(user.email)) {
                router.replace("/admin");
            } else if (isCashier(user.email)) {
                router.replace("/admin/cashier");
            } else if (isKitchen(user.email)) {
                router.replace("/admin/kitchen");
            } else {
                alert("Unauthorized Account");
                await supabase.auth.signOut();
            }
        } catch (error) {
            console.error("LOGIN ERROR:", error);
            alert("Unable to login. Please check your internet connection.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow">
                <h1 className="mb-6 text-3xl font-bold">
                    Jikasei Admin Login
                </h1>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        login();
                    }}
                >
                    <input
                        type="email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="username"
                        className="mb-3 w-full rounded border p-3"
                        required
                    />

                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        className="mb-4 w-full rounded border p-3"
                        required
                    />

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded bg-blue-600 p-3 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Logging in..." : "Login"}
                    </button>
                </form>
            </div>
        </div>
    );
}
