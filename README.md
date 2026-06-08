# FORMA — E-Commerce App

A full-stack e-commerce application built with **Flask** (Python) + **SQLite** and a dark, luxury-styled frontend.

## Features
- 🛍️ Product listings with search & category filters
- 📦 Product detail pages with quantity selection
- 🛒 Persistent shopping cart (localStorage)
- 👤 User registration & login (JWT auth)
- ✅ Order placement & order history
- 🗃️ SQLite database (auto-created on first run)

## Tech Stack
| Layer | Tech |
|---|---|
| Backend | Python / Flask |
| Database | SQLite (via stdlib `sqlite3`) |
| Auth | JWT (PyJWT) |
| Frontend | HTML5, CSS3, Vanilla JS |
| Fonts | Playfair Display + DM Sans |

## Setup

### 1. Install Python dependencies
```bash
pip install Flask PyJWT
```

### 2. Run the server
```bash
cd ecommerce
python app.py
```

### 3. Open in browser
```
http://localhost:5000
```

The SQLite database (`ecommerce.db`) and 8 seed products are created automatically on first run.

## Project Structure
```
ecommerce/
├── app.py              # Flask backend (API + static serving)
├── requirements.txt    # Python dependencies
├── ecommerce.db        # SQLite DB (auto-generated)
└── frontend/
    ├── index.html      # SPA entry point
    └── public/
        ├── css/
        │   └── style.css
        └── js/
            └── app.js
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register new user |
| POST | `/api/auth/login` | — | Login, returns JWT |
| GET | `/api/auth/me` | ✅ | Get current user |
| GET | `/api/products` | — | List products (with ?category=&search=) |
| GET | `/api/products/:id` | — | Get single product |
| GET | `/api/products/categories` | — | List all categories |
| POST | `/api/orders` | ✅ | Place an order |
| GET | `/api/orders` | ✅ | Get user's orders |

## Database Schema
- **users** — id, name, email, password (SHA-256), created_at
- **products** — id, name, description, price, original_price, category, image_url, stock, rating, reviews, badge
- **orders** — id, user_id, total, status, created_at, shipping_address
- **order_items** — id, order_id, product_id, quantity, price
