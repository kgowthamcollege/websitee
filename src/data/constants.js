export const WHATSAPP_NUMBER = "918682001729"; // no + or spaces
export const UPI_ID ="8682001729@pthdfc";
export const STUDIO_ADDRESS = "34, Razaak Garden Main, Razaak Garden, Ayyavo Colony, Arumbakkam, Chennai - 600106, Tamil Nadu";

export const PRODUCTS = [
  { id: "mug", cat: "Drinkware", name: "Photo Mug", price: 349, gradient: "linear-gradient(135deg,#C85A45,#E9DBC4)", image: "/assets/photo-mug.jpeg" },
  { id: "keychain", cat: "Accessories", name: "Photo Keychain", price: 199, gradient: "linear-gradient(135deg,#C99A47,#FAF6EF)", image: "/assets/keychain-photo.jpeg" },
  { id: "cushion", cat: "Home", name: "Photo Cushion Cover", price: 549, gradient: "linear-gradient(135deg,#E9DBC4,#8A9A7E)", image: "/assets/cushion-mug-combo.jpeg" },
  { id: "photobook", cat: "Keepsakes", name: "Personalized Photo Book", price: 299, gradient: "linear-gradient(135deg,#C85A45,#C99A47)", image: "/assets/mini-photo-book.jpeg" },
  { id: "penstand", cat: "Desk", name: "Photo Pen Stand", price: 399, gradient: "linear-gradient(135deg,#8A9A7E,#C99A47)", image: "/assets/pen-stand.jpeg" },
  { id: "pen", cat: "Stationery", name: "Customized Pen", price: 149, gradient: "linear-gradient(135deg,#C99A47,#C85A45)", image: "/assets/customized-pen.jpeg" },
];

// Each shape is cropped out of /assets/keychain-photo.jpeg (736x736):
// cx/cy is the centre of the keychain in that image, s is the crop size in px.
export const KEYCHAIN_SHAPES = [
  { id: "cap", name: "Cap", cx: 105, cy: 193, s: 150 },
  { id: "rectangle", name: "Rectangle", cx: 235, cy: 193, s: 150 },
  { id: "diamond-heart", name: "Diamond Heart", cx: 362, cy: 193, s: 150 },
  { id: "heart", name: "Heart", cx: 487, cy: 193, s: 150 },
  { id: "square-cut", name: "Square Cut", cx: 617, cy: 193, s: 150 },
  { id: "love", name: "Love", cx: 122, cy: 362, s: 124 },
  { id: "friend", name: "Friend", cx: 265, cy: 362, s: 124 },
  { id: "oval", name: "Oval", cx: 387, cy: 362, s: 124 },
  { id: "round", name: "Round", cx: 517, cy: 362, s: 124 },
  { id: "flower", name: "Flower", cx: 630, cy: 362, s: 124 },
  { id: "dog-tag", name: "Dog Tag", cx: 95, cy: 520, s: 124 },
  { id: "half-corner", name: "Half Corner", cx: 253, cy: 520, s: 124 },
  { id: "hexagon", name: "Hexagon", cx: 390, cy: 520, s: 124 },
  { id: "leaf-heart", name: "Leaf Heart", cx: 518, cy: 520, s: 124 },
  { id: "apple", name: "Apple", cx: 627, cy: 520, s: 124 },
];

export const PEN_COLORS = [
  { id: "black", name: "Black", image: "/assets/pen-black.jpeg" },
  { id: "blue", name: "Blue", image: "/assets/pen-blue.jpeg" },
  { id: "silver", name: "Silver", image: "/assets/pen-silver.jpeg" },
];

export const PEN_NAME_MAX = 25;

export const PEN_DETAILS = [
  "Your name or company name printed on the barrel",
  "Metal body with a silver clip and tip",
  "48 hours in Chennai, 3–5 days across India",
];

export const FRAME_SIZES = [
  { size: "6x8", frame: 500, glass: 1000 },
  { size: "10x8", frame: 800, glass: 1500 },
  { size: "12x8", frame: 900, glass: 1600 },
  { size: "15x10", frame: 1300, glass: null },
  { size: "12x15", frame: 1400, glass: null },
  { size: "12x18", frame: 1600, glass: null },
];

export const FAQS = [
  { q: "How do I place an order?", a: 'Pick a product in the Shop section and tap "Add to cart." When you\'re ready, open the cart and choose "Checkout via WhatsApp" or "Pay Now with Razorpay" for instant online payment.' },
  { q: "How do I pay?", a: `Two ways: pay instantly with Razorpay (card, UPI, netbanking) right on the site, or checkout via WhatsApp and pay by UPI to ${UPI_ID} — we'll confirm and send a receipt either way.` },
  { q: "How does the photo frame sizing work?", a: 'In the Custom Photo Frame card, tap a size button to see two prices — "Frame Only" on the left and "Glass + Frame" on the right — then add whichever you want to the cart.' },
  { q: "How long does delivery take?", a: "48 hours within Chennai, and 3–5 days for shipping across India." },
  { q: "How do I send my photo?", a: "Once you've placed your order, share the photo with us on WhatsApp — we print, quality-check, and gift-wrap on request before shipping." },
  { q: "Can I order in bulk for a company or event?", a: "Yes — bulk and corporate gifting is available. Reach out via the contact form or WhatsApp and we'll quote based on quantity." },
  { q: "Still have a question?", a: "Ask our chat assistant (bottom right) any time, or reach us directly at +91 86820 01729." },
];

export const CATEGORIES = ["Photo Mug", "Custom Wooden Frame", "Photo Keychain", "Photo Cushion Cover", "Photo Book", "Photo Pen Stand", "Customized Pen"];

export const NAV_LINKS = [
  { id: "home", label: "Home" },
  { id: "shop", label: "Shop" },
  { id: "upload", label: "Upload Photos" },
  { id: "gallery", label: "Photo Gallery" },
  { id: "about", label: "About Us" },
  { id: "process", label: "How It Works" },
  { id: "faq", label: "FAQ" },
  { id: "contact", label: "Contact" },
  { id: "track", label: "Track Order" },
  { id: "profile", label: "My Orders & Profile" },
  { id: "privacy", label: "Privacy & Cookies" },
];

export const PROCESS_STEPS = [
  ["01", "Choose a product", "Mug, frame, cushion or photo book — pick what fits the moment."],
  ["02", "Upload your photo", "Send us the picture via WhatsApp or the order form after checkout."],
  ["03", "We print & pack", "Printed in-house in Chennai, quality-checked, gift-wrapped on request."],
  ["04", "Delivered to you", "48-hour turnaround in Chennai, 3–5 days pan-India shipping."],
];

export const TESTIMONIALS = [
  ["Every review tells a story. This one reminds us why we strive for excellence every day. Thank you for your trust and support—we’re honored to be part of your journey. #clientsatisfaction #valuablefeedback #elazzabgroup", "Elazzab Group"],
  ["Ordered a photo book for my parents' anniversary — the print quality made it feel like a real album.", "Divya, Chennai"],
  ["The mug arrived in two days flat, exactly as previewed. Will order again for Diwali gifts.", "Ramesh, Coimbatore"],
  ["Asked their chat assistant for a housewarming idea and the canvas print suggestion was perfect.", "Priya, Bengaluru"],
];

export const UPLOAD_PRODUCT_OPTIONS = [
  "Photo Mug (₹349)",
  "Custom Wooden Frame (₹699)",
  "Photo Keychain (₹199)",
  "Photo Cushion Cover (₹549)",
  "Personalized Photo Book (₹299)",
  "Photo Pen Stand (₹399)",
  "Customized Pen (₹149)",
  "Custom Photo Frame (size)",
  "Other / Custom",
];

export const QUICK_REPLIES = [
  "Suggest a gift for my mom's birthday under 1000 rupees",
  "I want to place a custom photo book order",
  "How long does delivery take?",
];

export function currency(n) {
  return `₹${n.toLocaleString("en-IN")}`;
}

// ---- Home page (storefront layout) ----

export const HOME_NAV_LINKS = [
  { id: "home", label: "Home" },
  { id: "shop", label: "Shop" },
  { id: "categories", label: "Categories" },
  { id: "gallery", label: "Gallery" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
  { id: "profile", label: "My Orders" },
];

// `tab` is the slide's name in the picker, `category` where its button goes (the whole shop if
// missing), `product` the one whose name and price show on the photo, `focus` the part of the
// photo to keep when it is cropped.
export const HERO_SLIDES = [
  { tab: "All gifts", image: "/assets/ui/hero-1.jpg", alt: "Photo mug, wooden frame, keychain and heart lamp printed with a couple's photos", focus: "57% 50%", eyebrow: "Turn your memories into", line1: "Beautiful", line2: "Photo Gifts", sub: "Personalised gifts for every special moment, made in our Chennai studio.", cta: "Shop all gifts" },
  { tab: "Mugs", image: "/assets/photo-mug.jpeg", alt: "White mug printed with a couple's photo", eyebrow: "Start every morning with", line1: "Your Own", line2: "Photo Mug", sub: "Printed in-house and delivered in 48 hours within Chennai.", cta: "Shop mugs", category: "mugs", product: "mug" },
  { tab: "Cushions", image: "/assets/cushion-mug-combo.jpeg", alt: "Photo cushion and matching mug", focus: "50% 40%", eyebrow: "Make every corner feel like", line1: "Home with", line2: "Photo Cushions", sub: "Soft, washable covers with your favourite faces.", cta: "Shop cushions", category: "cushions", product: "cushion" },
  { tab: "Hampers", image: "/assets/hamper-box-opening.jpeg", alt: "Gift hamper with a framed portrait, photo cards and a keychain", focus: "50% 12%", eyebrow: "Surprise someone with", line1: "Curated", line2: "Gift Hampers", sub: "Gift-wrapped on request for birthdays and anniversaries.", cta: "Shop gift sets", category: "giftsets" },
];

// Each slot shows its own products underneath the category strip.
// `products` are ids from PRODUCTS; `frame` shows the frame-size picker; `match` sorts products
// the admin adds into a slot by name/category (first match wins, anything unmatched goes to Gift Sets).
export const HOME_CATEGORIES = [
  { id: "frames", name: "Photo Frames", image: "/assets/ui/cat-frames.jpg", products: [], frame: true, match: ["frame"] },
  { id: "mugs", name: "Mugs", image: "/assets/ui/cat-mugs.jpg", products: ["mug"], match: ["mug"] },
  { id: "keychains", name: "Keychains", image: "/assets/ui/cat-keychains.jpg", products: ["keychain"], match: ["keychain", "key chain"] },
  { id: "cushions", name: "Cushions", image: "/assets/ui/cat-cushions.jpg", products: ["cushion"], match: ["cushion", "pillow"] },
  { id: "puzzles", name: "Photo Puzzles", image: "/assets/ui/cat-puzzles.jpg", products: [], match: ["puzzle"] },
  { id: "albums", name: "Photo Albums", image: "/assets/ui/cat-albums.jpg", products: ["photobook"], match: ["album", "book"] },
  { id: "lamps", name: "LED Lamps", image: "/assets/ui/cat-lamps.jpg", products: [], match: ["lamp", "led"] },
  { id: "canvas", name: "Canvas Prints", image: "/assets/ui/cat-canvas.jpg", products: [], match: ["canvas"] },
  { id: "cases", name: "Phone Cases", image: "/assets/ui/cat-cases.jpg", products: [], match: ["phone", "mobile"] },
  { id: "penstands", name: "Pen Stands", image: "/assets/pen-stand.jpeg", products: ["penstand"], match: ["pen stand", "penstand"] },
  { id: "pens", name: "Pens", image: "/assets/customized-pen.jpeg", products: ["pen"], match: ["pen"] },
  { id: "giftsets", name: "Gift Sets", image: "/assets/ui/cat-giftsets.jpg", products: [], match: ["gift set", "hamper", "combo"] },
];

// Which slot a product belongs in.
export function categoryOf(product) {
  const text = `${product.name} ${product.cat || ""}`.toLowerCase();
  const home = HOME_CATEGORIES.find((c) => c.products.includes(product.id));
  if (home) return home.id;
  const matched = HOME_CATEGORIES.find((c) => c.match.some((word) => text.includes(word)));
  return matched ? matched.id : "giftsets";
}

// The slot a search should open, or null when nothing fits.
export function findCategory(query) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const exact = HOME_CATEGORIES.find((c) => c.name.toLowerCase() === q || c.match.includes(q));
  if (exact) return exact.id;
  const byName = HOME_CATEGORIES.find((c) => c.name.toLowerCase().includes(q) || c.match.some((word) => word.includes(q) || q.includes(word)));
  if (byName) return byName.id;
  const product = PRODUCTS.find((p) => `${p.name} ${p.cat}`.toLowerCase().includes(q));
  return product ? categoryOf(product) : null;
}

export const FEATURED_PRODUCTS = [
  { id: "featured-frame", name: "Wooden Photo Frame", size: "6x8 inch", price: 499, mrp: 699, rating: 4.8, reviews: 120, image: "/assets/ui/prod-frame.jpg" },
  { id: "featured-mug", name: "Personalized Mug", size: "11oz", price: 349, mrp: 499, rating: 4.7, reviews: 98, image: "/assets/ui/prod-mug.jpg" },
  { id: "featured-lamp", name: "Heart LED Lamp", size: "Custom Photo", price: 999, mrp: 1499, rating: 4.9, reviews: 156, image: "/assets/ui/prod-lamp.jpg" },
  { id: "featured-puzzle", name: "Photo Puzzle", size: "A4 Size", price: 599, mrp: 799, rating: 4.6, reviews: 87, image: "/assets/ui/prod-puzzle.jpg" },
  { id: "featured-cushion", name: "Personalized Cushion", size: "16x16 inch", price: 699, mrp: 999, rating: 4.8, reviews: 110, image: "/assets/ui/prod-cushion.jpg" },
  { id: "featured-keychain", name: "Photo Keychain", size: "Rectangle", price: 249, mrp: 399, rating: 4.5, reviews: 76, image: "/assets/ui/prod-keychain.jpg" },
];

// Suggested event types for the photo gallery. The admin can also type a new one when uploading.
export const GALLERY_CATEGORIES = ["Wedding", "Reception", "Birthday", "Engagement", "Baby Shower", "Puberty Function", "Studio Portraits"];
