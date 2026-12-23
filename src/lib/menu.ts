export const CHEESE = 30;
export const NO_VEG = 30;

export const MENU = [
  {
    id: "chicken",
    name: "ไก่",
    price: 80,
    blurb: "ไก่ย่าง ผักสลัด มะเขือเทศ และหอมหัวใหญ่",
    image: "/menu/chicken.jpg",
    tag: "ขายดี",
  },
  {
    id: "beef",
    name: "เนื้อ",
    price: 100,
    blurb: "เนื้อย่าง ผักสลัด มะเขือเทศ และหอมหัวใหญ่",
    image: "/menu/beef.jpg",
    tag: "",
  },
  {
    id: "chicken-beef",
    name: "ไก่ผสมเนื้อ",
    price: 110,
    blurb: "ไก่กับเนื้อในแผ่นเดียว ผักสลัด มะเขือเทศ และหอมหัวใหญ่",
    image: "/menu/chicken-beef.jpg",
    tag: "",
  },
  {
    id: "chicken-tuna",
    name: "ไก่ผสมทูน่า",
    price: 110,
    blurb: "ไก่กับทูน่า ผักสลัด มะเขือเทศ และหอมหัวใหญ่",
    image: "/menu/chicken-tuna.jpg",
    tag: "",
  },
  {
    id: "triple",
    name: "ไก่เนื้อทูน่า",
    price: 120,
    blurb: "ไก่ เนื้อ และทูน่า พร้อมผักสลัด มะเขือเทศ และหอมหัวใหญ่",
    image: "/menu/triple.jpg",
    tag: "จัดเต็ม",
  },
] as const;

export type MenuId = (typeof MENU)[number]["id"];

export function findMenu(id: string) {
  return MENU.find((item) => item.id === id) ?? null;
}

export function unitPrice(menuId: string, cheese: boolean, noVeg = false) {
  const item = findMenu(menuId);
  if (!item) return 0;
  return item.price + (cheese ? CHEESE : 0) + (noVeg ? NO_VEG : 0);
}
