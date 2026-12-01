"use client";

import { useEffect, useState } from "react";
import { ShoppingCart, Table } from "lucide-react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import CategoryTabs from "@/components/customer/CategoryTabs";
import MenuGrid from "@/components/customer/MenuGrid";
import OrderHistory from "@/components/customer/OrderHistory";
import CartPanel from "@/components/customer/CartPanel";
import ConfirmModal from "@/components/customer/ConfirmModal";
import CartModal from "@/components/customer/CartModal";

interface MenuItem {
    id: number;
    category_id: number;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    available: boolean;
    quantity?: number;
    menu_code?: string | null;
    customization?: string | null;
    customization_config?: {
        ingredients?: { name: string; enabled: boolean }[];
        addons?: { name: string; price: number; enabled: boolean }[];
        preferences?: { name: string; enabled: boolean }[];
        setupStatus?: "suggested" | "confirmed";
    } | null;
    cartKey?: string;
}

interface Order {
    id: number;
    order_number: string | null;
    status: string;
    total: number;
    created_at: string;
}

export default function CustomerMenuPage() {
    function formatMalaysiaTime(dateString: string) {
        return new Date(dateString).toLocaleString("en-MY", {
            timeZone: "Asia/Kuala_Lumpur",
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    }
    const params = useParams();

    const tableId = Number(params.id);

    const [menus, setMenus] = useState<MenuItem[]>([]);
    const [cart, setCart] = useState<MenuItem[]>([]);
    const [orders, setOrders] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState("");

    const [selectedCategory, setSelectedCategory] =
        useState<number | null>(1);
    const [categories, setCategories] =
        useState<any[]>([]);
    const [lastOrder, setLastOrder] = useState<any>(null);

    const [showConfirm, setShowConfirm] =
        useState(false);
    const [showCart, setShowCart] =
        useState(false);
    const [addedMessage, setAddedMessage] =
        useState("");
    const [lastAdded, setLastAdded] =
        useState("");
    const [showSetModal, setShowSetModal] = useState(false);
    const [selectedSet, setSelectedSet] = useState<MenuItem | null>(null);
    const [selectedRamen, setSelectedRamen] = useState<MenuItem | null>(null);
    const [selectedOcha, setSelectedOcha] = useState<"Hot" | "Cold">("Hot");

    async function placeOrder() {

        const { data: existingSession, error: sessionError } =
            await supabase
                .from("table_sessions")
                .select("*")
                .eq("table_id", tableId)
                .eq("status", "active")
                .maybeSingle();

        if (sessionError) {
            console.error("Failed to check table session:", sessionError);
            alert("Unable to check table session. Please try again.");
            return;
        }

        let sessionData = existingSession;
        let createdNewSession = false;

        if (!sessionData) {
            const { data: newSession, error: createSessionError } =
                await supabase
                    .from("table_sessions")
                    .insert([
                        {
                            table_id: tableId,
                            status: "active",
                        },
                    ])
                    .select()
                    .single();

            if (createSessionError || !newSession) {
                console.error("Failed to create session:", createSessionError);
                alert("Unable to start this table session. Please try again.");
                return;
            }

            sessionData = newSession;
            createdNewSession = true;
        }


        const filteredMenus = menus.filter((menu) => {

            const matchCategory =
                selectedCategory === null
                    ? true
                    : menu.category_id === selectedCategory;

            const search = searchTerm.toLowerCase();

            const matchSearch =
                menu.name.toLowerCase().includes(search) ||
                (menu.description || "")
                    .toLowerCase().includes(search);

            return matchCategory && matchSearch;
        });

        const total = cart.reduce(
            (sum, item) =>
                sum + Number(item.price) * (item.quantity || 1),
            0
        );

        // ==========================
        // Check existing active order
        // ==========================

        const { data: existingOrder } = await supabase
            .from("orders")
            .select("*")
            .eq("session_id", sessionData.id)
            .in("status", [
                "pending",
                "preparing",
            ])
            .order("id", { ascending: false })
            .limit(1)
            .maybeSingle();

        let orderId: number;

        // ==========================
        // Existing order found
        // ==========================

        if (existingOrder) {
            orderId = existingOrder.id;

            await supabase
                .from("orders")
                .update({
                    total:
                        Number(existingOrder.total) +
                        total,
                })
                .eq("id", existingOrder.id);
        }

        // ==========================
        // Create new order
        // ==========================

        else {
            const today = new Date();

            const datePart =
                today.getFullYear().toString() +
                String(today.getMonth() + 1).padStart(2, "0") +
                String(today.getDate()).padStart(2, "0");

            const { data: todayOrders } = await supabase
                .from("orders")
                .select("order_number")
                .like("order_number", `${datePart}-%`);

            const runningNumber = String(
                (todayOrders?.length || 0) + 1
            ).padStart(3, "0");

            const orderNumber =
                `${datePart}-${runningNumber}`;

            const { data: orderData, error: orderError } =
                await supabase
                    .from("orders")
                    .insert([
                        {
                            table_id: tableId,
                            session_id: sessionData.id,
                            total,
                            status: "pending",
                            order_number: orderNumber,
                        },
                    ])
                    .select()
                    .single();

            if (orderError) {
                console.log(orderError);
                alert(orderError.message);
                return;
            }

            orderId = orderData.id;
        }

        // ==========================
        // Insert order items
        // ==========================

        const orderItems = cart.map((item) => ({
            order_id: orderId,
            menu_item_id: item.id,
            quantity: item.quantity || 1,
            price: item.price,
            customization: item.customization || null,
        }));

        const { error: itemError } = await supabase
            .from("order_items")
            .insert(orderItems);

        if (itemError) {
            console.log(itemError);
            alert(itemError.message);
            return;
        }

        alert(
            `Order placed successfully! Table ${tableId}`
        );

        setCart([]);

        loadOrders();
    }

    async function loadMenus() {
        const { data, error } = await supabase
            .from("menu_items")
            .select("*")
            .order("id");

        console.log("MENU DATA:", data);
        console.log("MENU ERROR:", error);
        console.log("COUNT:", data?.length);

        if (error) {
            console.log(error);
            return;
        }

        setMenus(data || []);
    }

    async function loadCategories() {

        const { data, error } =
            await supabase
                .from("categories")
                .select("*")
                .order("id");

        if (error) {
            console.log(error);
            return;
        }

        setCategories(data || []);
    }


    async function loadOrders() {
        const { data: sessionData, error: sessionError } =
            await supabase
                .from("table_sessions")
                .select("*")
                .eq("table_id", tableId)
                .eq("status", "active")
                .maybeSingle();

        if (sessionError) {
            console.error("Failed to load table session:", sessionError);
            return;
        }

        // No active session: customer has not started ordering
        if (!sessionData) {
            setOrders([]);
            return;
        }

        const { data, error } =
            await supabase
                .from("orders")
                .select(`
                *,
                order_items (
                    quantity,
                    price,
                    menu_items (
                        name
                    )
                )
            `)
                .eq("session_id", sessionData.id)
                .order("created_at", {
                    ascending: false,
                });

        if (error) {
            console.error("Failed to load orders:", error);
            return;
        }

        setOrders(data || []);
    }



    function isSpecialSet(menu: MenuItem) {
        return /^Set [A-H]$/i.test(menu.name.trim());
    }

    function addCartItem(menu: MenuItem, customization: string | null = null, finalPrice?: number) {
        const itemPrice = finalPrice === undefined ? Number(menu.price) : Number(finalPrice);
        const cartKey = `${menu.id}-${customization || "standard"}-${itemPrice.toFixed(2)}`;

        setCart((previousCart) => {
            const existing = previousCart.find(
                (item) => item.cartKey === cartKey
            );

            if (existing) {
                return previousCart.map((item) =>
                    item.cartKey === cartKey
                        ? {
                            ...item,
                            quantity: (item.quantity || 1) + 1,
                        }
                        : item
                );
            }

            return [
                ...previousCart,
                {
                    ...menu,
                    price: itemPrice,
                    quantity: 1,
                    customization,
                    cartKey,
                },
            ];
        });

        setAddedMessage(`${menu.name} added to cart`);
        setLastAdded(menu.name);

        setTimeout(() => {
            setAddedMessage("");
        }, 1500);
    }

    function addToCart(menu: MenuItem, customization: string | null = null, finalPrice?: number) {
        if (isSpecialSet(menu)) {
            if (!isSpecialSetDay) {
                alert("Special Ramen Set is only available from Tuesday to Friday.");
                return;
            }

            if (!menu.available) {
                alert("This item is currently sold out.");
                return;
            }

            setSelectedSet(menu);
            setSelectedRamen(null);
            setSelectedOcha("Hot");
            setShowSetModal(true);
            return;
        }

        if (!menu.available) return;

        addCartItem(menu, customization, finalPrice);
    }

    function confirmSpecialSet() {
        if (!selectedSet || !selectedRamen) {
            alert("Please select a ramen.");
            return;
        }

        const needsOcha = /^Set [E-H]$/i.test(selectedSet.name);

        const customization = needsOcha
            ? `Ramen: ${selectedRamen.name} | Ocha: ${selectedOcha}`
            : `Ramen: ${selectedRamen.name}`;

        addCartItem(selectedSet, customization);

        setShowSetModal(false);
        setSelectedSet(null);
        setSelectedRamen(null);
        setSelectedOcha("Hot");
    }

    function increaseQuantity(cartKey: string) {
        setCart((previousCart) =>
            previousCart.map((item) =>
                item.cartKey === cartKey
                    ? {
                        ...item,
                        quantity: (item.quantity || 1) + 1,
                    }
                    : item
            )
        );
    }

    function decreaseQuantity(cartKey: string) {
        setCart((previousCart) =>
            previousCart
                .map((item) =>
                    item.cartKey === cartKey
                        ? {
                            ...item,
                            quantity: (item.quantity || 1) - 1,
                        }
                        : item
                )
                .filter((item) => (item.quantity || 0) > 0)
        );
    }


    const malaysiaWeekday = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kuala_Lumpur",
        weekday: "short",
    }).format(new Date());

    const isSpecialSetDay = ["Tue", "Wed", "Thu", "Fri"].includes(
        malaysiaWeekday
    );

    const ramenOptions = menus.filter((menu) => {
        const match = menu.name.match(/^R(\d+)\s/i);

        if (!match) return false;

        const ramenNumber = Number(match[1]);

        return (
            ramenNumber >= 1 &&
            ramenNumber <= 16 &&
            ramenNumber !== 9 &&
            ramenNumber !== 10 &&
            menu.available
        );
    });
    const filteredMenus = menus.filter((menu) => {
        const matchCategory =
            selectedCategory === null ||
            menu.category_id === selectedCategory;

        const keyword = searchTerm.toLowerCase();

        const matchSearch =
            menu.name.toLowerCase().includes(keyword) ||
            (menu.description ?? "").toLowerCase().includes(keyword) ||
            (menu.menu_code || "")
                .toLowerCase()
                .includes(keyword);

        return (
            matchCategory &&
            matchSearch
        );
    });

    useEffect(() => {
        async function initializePage() {
            await loadMenus();
            await loadCategories();
            await loadOrders();
        }

        initializePage();

        const interval = setInterval(() => {
            loadOrders();
        }, 3000);

        return () => clearInterval(interval);
    }, [tableId]);



    const total = cart.reduce(
        (sum, item) => sum + Number(item.price) * (item.quantity || 1),
        0,
    );

    return (
        <div className="min-h-screen bg-gray-100 overflow-x-hidden">
            {showSetModal && selectedSet && (
                <div className="fixed inset-0 z-[10000] bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-5 max-h-[85vh] overflow-y-auto">
                        <h2 className="text-xl font-bold text-black mb-2">
                            {selectedSet.name}
                        </h2>

                        <p className="text-green-600 font-bold mb-4">
                            RM {Number(selectedSet.price).toFixed(2)}
                        </p>

                        <label className="block font-bold text-black mb-2">
                            Choose Your Ramen
                        </label>

                        <div className="space-y-2 mb-5">
                            {ramenOptions.map((ramen) => (
                                <button
                                    key={ramen.id}
                                    type="button"
                                    onClick={() => setSelectedRamen(ramen)}
                                    className={`w-full border rounded-lg p-3 flex justify-between text-left ${selectedRamen?.id === ramen.id
                                            ? "border-blue-600 bg-blue-50"
                                            : "border-gray-300"
                                        }`}
                                >
                                    <span className="text-black">{ramen.name}</span>
                                    <span className="text-gray-600">
                                        {selectedRamen?.id === ramen.id ? "✓" : ""}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/^Set [E-H]$/i.test(selectedSet.name) && (
                            <>
                                <label className="block font-bold text-black mb-2">
                                    Choose Ocha
                                </label>

                                <div className="flex gap-3 mb-5">
                                    {(["Hot", "Cold"] as const).map((ocha) => (
                                        <button
                                            key={ocha}
                                            type="button"
                                            onClick={() => setSelectedOcha(ocha)}
                                            className={`flex-1 py-3 rounded-lg border ${selectedOcha === ocha
                                                    ? "bg-blue-600 text-white border-blue-600"
                                                    : "bg-white text-black border-gray-300"
                                                }`}
                                        >
                                            {ocha}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowSetModal(false);
                                    setSelectedSet(null);
                                    setSelectedRamen(null);
                                }}
                                className="flex-1 bg-gray-300 text-black py-3 rounded-lg"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={!selectedRamen}
                                onClick={confirmSpecialSet}
                                className="flex-1 bg-green-600 text-white py-3 rounded-lg disabled:bg-gray-400"
                            >
                                Add to Cart
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="max-w-6xl mx-auto p-4 md:p-6 pb-40">
                <div className="flex items-center justify-between mb-6">
                    <h1 className="text-2xl md:text-3xl font-bold truncate">
                        Table {tableId}
                    </h1>

                    <div
                        className="
    relative
    shrink-0
    cursor-pointer
    hidden md:block
    "
                        onClick={() => {
                            const cart =
                                document.getElementById(
                                    "cart-section"
                                );

                            if (!cart) return;

                            window.scrollTo({
                                top: cart.offsetTop - 80,
                                behavior: "smooth",
                            });
                        }}
                    >
                        <div className="hidden md:block">
                            <ShoppingCart size={32} />
                        </div>

                        {cart.length > 0 && (
                            <span
                                className="
            absolute
            -top-2
            -right-2
            bg-red-500
            text-white
            text-xs
            rounded-full
            w-5
            h-5
            flex
            items-center
            justify-center
            "
                            >
                                {cart.length}
                            </span>
                        )}
                    </div>
                </div>
                {
                    addedMessage && (
                        <div
                            className="
            fixed
            bottom-20
            left-1/2
            -translate-x-1/2
            bg-green-600
            text-white
            px-4
            py-3
            rounded-lg
            z-50
            shadow-lg
            "
                        >
                            ✅ {lastAdded} added
                        </div>
                    )
                }
                <div
                    className="
    md:hidden
    fixed
    bottom-4
    right-4
    z-50
    "
                >
                    <button
                        onClick={() => setShowCart(true)}
                        className="
        bg-green-600
        text-white
        px-5
        py-3
        rounded-full
        shadow-lg
        font-bold
        "
                    >
                        🛒 {cart.length}
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Menu */}

                    <div className="md:col-span-2 min-w-0">

                        {/* Search */}
                        <div id="menu-top">
                            <div className="mb-4">
                                <input
                                    type="text"
                                    placeholder="Search menu (R1, Tonkotsu, Udon...)"
                                    value={searchTerm}
                                    onChange={(e) =>
                                        setSearchTerm(e.target.value)
                                    }
                                    className="w-full border rounded-lg p-3 text-black"
                                />
                            </div>
                        </div>

                        {/* Category Tabs */}
                        <CategoryTabs
                            categories={categories}
                            selectedCategory={selectedCategory}
                            setSelectedCategory={setSelectedCategory}
                        />

                        <MenuGrid
                            menus={filteredMenus.map((menu) => ({
                                ...menu,
                                available:
                                    isSpecialSet(menu) && !isSpecialSetDay
                                        ? false
                                        : menu.available,
                            }))}
                            addToCart={addToCart}
                        />

                    </div>


                </div>
            </div>
            <ConfirmModal
                show={showConfirm}
                cart={cart}
                total={total}
                onCancel={() =>
                    setShowConfirm(false)
                }
                onConfirm={async () => {
                    setShowConfirm(false);
                    await placeOrder();
                }}
            />

            <CartModal
                show={showCart}
                cart={cart}
                total={total}
                orders={orders}
                formatMalaysiaTime={formatMalaysiaTime}
                increaseQuantity={increaseQuantity}
                decreaseQuantity={decreaseQuantity}
                onClose={() => setShowCart(false)}
                onPlaceOrder={() => {
                    setShowCart(false);
                    setShowConfirm(true);
                }}
            />

        </div>


    );


}
