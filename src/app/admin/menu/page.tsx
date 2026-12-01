"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  MenuCustomizationConfig,
  resolveCustomizationConfig,
} from "@/lib/menu-customization";
interface MenuItem {
  id: number;
  category_id: number;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  available: boolean;
  customization_config?: MenuCustomizationConfig;
}

export default function MenuPage() {
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("1");
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [customizingMenu, setCustomizingMenu] = useState<MenuItem | null>(null);
  const [customizationDraft, setCustomizationDraft] = useState<MenuCustomizationConfig | null>(null);
  const [savingCustomization, setSavingCustomization] = useState(false);

  async function loadMenus() {
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .order("id");

    if (error) {
      console.log(error);
      return;
    }

    setMenus(data || []);
  }

  async function addMenu() {
    console.log("Button Clicked");

    const { data, error } = await supabase
      .from("menu_items")
      .insert([
        {
          category_id: Number(categoryId),
          name,
          description,
          price: Number(price),
        },
      ])
      .select();

    console.log("DATA:", data);
    console.log("ERROR:", error);

    if (!error) {
      setName("");
      setDescription("");
      setPrice("");
      loadMenus();
    }
  }
  async function toggleAvailable(
    id: number,
    current: boolean
  ) {
    const { error } = await supabase
      .from("menu_items")
      .update({
        available: !current,
      })
      .eq("id", id);

    if (error) {
      console.log(error);
      return;
    }

    loadMenus();
  }
  async function deleteMenu(id: number) {
    await supabase.from("menu_items").delete().eq("id", id);

    loadMenus();
  }

  async function uploadImage(
    event: React.ChangeEvent<HTMLInputElement>,
    menuId: number
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    const fileName = `${Date.now()}-${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("menu-images")
      .upload(fileName, file);

    if (uploadError) {
      console.log(uploadError);
      return;
    }

    const { data } = supabase.storage
      .from("menu-images")
      .getPublicUrl(fileName);

    await supabase
      .from("menu_items")
      .update({
        image_url: data.publicUrl,
      })
      .eq("id", menuId);

    loadMenus();
  }

  async function updateMenu() {
    if (!editingMenu) return;

    const { error } = await supabase
      .from("menu_items")
      .update({
        name: editingMenu.name,
        description: editingMenu.description,
        price: editingMenu.price,
        category_id: editingMenu.category_id,
      })
      .eq("id", editingMenu.id);

    if (error) {
      console.log(error);
      return;
    }

    setEditingMenu(null);
    loadMenus();
  }
  function openCustomizationEditor(menu: MenuItem) {
    setCustomizingMenu(menu);
    setCustomizationDraft(resolveCustomizationConfig(menu));
  }

  function updateCustomizationOption(
    section: "ingredients" | "preferences",
    index: number,
    enabled: boolean
  ) {
    setCustomizationDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        [section]: current[section].map((option, i) =>
          i === index ? { ...option, enabled } : option
        ),
      };
    });
  }

  function updateAddon(
    index: number,
    field: "enabled" | "price",
    value: boolean | number
  ) {
    setCustomizationDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        addons: current.addons.map((addon, i) =>
          i === index ? { ...addon, [field]: value } : addon
        ),
      };
    });
  }

  function addIngredientOption() {
    const value = window.prompt("Ingredient name (e.g. No Green Onion)");
    if (!value?.trim()) return;
    setCustomizationDraft((current) => current ? ({
      ...current,
      ingredients: [...current.ingredients, { name: value.trim(), enabled: true }],
    }) : current);
  }

  function addAddonOption() {
    const value = window.prompt("Add-on name");
    if (!value?.trim()) return;
    const priceValue = window.prompt("Add-on price in RM", "0.00");
    if (priceValue === null || !Number.isFinite(Number(priceValue))) return;
    setCustomizationDraft((current) => current ? ({
      ...current,
      addons: [...current.addons, {
        name: value.trim(),
        price: Number(priceValue),
        enabled: true,
      }],
    }) : current);
  }

  async function saveCustomization() {
    if (!customizingMenu || !customizationDraft) return;
    setSavingCustomization(true);
    const { error } = await supabase
      .from("menu_items")
      .update({
        customization_config: {
          ...customizationDraft,
          setupStatus: "confirmed",
        },
      })
      .eq("id", customizingMenu.id);
    setSavingCustomization(false);
    if (error) {
      alert(error.message);
      return;
    }
    setCustomizingMenu(null);
    setCustomizationDraft(null);
    await loadMenus();
    alert("Customization settings saved.");
  }

  async function importFullMenu() {
    const fullMenu = [
      {
        category_id: 1,
        name: "R1 Tonkotsu Ramen",
        description: "Tonkotsu Ramen",
        price: 21.9,
        available: true,
      },
      {
        category_id: 1,
        name: "R2 Kotsumiso Ramen",
        description: "Kotsumiso Ramen",
        price: 21.9,
        available: true,
      },
      {
        category_id: 1,
        name: "R3 Kotsu Spicy Ramen",
        description: "Kotsu Spicy Ramen",
        price: 21.9,
        available: true,
      }
    ];

    const { error } = await supabase
      .from("menu_items")
      .insert(fullMenu);

    if (error) {
      console.log(error);
      alert(error.message);
      return;
    }

    alert("Menu Imported");
    loadMenus();
  }
  useEffect(() => {
    loadMenus();
  }, []);

  return (
    <div className="min-h-screen bg-gray-100">
      <main className="p-4 md:p-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">
          Menu Management
        </h1>

        {/* Add Menu */}

        <div className="bg-white p-6 rounded-xl shadow mb-8">
          <h2 className="text-xl font-semibold mb-4">Add Menu Item</h2>

          <select
            className="w-full border border-gray-300 rounded p-3 mb-3 text-black"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="1">Ramen</option>
            <option value="2">Udon</option>
            <option value="3">Teishoku</option>
            <option value="4">Donburi</option>
            <option value="5">Chahan</option>
            <option value="6">Yakimono</option>
            <option value="7">Agemono</option>
            <option value="8">Okonomiyaki</option>
            <option value="9">Okazu</option>
            <option value="10">Beverages</option>
            <option value="11">Add On</option>
          </select>

          <input
            className="w-full border border-gray-300 rounded p-3 mb-3 text-black"
            placeholder="Menu Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <input
            className="w-full border border-gray-300 rounded p-3 mb-3 text-black"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <input
            className="w-full border border-gray-300 rounded p-3 mb-3 text-black"
            placeholder="Price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />

          <div className="flex gap-3">
            <button
              onClick={addMenu}
              className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg"
            >
              Add Menu
            </button>

            <button
              onClick={importFullMenu}
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg"
            >
              Import Full Menu
            </button>
          </div>
        </div>
        {editingMenu && (
          <div className="bg-yellow-50 border border-yellow-300 p-6 rounded-xl shadow mb-8">

            <h2 className="text-xl font-bold mb-4 text-black">
              Edit Menu
            </h2>

            <input
              className="w-full border rounded p-3 mb-3 text-black"
              value={editingMenu.name}
              onChange={(e) =>
                setEditingMenu({
                  ...editingMenu,
                  name: e.target.value,
                })
              }
            />

            <input
              className="w-full border rounded p-3 mb-3 text-black"
              value={editingMenu.description}
              onChange={(e) =>
                setEditingMenu({
                  ...editingMenu,
                  description: e.target.value,
                })
              }
            />

            <input
              type="number"
              className="w-full border rounded p-3 mb-3 text-black"
              value={editingMenu.price}
              onChange={(e) =>
                setEditingMenu({
                  ...editingMenu,
                  price: Number(e.target.value),
                })
              }
            />

            <button
              onClick={updateMenu}
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded mr-3"
            >
              Save
            </button>

            <button
              onClick={() => setEditingMenu(null)}
              className="bg-gray-500 hover:bg-gray-600 text-white px-5 py-3 rounded"
            >
              Cancel
            </button>

          </div>
        )}
        {customizingMenu && customizationDraft && (
          <div className="bg-white border border-purple-200 p-6 rounded-xl shadow mb-8 text-gray-900">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-xl font-bold">Customize: {customizingMenu.name}</h2>
              <button
                onClick={() => { setCustomizingMenu(null); setCustomizationDraft(null); }}
                className="text-gray-500 hover:text-black text-2xl"
                aria-label="Close customization editor"
              >
                ×
              </button>
            </div>
            <p className="text-sm text-amber-700 mb-5">
              Suggested ingredients are not confirmed recipes. Please check them against your actual dish before saving.
            </p>

            <section className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-lg">Ingredients customers can remove</h3>
                <button onClick={addIngredientOption} className="text-sm bg-gray-800 text-white px-3 py-2 rounded">+ Add ingredient</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {customizationDraft.ingredients.map((option, index) => (
                  <label key={`${option.name}-${index}`} className="flex items-center gap-2 border rounded-lg p-3">
                    <input
                      type="checkbox"
                      checked={option.enabled}
                      onChange={(e) => updateCustomizationOption("ingredients", index, e.target.checked)}
                    />
                    <span>{option.name}</span>
                  </label>
                ))}
                {customizationDraft.ingredients.length === 0 && <p className="text-sm text-gray-500">No removable ingredients configured.</p>}
              </div>
            </section>

            <section className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-lg">Add-ons and prices</h3>
                <button onClick={addAddonOption} className="text-sm bg-gray-800 text-white px-3 py-2 rounded">+ Add add-on</button>
              </div>
              <div className="space-y-2">
                {customizationDraft.addons.map((addon, index) => (
                  <div key={`${addon.name}-${index}`} className="grid grid-cols-[1fr_100px_auto] gap-3 items-center border rounded-lg p-3">
                    <label className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={addon.enabled}
                        onChange={(e) => updateAddon(index, "enabled", e.target.checked)}
                      />
                      <span>{addon.name}</span>
                    </label>
                    <label className="text-sm">
                      RM
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="w-full border rounded p-2 text-gray-900"
                        value={addon.price}
                        onChange={(e) => updateAddon(index, "price", Number(e.target.value))}
                      />
                    </label>
                    <span className="text-xs text-gray-500">{addon.enabled ? "Shown" : "Hidden"}</span>
                  </div>
                ))}
                {customizationDraft.addons.length === 0 && <p className="text-sm text-gray-500">No add-ons configured.</p>}
              </div>
            </section>

            <section className="mb-6">
              <h3 className="font-semibold text-lg mb-3">Cooking preferences</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {customizationDraft.preferences.map((option, index) => (
                  <label key={`${option.name}-${index}`} className="flex items-center gap-2 border rounded-lg p-3">
                    <input
                      type="checkbox"
                      checked={option.enabled}
                      onChange={(e) => updateCustomizationOption("preferences", index, e.target.checked)}
                    />
                    <span>{option.name}</span>
                  </label>
                ))}
              </div>
            </section>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={saveCustomization}
                disabled={savingCustomization}
                className="bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white px-5 py-3 rounded-lg"
              >
                {savingCustomization ? "Saving..." : "Save Customization"}
              </button>
              <button
                onClick={() => { setCustomizingMenu(null); setCustomizationDraft(null); }}
                className="bg-gray-500 hover:bg-gray-600 text-white px-5 py-3 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Menu List */}

        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left p-4">ID</th>
                <th className="text-left p-4">Image</th>
                <th className="text-left p-4">Name</th>
                <th className="text-left p-4">Description</th>
                <th className="text-left p-4">Price</th>
                <th className="text-left p-4">Action</th>
              </tr>
            </thead>

            <tbody>
              {menus.map((menu) => (
                <tr key={menu.id} className="border-t">

                  <td className="p-4">
                    {menu.id}
                  </td>

                  <td className="p-4">
                    {menu.image_url ? (
                      <img
                        src={menu.image_url}
                        alt={menu.name}
                        className="w-16 h-16 object-cover rounded-lg border"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center text-xs text-gray-500">
                        No Image
                      </div>
                    )}
                  </td>

                  <td className="p-4 font-medium">
                    {menu.name}
                  </td>

                  <td className="p-4">
                    {menu.description}
                  </td>

                  <td className="p-4">
                    RM {menu.price}
                  </td>

                  <td className="p-4 space-x-2">

                    <label className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded cursor-pointer">

                      Upload

                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => uploadImage(e, menu.id)}
                      />

                    </label>

                    <button
                      onClick={() => openCustomizationEditor(menu)}
                      className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded"
                    >
                      Customize
                    </button>

                    <button
                      onClick={() => setEditingMenu(menu)}
                      className="bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-1 rounded"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() =>
                        toggleAvailable(
                          menu.id,
                          menu.available
                        )
                      }
                      className={
                        menu.available
                          ? "bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                          : "bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded"
                      }
                    >
                      {menu.available
                        ? "Available"
                        : "Sold Out"}
                    </button>

                    <button
                      onClick={() => deleteMenu(menu.id)}
                      className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded"
                    >
                      Delete
                    </button>

                  </td>

                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
