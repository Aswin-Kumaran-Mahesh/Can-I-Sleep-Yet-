export type DrinkOption = {
  id: string;
  label: string;
  category: "Energy" | "Coffee" | "Tea/Soda" | "Custom";
  defaultMg: number;
  sizes?: { label: string; mg: number }[];
};

export const DRINKS: DrinkOption[] = [
  {
    id: "monster",
    label: "Monster",
    category: "Energy",
    defaultMg: 160,
    sizes: [
      { label: "12 oz", mg: 120 },
      { label: "16 oz", mg: 160 },
      { label: "24 oz", mg: 240 },
    ],
  },
  {
    id: "redbull",
    label: "Red Bull",
    category: "Energy",
    defaultMg: 80,
    sizes: [
      { label: "8.4 oz", mg: 80 },
      { label: "12 oz", mg: 114 },
      { label: "16 oz", mg: 151 },
    ],
  },
  {
    id: "celsius",
    label: "Celsius",
    category: "Energy",
    defaultMg: 200,
    sizes: [{ label: "12 oz", mg: 200 }],
  },
  { id: "coffee", label: "Brewed coffee", category: "Coffee", defaultMg: 95 },
  { id: "espresso", label: "Espresso (1 shot)", category: "Coffee", defaultMg: 64 },
  { id: "coldbrew", label: "Cold brew", category: "Coffee", defaultMg: 200 },
  { id: "blacktea", label: "Black tea", category: "Tea/Soda", defaultMg: 47 },
  { id: "greentea", label: "Green tea", category: "Tea/Soda", defaultMg: 28 },
  { id: "coke", label: "Coke", category: "Tea/Soda", defaultMg: 34 },
  { id: "other", label: "Other (enter caffeine)", category: "Custom", defaultMg: 0 },
];
