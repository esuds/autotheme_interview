import type { Product } from "./types.js";

export const catalog: Product[] = [
  { id: "starter",      name: "Starter Pack",    description: "A welcome bundle to begin your journey",  price: 0.99,  emoji: "🎁" },
  { id: "gems-small",   name: "Pouch of Gems",   description: "100 sparkling gems",                       price: 4.99,  emoji: "💎" },
  { id: "gems-large",   name: "Chest of Gems",   description: "550 gems plus a bonus 50",                 price: 19.99, emoji: "💠" },
  { id: "coins",        name: "Treasure Vault",  description: "10,000 gold coins",                        price: 49.99, emoji: "🪙" },
  { id: "weapon",       name: "Mythic Weapon",   description: "A legendary blade of unmatched power",     price: 9.99,  emoji: "⚔️" },
  { id: "potions",      name: "Potion Bundle",   description: "Health, mana, and rage potions",           price: 14.99, emoji: "🧪" },
];
