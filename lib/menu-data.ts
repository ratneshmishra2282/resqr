export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  isAvailable: boolean;
}

export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  {
    id: "m1",
    name: "Butter Chicken",
    description: "Tender chicken cooked in a rich, creamy, and mildly spiced tomato sauce.",
    price: 360,
    category: "Main Course",
    image: "https://picsum.photos/seed/butterchicken/300/200",
    isAvailable: true
  },
  {
    id: "m2",
    name: "Paneer Tikka",
    description: "Spiced cottage cheese chunks marinated in yogurt and grilled in a clay oven.",
    price: 290,
    category: "Appetizers",
    image: "https://picsum.photos/seed/paneertikka/300/200",
    isAvailable: true
  },
  {
    id: "m3",
    name: "Garlic Naan",
    description: "Leavened flatbread brushed with molten butter and minced garlic.",
    price: 60,
    category: "Breads",
    image: "https://picsum.photos/seed/garlicnaan/300/200",
    isAvailable: true
  },
  {
    id: "m4",
    name: "Dal Makhani",
    description: "Slow-cooked black lentils in cream and butter, simmered overnight.",
    price: 240,
    category: "Main Course",
    image: "https://picsum.photos/seed/dalmakhani/300/200",
    isAvailable: true
  },
  {
    id: "m5",
    name: "Mango Lassi",
    description: "Thick yogurt drink made with fresh sweet mango puree and cardamom.",
    price: 110,
    category: "Beverages",
    image: "https://picsum.photos/seed/mangolassi/300/200",
    isAvailable: true
  },
  {
    id: "m6",
    name: "Hyderabadi Chicken Biryani",
    description: "Fragrant basmati rice layered with spiced chicken, caramelized onions, and saffron.",
    price: 340,
    category: "Main Course",
    image: "https://picsum.photos/seed/biryani/300/200",
    isAvailable: true
  },
  {
    id: "m7",
    name: "Crispy Samosa",
    description: "Golden flaky pastry stuffed with perfectly seasoned potato and green pea mash.",
    price: 80,
    category: "Appetizers",
    image: "https://picsum.photos/seed/samosa/300/200",
    isAvailable: true
  },
  {
    id: "m8",
    name: "Fresh Lemon Soda",
    description: "Bubbly lime juice served with your choice of sweet, salted, or mixed syrup.",
    price: 90,
    category: "Beverages",
    image: "https://picsum.photos/seed/lemon/300/200",
    isAvailable: true
  }
];
