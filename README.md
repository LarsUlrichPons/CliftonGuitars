# Cliftunes — Clifton Guitars Web & Mobile Store

![Status](https://img.shields.io/badge/Status-Completed-success)
![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20iOS%20%7C%20Android-blue)
![Frontend](https://img.shields.io/badge/Frontend-React%20Native%20(Expo)-61DAFB)
![Styling](https://img.shields.io/badge/Styling-Tailwind%20CSS-38B2AC)
![Backend](https://img.shields.io/badge/Backend-Supabase-3ECF8E)

> **"No Frills, Just Tone."**  
> A cross-platform e-commerce platform for Clifton Guitars, developed for Web, iOS, and Android using a unified codebase.

Cliftunes is a full-featured musical instrument e-commerce application developed using **React Native (Expo)**, **Tailwind CSS**, and **Supabase**.

The platform allows customers to explore Clifton Guitars' product lineup, including S-Series and A-Series acoustic guitars, Pioneer electric guitars, bass guitars, ukuleles, drums, and digital pianos. It features product browsing, real-time inventory updates, wishlist management, persistent shopping carts, account management, and order tracking across desktop browsers and mobile devices.

---

## Academic Background

| Details | Description |
|:---|:---|
| Project Type | Project-Based Learning (PBL) |
| Academic Year | 2025–2026 |
| Year Level | Third Year |
| Project | Clifton Guitars E-Commerce Application |
| Status | Completed |

### Integrated Courses

Cliftunes was developed as a Project-Based Learning (PBL) project integrating knowledge and practical applications from the following third-year courses:

- **Elective 2**
- **Software Engineering 1**
- **Software Engineering 2**
- **Project Management**
- **Programming Languages**
- **Human-Computer Interaction (HCI)**

The project demonstrates the practical application of software development methodologies, project planning and management, programming concepts, database integration, and user-centered interface design in building a functional cross-platform e-commerce application.

---

## Screenshots

### Web Storefront

| Login | Home |
|:---:|:---:|
| ![Web Login](assets/screenshots/cliftune_web_1.png) | ![Web Home](assets/screenshots/cliftune_web_2.png) |

| Product Catalog | Account & My Orders |
|:---:|:---:|
| ![Web Catalog](assets/screenshots/cliftune_web_3.png) | ![Web Orders](assets/screenshots/cliftune_web_4.png) |

### Mobile Application (iOS & Android)

| Login | Home | Product Catalog |
|:---:|:---:|:---:|
| ![Mobile Login](assets/screenshots/cliftune_phone_1.png) | ![Mobile Home](assets/screenshots/cliftune_phone_2png.png) | ![Mobile Catalog](assets/screenshots/cliftune_phone_3.png) |

| Product Details | Account & Orders |
|:---:|:---:|
| ![Mobile Product](assets/screenshots/cliftune_phone_4.png) | ![Mobile Account](assets/screenshots/cliftune_phone_5.png) |

---

## Features

### Storefront & Product Catalog

- **Complete Instrument Catalog:** Browse and filter products across Acoustic Guitars, Electric Guitars, Bass Guitars, Ukuleles, Drums, and Pianos.
- **Search & Sorting:** Find products through keyword search and sorting options, including Best Selling.
- **Product Details:** View high-resolution product images, pricing in Philippine Pesos (₱), stock availability, star ratings, and customer reviews.
- **Shopping Actions:** Add products to the shopping cart, purchase directly through Buy Now, or save products to a wishlist.
- **Real-Time Inventory:** Supabase Realtime synchronizes stock updates across web and mobile clients.
- **Responsive Interface:** Dark-themed storefront with adaptive layouts, custom typography, Tailwind CSS styling, and Lucide icons.

### Accounts & Authentication

- **Supabase Authentication:** User registration, login, password recovery, and persistent sessions across supported platforms.
- **Profile Management:** Update account information, profile avatars, and personal details.
- **Saved Addresses:** Manage shipping addresses for orders.
- **Wishlist:** Save and manage favorite instruments and equipment.

### Shopping Cart & Order Management

- **Persistent Shopping Cart:** Maintain cart items across sessions.
- **Order Tracking:** Monitor purchases through a dedicated My Orders dashboard.
- **Order Status Categories:**
  - To Pay
  - To Ship
  - To Receive
  - Completed
  - Return/Refunded
  - Cancelled
- **Order Confirmation:** Confirm successful deliveries through the Order Received action.
- **Customer Support:** Access notifications and customer support chat.

---

## Tech Stack

| Layer | Technology |
|:---|:---|
| Cross-Platform Framework | React Native + Expo |
| Web Platform | React Native Web |
| Styling | [Tailwind CSS](https://tailwindcss.com/) |
| Navigation | React Navigation |
| Icons | Lucide React Native |
| Backend & Database | [Supabase](https://supabase.com/) |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Real-Time Updates | Supabase Realtime |

---

## Getting Started

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) (v18 or newer)
- [Expo Go](https://expo.dev/go) for mobile testing
- A modern web browser for web testing
- A [Supabase](https://supabase.com/) project

### 1. Clone the Repository

```bash
git clone https://github.com/LarsUlrichPons/CliftonGuitars.git
cd CliftoneGuitar
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Supabase

Create a Supabase project and configure the required environment variables according to your project's implementation.

Make sure to configure the necessary Supabase credentials and database settings before running the application.

**Important:** Never commit private API keys, service-role credentials, or other sensitive configuration details to a public repository.

### 4. Run the Application

Start the Expo development server:

```bash
npx expo start
```

Run the application on your preferred platform:

- **Web:** Press `w` in the Expo terminal.
- **Android:** Press `a` or scan the QR code using Expo Go.
- **iOS:** Press `i` or scan the QR code using Expo Go on a compatible device.

---

## Project Status

![Completed](https://img.shields.io/badge/Project-Completed-brightgreen)

**Cliftunes is a completed academic project for AY 2025–2026.**

The project delivers a cross-platform e-commerce experience for Clifton Guitars, combining a web storefront and mobile application into a unified platform.

It showcases the integration of software engineering, project management, programming, database development, and human-computer interaction principles through a practical e-commerce application.

---

## License

This project was developed for academic and educational purposes as part of the Clifton Guitars Project-Based Learning (PBL) initiative.
