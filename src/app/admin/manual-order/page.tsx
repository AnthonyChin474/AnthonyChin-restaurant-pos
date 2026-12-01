
"use client";
import MenuDetailModal from "@/components/customer/MenuDetailModal";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { isAdmin, isCashier } from "@/lib/auth";

interface MenuItem {
    id: number;
    category_id: number;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    available: boolean;
    menu_code?: string | null;
    customization_config?: {
        ingredients?: { name: string; enabled: boolean }[];
        addons?: { name: string; price: number; enabled: boolean }[];
        preferences?: { name: string; enabled: boolean }[];
        setupStatus?: "suggested" | "confirmed";
    } | null;
}

interface Category {
    id: number;
    name: string;
}

interface CartItem extends MenuItem {
    quantity: number;
    customization?: string;
    cartKey: string;
}

const TABLE_IDS = Array.from({ length: 10 }, (_, index) => index + 1);

function getMalaysiaDatePart() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kuala_Lumpur",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const values: Record<string, string> = {};

    parts.forEach((part) => {
        values[part.type] = part.value;
    });

    return `${values.year}${values.month}${values.day}`;
}

function ManualOrderContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const requestedTable = Number(searchParams.get("table"));
    const initialTableId =
        TABLE_IDS.includes(requestedTable) ? requestedTable : 1;

    const [menus, setMenus] = useState<MenuItem[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [selectedSet, setSelectedSet] = useState<MenuItem | null>(null);
    const [selectedMenu, setSelectedMenu] = useState<MenuItem | null>(null);
    const [selectedRamen, setSelectedRamen] = useState<MenuItem | null>(null);
    const [selectedOcha, setSelectedOcha] = useState<"Hot" | "Cold">("Hot");
    const [orderType, setOrderType] = useState<"normal" | "grab">("normal");
    const [menuGroup, setMenuGroup] = useState<"food" | "drinks">("food");
    const [selectedDrink, setSelectedDrink] = useState<MenuItem | null>(null);
    const [selectedDrinkTemperature, setSelectedDrinkTemperature] =
        useState<"Hot" | "Cold">("Hot");
    const [tableId, setTableId] = useState(
        () => String(initialTableId)
    );
    const [selectedCategory, setSelectedCategory] = useState<number | null>(
        null
    );

    const [loading, setLoading] = useState(true);
    const [cashierMode, setCashierMode] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const loadData = useCallback(async () => {
        setErrorMessage("");

        try {
            const [menuResult, categoryResult] = await Promise.all([
                supabase
                    .from("menu_items")
                    .select(
                        "id, category_id, name, description, price, image_url, available, menu_code, customization_config"
                    )
                    .order("id"),
                supabase.from("categories").select("id, name").order("id"),
            ]);

            if (menuResult.error) {
                console.error("MANUAL ORDER MENU ERROR:", menuResult.error);
                setErrorMessage(`Unable to load menu: ${menuResult.error.message}`);
                return;
            }

            if (categoryResult.error) {
                console.error(
                    "MANUAL ORDER CATEGORY ERROR:",
                    categoryResult.error
                );
                setErrorMessage(
                    `Unable to load categories: ${categoryResult.error.message}`
                );
                return;
            }

            setMenus((menuResult.data || []) as MenuItem[]);
            setCategories((categoryResult.data || []) as Category[]);
        } catch (error) {
            console.error("MANUAL ORDER LOAD ERROR:", error);
            setErrorMessage("Unable to load the menu. Please refresh and try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function initialize() {
            const {
                data: { user },
                error,
            } = await supabase.auth.getUser();

            if (cancelled) return;

            if (
                error ||
                !user ||
                (!isAdmin(user.email) && !isCashier(user.email))
            ) {
                router.replace("/login");
                return;
            }

            setCashierMode(isCashier(user.email));
            await loadData();
        }

        void initialize();

        return () => {
            cancelled = true;
        };
    }, [router, loadData]);

    const specialSets = menus.filter((menu) =>
        /^Set [A-H]$/i.test(menu.name)
    );

    const ramenOptions = menus.filter((menu) => {
        const match = menu.name.match(/^R(\d+)\s/);
        if (!match) return false;

        const ramenNumber = Number(match[1]);

        // R9 is Saturday only; R10 is Sunday only.
        // Special Ramen Sets are available Tuesday to Friday.
        return ramenNumber >= 1 && ramenNumber <= 16 &&
            ramenNumber !== 9 && ramenNumber !== 10;
    });

    const isSpecialSet = (menu: MenuItem) =>
        /^Set [A-H]$/i.test(menu.name);
    const filteredMenus = useMemo(() => {
        return menus.filter((menu) => {
            const isDrink = menu.category_id === 10;
            const matchesGroup = menuGroup === "drinks" ? isDrink : !isDrink;
            const matchesCategory =
                selectedCategory === null || menu.category_id === selectedCategory;
            return matchesGroup && matchesCategory;
        });
    }, [menus, menuGroup, selectedCategory]);

    const cartTotal = useMemo(
        () =>
            cart.reduce(
                (sum, item) => sum + Number(item.price) * item.quantity,
                0
            ),
        [cart]
    );

    const cartQuantity = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart]
    );

    function addToCart(menu: MenuItem) {
        if (!menu.available) return;

        if (isSpecialSet(menu)) {
            setSelectedSet(menu);
            setSelectedRamen(null);
            setSelectedOcha("Hot");
            return;
        }

        setSelectedMenu(menu);
    }

    function addCartItem(
        menu: MenuItem,
        customization?: string | null,
        finalPrice?: number
    ) {
        if (!menu.available) return;

        const itemPrice = finalPrice ?? Number(menu.price);
        const cartKey = `${menu.id}-${customization || "standard"}-${itemPrice}`;

        setSuccessMessage("");

        setCart((previous) => {
            const existing = previous.find((item) => item.cartKey === cartKey);

            if (existing) {
                return previous.map((item) =>
                    item.cartKey === cartKey
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }

            return [
                ...previous,
                {
                    ...menu,
                    price: itemPrice,
                    quantity: 1,
                    customization: customization || undefined,
                    cartKey,
                },
            ];
        });
    }

    function confirmDrink() {
        if (!selectedDrink) return;
        addCartItem(selectedDrink, `Temperature: ${selectedDrinkTemperature}`);
        setSelectedDrink(null);
    }

    function changeQuantity(cartKey: string, change: number) {
        setCart((previous) =>
            previous
                .map((item) =>
                    item.cartKey === cartKey
                        ? { ...item, quantity: item.quantity + change }
                        : item
                )
                .filter((item) => item.quantity > 0)
        );
    }

    function confirmSpecialSet() {
        if (!selectedSet || !selectedRamen) {
            alert("Please select a ramen flavour.");
            return;
        }

        const setLetter = selectedSet.name.slice(-1).toUpperCase();

        const customization =
            `Ramen: ${selectedRamen.name}` +
            (["E", "F", "G", "H"].includes(setLetter)
                ? ` | Ocha: ${selectedOcha}`
                : "");

        addCartItem(selectedSet, customization);

        setSelectedSet(null);
        setSelectedRamen(null);
    }

    async function submitOrder() {
        if (submitting) return;
        if (cart.length === 0) {
            alert("Please add at least one menu item.");
            return;
        }

        const selectedTableId = orderType === "normal" ? Number(tableId) : null;
        if (orderType === "normal" &&
            (selectedTableId === null || !TABLE_IDS.includes(selectedTableId))) {
            alert("Please select a valid table.");
            return;
        }

        const unavailableItems = cart.filter((item) => !item.available);
        if (unavailableItems.length > 0) {
            alert(`These items are unavailable: ${unavailableItems.map((item) => item.name).join(", ")}. Please remove them from the cart.`);
            return;
        }

        const destination = orderType === "grab" ? "Grab Takeaway" : `Table ${selectedTableId}`;
        const confirmed = window.confirm(
            `Confirm ${destination} order?\n\nItems: ${cartQuantity}\nTotal: RM ${cartTotal.toFixed(2)}`
        );
        if (!confirmed) return;

        setSubmitting(true);
        setErrorMessage("");
        setSuccessMessage("");
        let sessionId: number | null = null;
        let createdNewSession = false;
        let createdOrderId: number | null = null;

        try {
            // Only dine-in orders create or reuse a table session.
            if (orderType === "normal" && selectedTableId !== null) {
                const { data: existingSession, error: sessionLookupError } = await supabase
                    .from("table_sessions")
                    .select("id, table_id, status")
                    .eq("table_id", selectedTableId)
                    .eq("status", "active")
                    .order("id", { ascending: false })
                    .limit(1)
                    .maybeSingle();
                if (sessionLookupError) throw new Error(`Unable to check table session: ${sessionLookupError.message}`);

                if (existingSession) {
                    sessionId = existingSession.id;
                } else {
                    const { data: newSession, error: createSessionError } = await supabase
                        .from("table_sessions")
                        .insert({ table_id: selectedTableId, status: "active" })
                        .select("id")
                        .single();
                    if (createSessionError || !newSession) {
                        throw new Error(createSessionError?.message || "Unable to create a table session.");
                    }
                    sessionId = newSession.id;
                    createdNewSession = true;
                }
            }

            const datePart = getMalaysiaDatePart();
            const { data: todayOrders, error: numberLookupError } = await supabase
                .from("orders")
                .select("order_number")
                .like("order_number", `${datePart}-%`);
            if (numberLookupError) throw new Error(`Unable to generate order number: ${numberLookupError.message}`);

            const runningNumber = String((todayOrders?.length || 0) + 1).padStart(3, "0");
            const orderNumber = `${datePart}-${runningNumber}`;
            const orderTotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

            const { data: newOrder, error: orderError } = await supabase
                .from("orders")
                .insert({
                    table_id: selectedTableId,
                    session_id: sessionId,
                    order_type: orderType,
                    total: orderTotal,
                    status: "pending",
                    order_number: orderNumber,
                })
                .select("id")
                .single();
            if (orderError || !newOrder) throw new Error(orderError?.message || "Unable to create the order.");
            createdOrderId = newOrder.id;

            const orderItems = cart.map((item) => ({
                order_id: newOrder.id,
                menu_item_id: item.id,
                quantity: item.quantity,
                price: Number(item.price),
                customization: item.customization || null,
            }));
            const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
            if (itemsError) {
                const { error: deleteOrderError } = await supabase.from("orders").delete().eq("id", newOrder.id);
                if (deleteOrderError) console.error("PARTIAL ORDER CLEANUP ERROR:", deleteOrderError);
                else createdOrderId = null;
                throw new Error(`Unable to save order items: ${itemsError.message}`);
            }

            setCart([]);
            setSuccessMessage(`Order ${orderNumber} submitted successfully for ${destination}.`);
            alert(
                `Order placed successfully!\n\nOrder: ${orderNumber}\n${orderType === "grab" ? "Type: Grab Takeaway" : `Table: ${selectedTableId}`}\nTotal: RM ${orderTotal.toFixed(2)}\n\nThe order is now pending in the kitchen.`
            );
        } catch (error) {
            console.error("MANUAL ORDER SUBMISSION ERROR:", error);
            setErrorMessage(error instanceof Error ? error.message : "Unable to submit the order. Please try again.");
            if (createdNewSession && sessionId !== null && createdOrderId === null) {
                const { error: closeError } = await supabase
                    .from("table_sessions")
                    .update({ status: "closed" })
                    .eq("id", sessionId)
                    .eq("status", "active");
                if (closeError) console.error("EMPTY SESSION CLEANUP ERROR:", closeError);
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="min-h-screen bg-slate-100 p-4 md:p-8">
            {selectedMenu && (
                <MenuDetailModal
                    key={selectedMenu.id}
                    menu={selectedMenu}
                    onClose={() => setSelectedMenu(null)}
                    onAdd={(menu, customization, finalPrice) => {
                        addCartItem(menu, customization, finalPrice);
                    }}
                />
            )}
            {selectedSet && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <h2 className="text-2xl font-bold text-slate-900">
                            {selectedSet.name}
                        </h2>

                        <p className="mt-1 text-lg font-bold text-green-700">
                            RM {Number(selectedSet.price).toFixed(2)}
                        </p>

                        <div className="mt-6">
                            <h3 className="mb-3 font-bold text-slate-900">
                                Select Ramen Flavour
                            </h3>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {ramenOptions.map((ramen) => (
                                    <button
                                        key={ramen.id}
                                        type="button"
                                        onClick={() => setSelectedRamen(ramen)}
                                        className={`rounded-lg border p-3 text-left font-semibold ${selectedRamen?.id === ramen.id
                                            ? "border-blue-600 bg-blue-50 text-blue-700"
                                            : "border-gray-200 text-slate-800"
                                            }`}
                                    >
                                        {ramen.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {["E", "F", "G", "H"].includes(
                            selectedSet.name.slice(-1).toUpperCase()
                        ) && (
                                <div className="mt-6">
                                    <h3 className="mb-3 font-bold text-slate-900">
                                        Select Ocha Temperature
                                    </h3>

                                    <div className="grid grid-cols-2 gap-3">
                                        {(["Hot", "Cold"] as const).map((temperature) => (
                                            <button
                                                key={temperature}
                                                type="button"
                                                onClick={() => setSelectedOcha(temperature)}
                                                className={`rounded-lg border p-3 font-bold ${selectedOcha === temperature
                                                    ? "border-blue-600 bg-blue-50 text-blue-700"
                                                    : "border-gray-200 text-slate-800"
                                                    }`}
                                            >
                                                {temperature}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                        <div className="mt-6 flex gap-3">
                            <button
                                type="button"
                                onClick={() => setSelectedSet(null)}
                                className="flex-1 rounded-lg border border-gray-300 px-4 py-3 font-semibold text-slate-800"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={confirmSpecialSet}
                                disabled={!selectedRamen}
                                className="flex-1 rounded-lg bg-blue-600 px-4 py-3 font-bold text-white disabled:bg-gray-400"
                            >
                                Add to Order
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {selectedDrink && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
                        <h2 className="text-2xl font-bold text-slate-900">{selectedDrink.name}</h2>
                        <p className="mt-1 font-bold text-green-700">RM {Number(selectedDrink.price).toFixed(2)}</p>
                        <h3 className="mb-3 mt-6 font-bold text-slate-900">Select Temperature</h3>
                        <div className="grid grid-cols-2 gap-3">
                            {(["Hot", "Cold"] as const).map((temperature) => (
                                <button key={temperature} type="button" onClick={() => setSelectedDrinkTemperature(temperature)}
                                    className={`rounded-lg border p-3 font-bold ${selectedDrinkTemperature === temperature ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-slate-800"}`}>
                                    {temperature}
                                </button>
                            ))}
                        </div>
                        <div className="mt-6 flex gap-3">
                            <button type="button" onClick={() => setSelectedDrink(null)} className="flex-1 rounded-lg border border-gray-300 px-4 py-3 font-semibold text-slate-800">Cancel</button>
                            <button type="button" onClick={confirmDrink} className="flex-1 rounded-lg bg-blue-600 px-4 py-3 font-bold text-white">Add to Order</button>
                        </div>
                    </div>
                </div>
            )}
            <div className="mx-auto max-w-7xl">
                {/* Header */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 md:text-4xl">
                            Manual Ordering
                        </h1>
                        <p className="mt-2 text-gray-600">
                            Place an order on behalf of a customer.
                        </p>
                    </div>

                </div>


                {/* Order type */}
                <div className="mb-5 rounded-xl bg-white p-4 shadow-sm">
                    <p className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Order Type</p>
                    <div className="grid grid-cols-2 gap-3">
                        <button type="button" onClick={() => setOrderType("normal")}
                            className={`rounded-lg px-4 py-3 font-bold ${orderType === "normal" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"}`}>Normal Order</button>
                        <button type="button" onClick={() => setOrderType("grab")}
                            className={`rounded-lg px-4 py-3 font-bold ${orderType === "grab" ? "bg-green-600 text-white" : "bg-slate-100 text-slate-800"}`}>Grab Order</button>
                    </div>
                </div>

                {/* Food / Drinks */}
                <div className="mb-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => { setMenuGroup("food"); setSelectedCategory(null); }}
                        className={`rounded-lg px-5 py-3 font-bold ${menuGroup === "food" ? "bg-slate-900 text-white" : "bg-white text-slate-800 shadow-sm"}`}>Food</button>
                    <button type="button" onClick={() => { setMenuGroup("drinks"); setSelectedCategory(null); }}
                        className={`rounded-lg px-5 py-3 font-bold ${menuGroup === "drinks" ? "bg-slate-900 text-white" : "bg-white text-slate-800 shadow-sm"}`}>Drinks</button>
                </div>

                {/* Category filters */}
                <div className="mb-6 flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => setSelectedCategory(null)}
                        className={`rounded-lg px-4 py-2 font-semibold ${selectedCategory === null
                            ? "bg-blue-600 text-white"
                            : "bg-white text-slate-800 shadow-sm"
                            }`}
                    >
                        All Items
                    </button>

                    {categories
                        .filter((category) => menuGroup === "drinks" ? category.id === 10 : category.id !== 10)
                        .map((category) => (
                            <button type="button" key={category.id} onClick={() => setSelectedCategory(category.id)}
                                className={`rounded-lg px-4 py-2 font-semibold ${selectedCategory === category.id ? "bg-blue-600 text-white" : "bg-white text-slate-800 shadow-sm"}`}>
                                {category.name}
                            </button>
                        ))}
                </div>

                {/* Status messages */}
                {errorMessage && (
                    <div
                        role="alert"
                        className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
                    >
                        {errorMessage}
                    </div>
                )}

                {successMessage && (
                    <div
                        role="status"
                        className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800"
                    >
                        {successMessage}
                    </div>
                )}

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
                    {/* Menu */}
                    <section className="lg:col-span-2">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-slate-900">
                                Menu Items
                            </h2>
                            <button
                                type="button"
                                onClick={() => void loadData()}
                                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-gray-50"
                            >
                                Refresh Menu
                            </button>
                        </div>

                        {loading ? (
                            <div className="rounded-xl bg-white p-10 text-center text-gray-500">
                                Loading menu...
                            </div>
                        ) : filteredMenus.length === 0 ? (
                            <div className="rounded-xl bg-white p-10 text-center text-gray-500">
                                No menu items found.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {filteredMenus.map((menu) => (
                                    <article
                                        key={menu.id}
                                        className="overflow-hidden rounded-xl bg-white shadow-sm"
                                    >

                                        <div className="p-4">
                                            <div className="flex items-start justify-between gap-3">

                                                <div className="flex items-center justify-between gap-3">
                                                    <h3 className="min-w-0 font-bold text-slate-900">
                                                        {menu.menu_code && (
                                                            <span className="mr-2 text-slate-900">
                                                                {menu.menu_code}
                                                            </span>
                                                        )}
                                                        {menu.name}
                                                    </h3>

                                                </div>

                                                <span className="shrink-0 font-bold text-green-700">
                                                    RM {Number(menu.price).toFixed(2)}
                                                </span>
                                            </div>

                                            {!menu.available && (
                                                <p className="mt-3 font-bold text-red-600">
                                                    SOLD OUT
                                                </p>
                                            )}

                                            <button
                                                type="button"
                                                disabled={!menu.available || submitting}
                                                onClick={() => addToCart(menu)}
                                                className={`mt-4 w-full rounded-lg px-4 py-3 font-bold text-white ${menu.available && !submitting
                                                    ? "bg-blue-600 hover:bg-blue-700"
                                                    : "cursor-not-allowed bg-gray-400"
                                                    }`}
                                            >
                                                {menu.available ? "+ Add" : "Sold Out"}
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Cart */}
                    <aside className="rounded-xl bg-white p-5 shadow-sm lg:sticky lg:top-4">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-slate-900">
                                Current Order
                            </h2>
                            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-bold text-blue-800">
                                {cartQuantity} item(s)
                            </span>
                        </div>
                        <div className={`mb-4 rounded-lg p-3 ${orderType === "grab" ? "bg-green-50" : "bg-blue-50"}`}>
                            <p className={`text-sm font-medium ${orderType === "grab" ? "text-green-700" : "text-blue-700"}`}>ORDERING FOR</p>
                            <p className={`text-2xl font-bold ${orderType === "grab" ? "text-green-900" : "text-blue-900"}`}>
                                {orderType === "grab" ? "Grab Takeaway" : `Table ${tableId}`}
                            </p>
                        </div>

                        {cart.length === 0 ? (
                            <div className="rounded-lg bg-slate-50 p-6 text-center text-gray-500">
                                No items added yet. Select items from the menu.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {cart.map((item) => (
                                    <div
                                        key={item.cartKey}
                                        className="border-b border-gray-200 pb-4 last:border-b-0"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="font-semibold text-slate-900">
                                                    {item.name}
                                                </p>
                                                {item.customization && (
                                                    <p className="mt-1 text-sm font-medium text-blue-700">
                                                        {item.customization}
                                                    </p>
                                                )}
                                                <p className="mt-1 text-sm text-gray-500">
                                                    RM {Number(item.price).toFixed(2)} each
                                                </p>
                                            </div>

                                            <p className="shrink-0 font-bold text-slate-900">
                                                RM{" "}
                                                {(Number(item.price) * item.quantity).toFixed(2)}
                                            </p>
                                        </div>

                                        <div className="mt-3 flex items-center gap-3">
                                            <button
                                                type="button"
                                                aria-label={`Remove one ${item.name}`}
                                                onClick={() => changeQuantity(item.cartKey, -1)}
                                                disabled={submitting}
                                                className="h-9 w-9 rounded-lg border border-gray-300 font-bold text-slate-900 hover:bg-gray-100"
                                            >
                                                −
                                            </button>

                                            <span className="min-w-6 text-center font-bold text-slate-900">
                                                {item.quantity}
                                            </span>

                                            <button
                                                type="button"
                                                aria-label={`Add one ${item.name}`}
                                                onClick={() => changeQuantity(item.cartKey, 1)}
                                                disabled={submitting}
                                                className="h-9 w-9 rounded-lg border border-gray-300 font-bold text-slate-900 hover:bg-gray-100"
                                            >
                                                +
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setCart((previous) =>
                                                        previous.filter(
                                                            (cartItem) => cartItem.cartKey !== item.cartKey
                                                        )
                                                    )
                                                }
                                                disabled={submitting}
                                                className="ml-auto text-sm font-semibold text-red-600 hover:text-red-700"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="mt-5 border-t border-gray-200 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-lg font-bold text-slate-900">
                                    Total
                                </span>
                                <span className="text-2xl font-bold text-green-700">
                                    RM {cartTotal.toFixed(2)}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={() => void submitOrder()}
                                disabled={submitting || loading || cart.length === 0}
                                className={`mt-5 w-full rounded-lg px-4 py-4 font-bold text-white ${submitting || loading || cart.length === 0
                                    ? "cursor-not-allowed bg-gray-400"
                                    : "bg-green-600 hover:bg-green-700"
                                    }`}
                            >
                                {submitting ? "Submitting Order..." : "Confirm & Send Order"}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    if (cart.length === 0) return;

                                    if (window.confirm("Clear all items from this order?")) {
                                        setCart([]);
                                        setErrorMessage("");
                                        setSuccessMessage("");
                                    }
                                }}
                                disabled={submitting || cart.length === 0}
                                className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 font-semibold text-slate-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Clear Order
                            </button>

                            <p className="mt-3 text-xs text-gray-500">
                                Confirming sends this order to the kitchen. Payment is handled
                                separately in Cashier.
                            </p>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
export default function ManualOrderPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen p-8 text-center text-gray-600">
                    Loading order page...
                </div>
            }
        >
            <ManualOrderContent />
        </Suspense>
    );
}