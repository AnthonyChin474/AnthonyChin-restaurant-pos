export type CustomOption = {
  name: string;
  enabled: boolean;
};

export type CustomAddon = {
  name: string;
  price: number;
  enabled: boolean;
};

export type MenuCustomizationConfig = {
  ingredients: CustomOption[];
  addons: CustomAddon[];
  preferences: CustomOption[];
  setupStatus?: "suggested" | "confirmed";
};

const ingredients = [
  "Green Onion（葱）",
  "Sauce（酱）",
  "Ginger（姜）",
  "Salt（盐）",
  "Prawn（虾）",
  "Wood Ear Mushroom（木耳）",
  "Bonito（柴鱼）",
  "Sesame（芝麻）",
  "Egg（鸡蛋）",
  "Nori（紫菜）",
  "Onion（大葱）",
  "Naruto（鱼饼）",
  "White Cabbage（白菜）",
  "Mayonnaise",
  "Salad",
  "Fish Cake",
];

const ramenPreferences = [
  "Less Spicy（少辣）",
  "Less Oil（少油）",
  "Less Salt（少盐）",
  "Soft Ramen（拉面要软）",
  "Egg Fully Cooked（蛋全熟）",
];

export function getSuggestedCustomization(
  menu: { name: string; category_id: number }
): MenuCustomizationConfig {
  const name = menu.name.toLowerCase();
  const isRamen = menu.category_id === 1 ||
    menu.category_id === 2 && name.includes("ramen");
  const isUdon = menu.category_id === 2;
  const isRice = [3, 4, 5].includes(menu.category_id);
  const isOkonomiyaki = menu.category_id === 8;

  // Ingredient suggestions are deliberately conservative and must be
  // reviewed by the restaurant before being treated as the actual recipe.
  let suggestedIngredients: string[] = [];
  if (isRamen) {
    suggestedIngredients = [
      "Green Onion（葱）", "Sauce（酱）", "Ginger（姜）",
      "Salt（盐）", "Wood Ear Mushroom（木耳）", "Bonito（柴鱼）",
      "Sesame（芝麻）", "Egg（鸡蛋）", "Nori（紫菜）",
      "Onion（大葱）", "Naruto（鱼饼）",
    ];
  } else if (isUdon) {
    suggestedIngredients = [
      "Green Onion（葱）", "Sauce（酱）", "Ginger（姜）",
      "Salt（盐）", "Sesame（芝麻）", "Onion（大葱）",
    ];
  } else if (isRice) {
    suggestedIngredients = [
      "Green Onion（葱）", "Sauce（酱）", "Egg（鸡蛋）",
      "Onion（大葱）", "Sesame（芝麻）",
    ];
  } else if (isOkonomiyaki) {
    suggestedIngredients = [
      "Sauce（酱）", "Mayonnaise", "Bonito（柴鱼）",
      "Green Onion（葱）", "Onion（大葱）",
    ];
  }

  // Only offer prawn removal on dishes whose names indicate prawn/seafood.
  if (/ebi|prawn|shrimp|seafood/i.test(name) &&
      !suggestedIngredients.includes("Prawn（虾）")) {
    suggestedIngredients.push("Prawn（虾）");
  }

  const addons: CustomAddon[] = [];
  if (isRamen || isUdon) {
    addons.push(
      { name: isRamen ? "Extra Ramen（加面）" : "Extra Udon（加乌冬）", price: 1.80, enabled: true },
      { name: "Extra Rice（加饭）", price: 2.80, enabled: true },
      { name: "Ajitama（溏心蛋）", price: 2.50, enabled: true },
      { name: "Chashu（叉烧）", price: 9.90, enabled: false },
    );
  } else if (isRice) {
    addons.push(
      { name: "Extra Rice（加饭）", price: 2.80, enabled: true },
      { name: "Miso Soup（味噌汤）", price: 1.50, enabled: false },
    );
  } else if (isOkonomiyaki) {
    addons.push(
      { name: "Cheese", price: 1.80, enabled: true },
      { name: "Chicken Meat", price: 3.00, enabled: true },
      { name: "Pork Belly", price: 4.00, enabled: true },
      { name: "Sausage", price: 4.00, enabled: true },
      { name: "Bacon", price: 4.00, enabled: true },
      { name: "Shrimp", price: 6.00, enabled: true },
      { name: "Scallops", price: 6.00, enabled: true },
    );
  }

  const preferences = (isRamen ? ramenPreferences :
    isUdon || isRice || isOkonomiyaki
      ? ["Less Spicy（少辣）", "Less Oil（少油）", "Less Salt（少盐）"]
      : []).map((name) => ({ name, enabled: true }));

  return {
    ingredients: suggestedIngredients.map((name) => ({ name, enabled: true })),
    addons,
    preferences,
    setupStatus: "suggested",
  };
}

export function resolveCustomizationConfig(
  menu: { name: string; category_id: number; customization_config?: unknown }
): MenuCustomizationConfig {
  const saved = menu.customization_config as MenuCustomizationConfig | null | undefined;
  if (saved && Array.isArray(saved.ingredients) &&
      Array.isArray(saved.addons) && Array.isArray(saved.preferences)) {
    return saved;
  }
  return getSuggestedCustomization(menu);
}
