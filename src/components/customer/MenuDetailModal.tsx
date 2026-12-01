"use client";

import { useMemo, useState } from "react";

type Option = { name: string; enabled: boolean };
type Addon = { name: string; price: number; enabled: boolean };
type Config = {
    ingredients?: Option[];
    addons?: Addon[];
    preferences?: Option[];
    setupStatus?: "suggested" | "confirmed";
};

interface MenuItem {
    id: number;
    category_id: number;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    available: boolean;
    customization_config?: Config | null;
}

interface MenuDetailModalProps {
    menu: MenuItem | null;
    onClose: () => void;
    onAdd: (menu: MenuItem, customization: string | null, finalPrice: number) => void;
}

export default function MenuDetailModal({ menu, onClose, onAdd }: MenuDetailModalProps) {
    const config = menu?.customization_config;
    const confirmed = config?.setupStatus === "confirmed";
    const ingredients = confirmed ? (config?.ingredients || []).filter((x) => x.enabled) : [];
    const addons = confirmed ? (config?.addons || []).filter((x) => x.enabled) : [];
    const preferences = confirmed ? (config?.preferences || []).filter((x) => x.enabled) : [];

    const [removed, setRemoved] = useState<string[]>([]);
    const [selectedPreferences, setSelectedPreferences] = useState<string[]>([]);
    const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});

    const addonTotal = useMemo(() => addons.reduce((sum, addon) => sum + (addonQuantities[addon.name] || 0) * Number(addon.price || 0), 0), [addons, addonQuantities]);

    if (!menu) return null;

    function submit() {
        const selectedAddons = addons
            .filter((addon) => (addonQuantities[addon.name] || 0) > 0)
            .map((addon) => `${addon.name} x${addonQuantities[addon.name]} (+RM ${(Number(addon.price) * addonQuantities[addon.name]).toFixed(2)})`);
        const details = [
            ...removed.map((name) => `No ${name}`),
            ...selectedAddons,
            ...selectedPreferences,
        ];
        onAdd(menu!, details.length ? details.join(" | ") : null, Number(menu!.price) + addonTotal);
        setRemoved([]);
        setSelectedPreferences([]);
        setAddonQuantities({});
        onClose();
    }

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999] p-4" onClick={onClose}>
            <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(event) => event.stopPropagation()}>
                {menu.image_url && <img src={menu.image_url} alt={menu.name} className="w-full h-52 object-cover" />}
                <div className="p-5">
                    <h2 className="text-xl font-bold text-black">{menu.name}</h2>
                    <p className="text-sm text-gray-600 mt-1">{menu.description}</p>
                    <p className="text-lg font-bold text-green-700 mt-3">RM {Number(menu.price).toFixed(2)}</p>

                    {confirmed && ingredients.length > 0 && <section className="mt-5">
                        <h3 className="font-bold text-black mb-2">Remove Ingredients</h3>
                        <p className="text-xs text-gray-500 mb-2">Uncheck ingredients you do not want.</p>
                        <div className="space-y-2">{ingredients.map((item) => <label key={item.name} className="flex items-center gap-3 text-sm text-black">
                            <input type="checkbox" checked={!removed.includes(item.name)} onChange={(event) => setRemoved((old) => event.target.checked ? old.filter((x) => x !== item.name) : [...old, item.name])} className="h-4 w-4" />
                            {item.name}
                        </label>)}</div>
                    </section>}

                    {confirmed && addons.length > 0 && <section className="mt-5">
                        <h3 className="font-bold text-black mb-2">Add Extras</h3>
                        <div className="space-y-3">{addons.map((addon) => <div key={addon.name} className="flex items-center justify-between gap-3 text-sm">
                            <div className="text-black">{addon.name}<div className="text-gray-500">+ RM {Number(addon.price).toFixed(2)}</div></div>
                            <div className="flex items-center gap-3"><button type="button" onClick={() => setAddonQuantities((old) => ({ ...old, [addon.name]: Math.max(0, (old[addon.name] || 0) - 1) }))} className="w-8 h-8 rounded bg-gray-200 text-black">−</button><span className="w-4 text-center text-black">{addonQuantities[addon.name] || 0}</span><button type="button" onClick={() => setAddonQuantities((old) => ({ ...old, [addon.name]: (old[addon.name] || 0) + 1 }))} className="w-8 h-8 rounded bg-green-600 text-white">+</button></div>
                        </div>)}</div>
                    </section>}

                    {confirmed && preferences.length > 0 && <section className="mt-5">
                        <h3 className="font-bold text-black mb-2">Preferences</h3>
                        <div className="space-y-2">{preferences.map((item) => <label key={item.name} className="flex items-center gap-3 text-sm text-black"><input type="checkbox" checked={selectedPreferences.includes(item.name)} onChange={(event) => setSelectedPreferences((old) => event.target.checked ? [...old, item.name] : old.filter((x) => x !== item.name))} className="h-4 w-4" />{item.name}</label>)}</div>
                    </section>}

                    {!confirmed && <p className="mt-4 text-xs text-gray-500">No customization options are currently available for this item.</p>}
                    <div className="border-t mt-5 pt-4 flex justify-between font-bold text-black"><span>Total per item</span><span>RM {(Number(menu.price) + addonTotal).toFixed(2)}</span></div>
                    <div className="flex gap-3 mt-4"><button onClick={onClose} className="flex-1 bg-gray-200 text-black py-3 rounded-lg">Close</button><button onClick={submit} disabled={!menu.available} className="flex-1 bg-blue-600 text-white py-3 rounded-lg disabled:bg-gray-400">Add To Cart</button></div>
                </div>
            </div>
        </div>
    );
}
