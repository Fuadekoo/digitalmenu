/**
 * Demo content for the seed. Prices are in Br. Edit freely.
 */
import type { ImageSource } from "./seed-images";

export interface SeedProduct {
  name: string;
  description: string;
  price: number;
  discount?: number;
  featured?: boolean;
  image: ImageSource;
}

export interface SeedCategory {
  name: string;
  image: ImageSource;
  products: SeedProduct[];
}

const gen = { generate: true } as const;

export const MENU: SeedCategory[] = [
  {
    name: "Breakfast",
    image: { meal: "Full English Breakfast" },
    products: [
      { name: "Full English Breakfast", description: "Eggs, sausage, beans, mushrooms, grilled tomato and toast", price: 420, featured: true, image: { meal: "Full English Breakfast" } },
      { name: "Shakshuka", description: "Eggs poached in a spiced tomato and pepper sauce, with bread", price: 280, image: { meal: "Shakshuka" } },
      { name: "French Omelette", description: "Soft three-egg omelette with herbs and butter", price: 220, image: { meal: "French Omelette" } },
      { name: "Banana Pancakes", description: "Fluffy pancakes with caramelised banana and honey", price: 260, image: { meal: "Banana Pancakes" } },
      { name: "Breakfast Pastries", description: "Fruit and cream cheese pastries, baked every morning", price: 180, image: { meal: "Fruit and Cream Cheese Breakfast Pastries" } },
      { name: "Chechebsa", description: "Shredded flatbread tossed in spiced butter and berbere, with honey", price: 230, image: gen },
      { name: "Ful Medames", description: "Slow-cooked fava beans with tomato, onion, chili and fresh bread", price: 210, image: gen },
    ],
  },
  {
    name: "Ethiopian",
    image: gen,
    products: [
      { name: "Doro Wat", description: "Chicken simmered in berbere and niter kibbeh, with egg and injera", price: 550, featured: true, image: gen },
      { name: "Special Kitfo", description: "Minced beef with mitmita and spiced butter, served with ayib and gomen", price: 620, image: gen },
      { name: "Derek Tibs", description: "Crispy pan-fried beef with onion, rosemary and green chili", price: 480, image: gen },
      { name: "Beyaynetu", description: "Colourful fasting platter of lentils, chickpeas, greens and salads on injera", price: 380, discount: 10, image: gen },
      { name: "Shiro Tegabino", description: "Bubbling chickpea stew served in a clay pot", price: 260, image: gen },
      { name: "Zilzil Tibs", description: "Strips of beef sautéed with awaze, onion and peppers", price: 520, image: gen },
    ],
  },
  {
    name: "Burgers & Sandwiches",
    image: { meal: "Aussie Burgers" },
    products: [
      { name: "Aussie Burger", description: "Beef patty, egg, beetroot, cheese and caramelised onion", price: 450, featured: true, image: { meal: "Aussie Burgers" } },
      { name: "Lamb Tzatziki Burger", description: "Spiced lamb burger with cool cucumber yogurt sauce", price: 520, image: { meal: "Lamb Tzatziki Burgers" } },
      { name: "Chicken & Halloumi Burger", description: "Grilled chicken, halloumi, rocket and chili mayo", price: 480, discount: 10, image: { meal: "halloumi" } },
      { name: "Kofta Burger", description: "Herby beef kofta, tahini and pickled onions", price: 430, image: { meal: "kofta burgers" } },
      { name: "Cuban Sandwich", description: "Roast pork, ham, Swiss cheese, pickles and mustard", price: 380, image: { meal: "Cuban Sandwich" } },
      { name: "Falafel Pita", description: "Crispy falafel, salad and tahini in warm pita", price: 300, image: { meal: "Falafel Pita Sandwich with Tahini Sauce" } },
    ],
  },
  {
    name: "Pizza",
    image: { meal: "Pizza Express Margherita" },
    products: [
      { name: "Margherita Pizza", description: "Tomato, mozzarella and fresh basil on a thin crust", price: 420, featured: true, image: { meal: "Pizza Express Margherita" } },
      { name: "Pepperoni Pizza", description: "Tomato, mozzarella and spicy pepperoni", price: 520, discount: 10, image: { meal: "Matambre a la Pizza" } },
      { name: "Tibs Pizza", description: "Our signature: spiced beef tibs, onion, jalapeño and awaze drizzle", price: 560, image: gen },
      { name: "Veggie Supreme", description: "Peppers, mushrooms, olives, onion and sweetcorn", price: 460, image: gen },
    ],
  },
  {
    name: "Pasta",
    image: { meal: "Spaghetti Bolognese" },
    products: [
      { name: "Lasagne", description: "Layers of beef ragù, béchamel and parmesan, baked to order", price: 460, featured: true, image: { meal: "Lasagne" } },
      { name: "Spaghetti Bolognese", description: "Slow-cooked beef and tomato ragù", price: 380, image: { meal: "Spaghetti Bolognese" } },
      { name: "Spaghetti Carbonara", description: "Egg, parmesan, black pepper and crispy bacon", price: 420, image: { meal: "Spaghetti alla Carbonara" } },
      { name: "Fettuccine Alfredo", description: "Creamy parmesan sauce with butter and nutmeg", price: 400, image: { meal: "Fettucine alfredo" } },
      { name: "Penne Arrabbiata", description: "Spicy tomato, garlic and chili sauce", price: 340, image: { meal: "Spicy Arrabiata Penne" } },
    ],
  },
  {
    name: "Grill & Mains",
    image: { meal: "Steak Diane" },
    products: [
      { name: "Steak Diane", description: "Pan-seared beef fillet in a creamy mushroom and brandy sauce", price: 750, featured: true, image: { meal: "Steak Diane" } },
      { name: "Tandoori Chicken", description: "Yogurt-marinated chicken from the grill, with rice and salad", price: 520, image: { meal: "Tandoori chicken" } },
      { name: "Lamb Tagine", description: "Lamb slow-cooked with apricots, almonds and warm spices", price: 680, image: { meal: "Lamb Tagine" } },
      { name: "Lamb Biryani", description: "Fragrant basmati rice layered with spiced lamb", price: 560, image: { meal: "Lamb Biryani" } },
      { name: "Honey Teriyaki Salmon", description: "Glazed salmon fillet with steamed rice and greens", price: 820, image: { meal: "Honey Teriyaki Salmon" } },
      { name: "Chicken Fried Rice", description: "Wok-fried rice with chicken, egg and vegetables", price: 360, discount: 15, image: { meal: "Chicken Fried Rice" } },
    ],
  },
  {
    name: "Salads & Soups",
    image: { meal: "Salmon Avocado Salad" },
    products: [
      { name: "Salmon Avocado Salad", description: "Smoked salmon, avocado, leaves and lemon dressing", price: 480, image: { meal: "Salmon Avocado Salad" } },
      { name: "Tuna Niçoise", description: "Tuna, egg, potatoes, green beans and olives", price: 420, image: { meal: "Tuna Nicoise" } },
      { name: "Shopska Salad", description: "Tomato, cucumber, peppers and grated white cheese", price: 240, image: { meal: "Shopska Salad" } },
      { name: "French Onion Soup", description: "Caramelised onion broth with a cheesy crouton", price: 220, image: { meal: "French Onion Soup" } },
    ],
  },
  {
    name: "Desserts",
    image: { meal: "New York cheesecake" },
    products: [
      { name: "New York Cheesecake", description: "Rich baked vanilla cheesecake on a biscuit base", price: 280, featured: true, image: { meal: "New York cheesecake" } },
      { name: "Carrot Cake", description: "Spiced carrot cake with cream cheese frosting", price: 220, image: { meal: "Carrot Cake" } },
      { name: "Chocolate Raspberry Brownies", description: "Fudgy brownies with fresh raspberries", price: 200, image: { meal: "Chocolate Raspberry Brownies" } },
      { name: "Sticky Toffee Pudding", description: "Warm date sponge with toffee sauce", price: 260, discount: 15, image: { meal: "Sticky Toffee Pudding" } },
      { name: "Apple & Blackberry Crumble", description: "Baked fruit under a buttery crumble", price: 240, image: { meal: "Apple & Blackberry Crumble" } },
      { name: "Strawberry Tart", description: "Crisp pastry, vanilla cream and fresh strawberries", price: 250, image: { meal: "Strawberry tart" } },
    ],
  },
  {
    name: "Hot Drinks",
    image: gen,
    products: [
      { name: "Buna (Ethiopian Coffee)", description: "Freshly roasted coffee brewed in a jebena, served with popcorn", price: 70, featured: true, image: gen },
      { name: "Macchiato", description: "Espresso with a cloud of steamed milk", price: 70, image: gen },
      { name: "Spris", description: "Layered coffee and tea, a local favourite", price: 60, image: gen },
      { name: "Ginger Tea", description: "Fresh ginger, lemon and honey", price: 55, image: gen },
      { name: "Hot Chocolate", description: "Rich drinking chocolate with steamed milk", price: 120, image: { drink: "Hot Chocolate to Die for" } },
    ],
  },
  {
    name: "Fresh Juices & Smoothies",
    image: { drink: "Mango Orange Smoothie" },
    products: [
      { name: "Mango Orange Smoothie", description: "Mango, fresh orange and yogurt", price: 160, featured: true, image: { drink: "Mango Orange Smoothie" } },
      { name: "Strawberry Lemonade", description: "Freshly squeezed lemons with strawberries", price: 140, image: { drink: "Strawberry Lemonade" } },
      { name: "Banana Milkshake", description: "Banana, milk, a scoop of ice cream", price: 170, image: { drink: "Banana Milk Shake" } },
      { name: "Mango Lassi", description: "Mango blended with yogurt and cardamom", price: 150, image: { drink: "Lassi - Mango" } },
      { name: "Limeade", description: "Fresh lime, mint and a touch of sugar", price: 110, image: { drink: "Limeade" } },
      { name: "Iced Coffee", description: "Cold brew over ice with milk", price: 130, image: { drink: "Iced Coffee" } },
      { name: "Spris Juice", description: "Layered avocado, mango and papaya juice", price: 150, discount: 10, image: gen },
    ],
  },
  {
    name: "Drinks",
    image: gen,
    products: [
      { name: "Coke", description: "330 ml, chilled", price: 60, image: gen },
      { name: "Water", description: "Bottled mineral water, 500 ml", price: 35, image: gen },
      { name: "Sparkling Water", description: "Ambo mineral water, 500 ml", price: 45, image: gen },
      { name: "Fresh Orange Juice", description: "Squeezed to order", price: 120, image: { drink: "Orangeade" } },
    ],
  },
];

export const PROMOTIONS: { title: string; description: string; image: ImageSource }[] = [
  { title: "Summer Special", description: "20% off all pizzas every weekday from 12 to 3 pm.", image: { meal: "Pizza Express Margherita" } },
  { title: "Drink Deal", description: "Buy 2 smoothies, get the 3rd free.", image: { drink: "Mango Orange Smoothie" } },
  { title: "Welcome Offer", description: "A free dessert with your first order today.", image: { meal: "New York cheesecake" } },
  { title: "Coffee Ceremony", description: "Traditional buna every afternoon at 4 pm in the garden.", image: gen },
];

export const AREAS = ["Main hall", "Terrace", "Garden", "VIP room"];

/** 12 tables: [number, area index] */
export const TABLES: { tNumber: number; area: number }[] = Array.from({ length: 12 }, (_, i) => ({
  tNumber: i + 1,
  area: i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3,
}));

/** Extra waiters besides the demo waiter (Ali). */
export const WAITERS = [
  { username: "Ali", phone: "0911000001" },
  { username: "Sara", phone: "0911000002" },
  { username: "Dawit Haile", phone: "0911000003" },
  { username: "Hana Girma", phone: "0911000004" },
];

export const SAMPLE_ACCOUNTS = [
  { type: "bank", bankName: "Commercial Bank of Ethiopia", accountNumber: "1000123456789", instructions: "Sample account for the demo. Write your table number as the reason." },
  { type: "mobile_money", bankName: "Telebirr", accountNumber: "0911000000", instructions: "Sample wallet for the demo." },
  { type: "bank", bankName: "Awash Bank", accountNumber: "01320123456700", instructions: null },
] as const;

export const FEEDBACK = [
  { clientName: "Selam", phone: "0911222333", message: "Great service and the doro wat was excellent!", rate: 5 },
  { clientName: "Abel", phone: null, message: "Loved ordering from my phone, food came fast.", rate: 5 },
  { clientName: "Martha", phone: "0911444555", message: "Pizza was delicious, coffee ceremony was a lovely touch.", rate: 4 },
  { clientName: "Daniel", phone: null, message: "Good food, a bit busy on Friday evening.", rate: 4 },
  { clientName: "Liya", phone: null, message: "The mango smoothie is the best in town.", rate: 5 },
];
