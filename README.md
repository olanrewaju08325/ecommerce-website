# Lima Essential Variety Store

Lima Essential is a premium e-commerce platform built with React, Vite, and Supabase. This repository contains the storefront application, integrated secure checkout, dynamic loyalty programs, and an embedded administrative dashboard.

## Prerequisites
Before you begin, ensure you have the following installed:
- [Node.js](https://nodejs.org/en/) (v18 or higher recommended)
- npm (comes with Node.js)
- A [Supabase](https://supabase.com/) account and project created

## Core Features
1. **Premium Storefront**: Modern UI featuring animated interactions, dynamic themes, and a cohesive design system.
2. **Built-in Administrative Portal**: Manage products, users, orders, flash sales, and site settings securely without a separate app.
3. **PWA Integration**: An app-like experience for mobile users.
4. **Loyalty Program**: Gamified points-based redemption engine tied to purchases.

---

## Getting Started

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd e-commerce-websitecan you help me to do all for me without leaking my envionment key at all please and this is my github repo
```

### 2. Configure Environment Variables
You must connect the application to your own Supabase database. The codebase does not track secrets.

1. Duplicate the template file:
    ```bash
    cp .env.example .env
    ```
2. Open the `.env` file and fill in your details:
   - `VITE_SUPABASE_URL`: Found in your Supabase dashboard > Project Settings > API.
   - `VITE_SUPABASE_ANON_KEY`: Found in your Supabase dashboard > Project Settings > API.
   - `VITE_ADMIN_EMAIL`: Ensure this email aligns exactly with the email you use to register your Admin account inside the platform.

### 3. Install Dependencies
```bash
npm install
```

### 4. Run the Development Server
```bash
npm run dev
```
The app will now be available locally (usually at `http://localhost:5173`).

---

## Production Deployment

When you are ready to prepare a production bundle, run:
```bash
npm run build
```
The compiled output will be exported to the `dist/` directory, ready to be deployed to Vercel, Netlify, or any static hosting provider.

### Deployment Secrets (GitHub Actions)
If you deploy automatically using a CI pipeline (like Vercel or GitHub Actions), **do not commit your `.env` file**. Instead, add your environment variables to your hosting platform's Secrets/Environment Variables tab:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_ADMIN_EMAIL`