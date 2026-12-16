```markdown
# Cliftunes — Clifton Guitars Web & Mobile Store

![Status](https://img.shields.io/badge/Status-In%20Development-orange)
![Platform](https://img.shields.io/badge/Platform-Web%20|%20iOS%20|%20Android-blue)
![Frontend](https://img.shields.io/badge/Frontend-React%20Native%20(Expo)-61DAFB)
![Backend](https://img.shields.io/badge/Backend-Supabase-3ECF8E)

> **"No Frills, Just Tone."** The official cross-platform e-commerce store for Clifton Guitars—built for Web, iOS, and Android from a unified codebase.

A full-featured marketplace built with **React Native (Expo)**, **NativeWind**, and **Supabase**. Musicians can browse Clifton's full instrument lineup—from *S-Series* and *A-Series* acoustics to *Pioneer* electrics, basses, ukuleles, drums, and digital pianos—check live stock, manage a wishlist and persistent cart, and track orders across desktop browsers and mobile devices.

---

## Screenshots

### Web Storefront
| Login | Home Hero |
| :---: | :---: |
| ![Web Login](assets/screenshots/cliftune_web_1.jpg) | ![Web Home](assets/screenshots/cliftune_web_2.jpg) |

| Product Catalog | Account & My Orders |
| :---: | :---: |
| ![Web Catalog](assets/screenshots/cliftune_web_3.jpg) | ![Web Orders](assets/screenshots/cliftune_web_4.png) |

### Mobile App (iOS & Android)
| Login | Home & Catalog | Product Search & Grid | Product Details | Account & Orders |
| :---: | :---: | :---: | :---: | :---: |
| ![Mobile Login](assets/screenshots/cliftune_phone_1.jpg) | ![Mobile Home](assets/screenshots/cliftune_phone_2png.png) | ![Mobile Catalog](assets/screenshots/cliftune_phone_3.png) | ![Mobile Product](assets/screenshots/cliftune_phone_4.png) | ![Mobile Account](assets/screenshots/cliftune_phone_5.png) |

---

## Features

### Storefront & Catalog (Web & Mobile)
- **Full instrument catalog:** Filter gear across **Acoustic Guitar**, **Electric Guitar**, **Bass Guitar**, **Ukulele**, **Drums**, and **Piano**, with live keyword search (`Search gear...` / `Search guitars...`) and sorting (e.g., *Best Selling*).
- **Product detail view:** High-resolution product imagery, pricing in PHP (`₱`), live stock counters (`97 items left`), star ratings, customer reviews, wishlist toggle, and direct **Add to Cart** / **Buy Now** actions.
- **Real-time inventory:** Stock counts update automatically across web and mobile clients via Supabase Realtime so users do not order out-of-stock instruments.
- **Cross-platform UI:** Dark-themed web storefront and adaptive mobile app styled with NativeWind (Tailwind CSS), custom typography, and Lucide icons.

### Accounts, Wishlist & Order Tracking
- **Supabase Auth:** Unified sign-up, sign-in, password recovery, and session persistence across web and mobile.
- **Order lifecycle tracking:** Dedicated **My Orders** dashboard with status tabs (**To Pay**, **To Ship**, **To Receive**, **Completed**, **Return/Refunded**, **Cancelled**) and order receipt confirmation (`Order Received`).
- **Profile & support:** Manage profile avatar/details, saved shipping addresses, wishlist items, notifications, and customer support chat.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Cross-Platform Framework** | React Native + Expo (Web, iOS, Android) |
| **Styling** | [NativeWind](https://www.nativewind.dev/) (Tailwind CSS) + Custom Global Fonts |
| **Navigation** | React Navigation (Web Top Bar & Mobile Bottom Tabs) |
| **Icons** | Lucide React Native |
| **Backend & Database** | [Supabase](https://supabase.com/) (PostgreSQL, Auth, Realtime) |

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or newer)
- [Expo Go](https://expo.dev/client) installed on your iOS or Android device (for mobile testing)
- A modern web browser (for web testing)
- A [Supabase](https://supabase.com/) project

### 1. Clone & Install
```bash
git clone [https://github.com/your-username/cliftunes.git](https://github.com/your-username/cliftunes.git)
cd CliftoneGuitar
npm install

```

### 2. Configure Environment Variables

Create a `.env` file in the root directory and add your Supabase credentials:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

```

### 3. Set Up the Database

1. Open your Supabase project dashboard and go to the **SQL Editor**.
2. Run your database schema/seed script to create the `products`, `cart_items`, `wishlist`, `reviews`, and `orders` tables.
3. Enable **Realtime** on the `products` and `orders` tables so stock counts and order statuses sync immediately across web and mobile sessions.

### 4. Run the App (Web & Mobile)

Start the Expo development server:

```bash
npx expo start

```

* **Web:** Press `w` in the terminal to open the storefront in your default browser.
* **Mobile (Expo Go):** Scan the QR code with Expo Go (Android) or the Camera app (iOS).
* **Emulators:** Press `a` for Android Emulator or `i` for iOS Simulator.

---

## Project Structure

```text
CliftoneGuitar/
├── assets/
│   ├── fonts/                       # Custom global typography
│   ├── images/                      # Brand logos and static assets
│   └── screenshots/                 # Web and mobile screenshots
│       ├── cliftune_web_1.jpg
│       ├── cliftune_web_2.jpg
│       ├── cliftune_web_3.jpg
│       ├── cliftune_web_4.png
│       ├── cliftune_phone_1.jpg
│       ├── cliftune_phone_2png.png
│       ├── cliftune_phone_3.png
│       ├── cliftune_phone_4.png
│       └── cliftune_phone_5.png
├── src/
│   ├── components/                  # Shared cross-platform UI components
│   ├── context/                     # Auth and Cart state providers
│   ├── lib/                         # Supabase client initialization
│   ├── navigation/                  # Responsive navigators (Web header / Mobile bottom tabs)
│   ├── screens/                     # Home, Catalog, ProductDetail, Cart, Auth, Profile, Orders
│   └── utils/                       # Currency formatting (₱) and helpers
├── App.js                           # App entry point and font/provider setup
├── app.json                         # Expo config (iOS, Android, and Web bundler settings)
├── babel.config.js                  # Babel & NativeWind configuration
├── tailwind.config.js               # NativeWind theme and custom font classes
└── package.json

```

---

## How It Works

1. **Unified Cross-Platform UI:** Built with React Native Web and NativeWind, a single component tree renders native views on iOS/Android and responsive layouts on the web while adapting navigation between a desktop top header and a mobile bottom tab bar.
2. **Live Inventory & Order Sync:** Both web and mobile clients subscribe to PostgreSQL row changes via Supabase Realtime. Purchases, stock deductions, and order status transitions (`To Pay` → `To Ship` → `To Receive` → `Completed`) reflect across platforms without manual refreshes.
3. **Shared Customer Accounts:** Supabase Auth manages user sessions across devices, keeping wishlists, shipping addresses, and order history synchronized between desktop and mobile.

---

## Roadmap & Known Limitations

* [ ] **Payment Gateway Integration:** Integrate PayMongo or GCash checkout flow for live web and mobile payments.
* [ ] **Admin Dashboard:** Web management portal for adding new Clifton models, uploading photos, and restocking units.
* [ ] **Live Support Chat:** Connect the floating chat widget to a real-time support channel.
* [ ] **Push Notifications:** Native mobile alerts for order shipping updates and restocks.

---

## Notes

Built as a cross-platform e-commerce application for **Clifton Guitars**. Make sure your image files are saved inside `assets/screenshots/` with the exact filenames listed above (note `cliftune_phone_2png.png`), and replace the repository URL and environment keys with your own before publishing.

```

```
