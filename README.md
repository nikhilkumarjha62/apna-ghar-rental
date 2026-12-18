# Apna Ghar — Flat, Studio & Room Rental Web App

Modern rental listing platform with property discovery, move-in cost estimator, enquiry & visit scheduling with direct **WhatsApp (`8877799596`)** integration, and an **Admin Console**.

- **Live GitHub Pages Demo:** https://nikhilkumarjha62.github.io/apna-ghar-rental/
- **Admin Login:** `admin@apnaghar.in` / `Admin@123` (under `#/admin` on GitHub Pages, or `/admin` on Node/Vercel/Render)

## Run Locally (Full-Stack with Express API)

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001` (Admin: `http://localhost:3001/admin`).
All listings, enquiries, visit requests, settings, and uploaded photos persist to `data/db.json` and `uploads/`.

## Deploy Full-Stack Backend

- **Vercel:** Import this GitHub repository into [Vercel](https://vercel.com/new) — `vercel.json` and `api/index.js` are already configured.
- **Render:** Connect this repository in [Render](https://render.com) — `render.yaml` is already configured.
