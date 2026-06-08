from flask import Flask, request, jsonify, send_from_directory, render_template_string
import sqlite3
import hashlib
import jwt
import json
import os
import time
from datetime import datetime, timedelta
from functools import wraps

app = Flask(__name__, static_folder='frontend/public', static_url_path='/static')
SECRET_KEY = 'ecommerce_secret_key_change_in_production'
DB_PATH = 'ecommerce.db'

# ─── CORS Headers ─────────────────────────────────────────────────────────────
@app.after_request
def add_cors(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    return response

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def catch_all(path):
    if path.startswith('api/'):
        return jsonify({'error': 'Not found'}), 404
    static_file = os.path.join(app.static_folder, path)
    if path and os.path.isfile(static_file):
        return send_from_directory(app.static_folder, path)
    return send_from_directory('frontend', 'index.html')

# ─── Database ─────────────────────────────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.executescript('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            price REAL NOT NULL,
            original_price REAL,
            category TEXT,
            image_url TEXT,
            stock INTEGER DEFAULT 100,
            rating REAL DEFAULT 4.5,
            reviews INTEGER DEFAULT 0,
            badge TEXT
        );
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            total REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            shipping_address TEXT,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            price REAL NOT NULL,
            FOREIGN KEY(order_id) REFERENCES orders(id),
            FOREIGN KEY(product_id) REFERENCES products(id)
        );
    ''')
    # Seed products if empty
    c.execute('SELECT COUNT(*) FROM products')
    if c.fetchone()[0] == 0:
        products = [
            ('Wireless Noise-Cancelling Headphones', 'Premium over-ear headphones with 40hr battery life, active noise cancellation, and Hi-Res audio support. Perfect for travel and work.', 79.99, 129.99, 'Electronics', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&q=80', 45, 4.8, 2341, 'Best Seller'),
            ('Minimalist Leather Watch', 'Genuine Italian leather strap with Japanese quartz movement. Water-resistant to 50m. A timeless piece for every occasion.', 149.99, None, 'Accessories', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80', 28, 4.7, 876, 'New'),
            ('Mechanical Keyboard TKL', 'Tenkeyless layout with Cherry MX Red switches. RGB backlighting, aluminum frame, USB-C detachable cable.', 119.99, 159.99, 'Electronics', 'https://images.unsplash.com/photo-1595044426077-d36d9236d54a?w=400&q=80', 67, 4.6, 1203, 'Sale'),
            ('Ceramic Pour-Over Set', 'Hand-thrown ceramic dripper with matching carafe. Includes 40 paper filters. Makes 2-4 cups. Dishwasher safe.', 54.99, None, 'Kitchen', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&q=80', 92, 4.9, 541, 'Top Rated'),
            ('Running Sneakers Pro', 'Lightweight mesh upper with responsive foam cushioning. Breathable design for long-distance comfort. Available in 6 colors.', 89.99, 120.00, 'Footwear', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80', 134, 4.5, 3201, 'Sale'),
            ('Portable Bluetooth Speaker', 'IPX7 waterproof with 360° sound and 24hr battery. Compact design with built-in carabiner. Perfect for outdoors.', 59.99, None, 'Electronics', 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&q=80', 55, 4.7, 987, None),
            ('Linen Throw Blanket', 'Stonewashed Portuguese linen in 8 natural colors. Lightweight and breathable, perfect for year-round use. 130×170cm.', 69.99, 95.00, 'Home', 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=400&q=80', 78, 4.6, 432, None),
            ('Smart Water Bottle', 'Tracks hydration with LED reminders. Insulated stainless steel keeps drinks cold 24h / hot 12h. 600ml capacity.', 44.99, None, 'Sports', 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&q=80', 201, 4.4, 765, 'New'),
        ]
        c.executemany('''INSERT INTO products (name, description, price, original_price, category, image_url, stock, rating, reviews, badge)
                        VALUES (?,?,?,?,?,?,?,?,?,?)''', products)
    conn.commit()
    conn.close()

# ─── Auth Helpers ──────────────────────────────────────────────────────────────
def hash_password(pw):
    return hashlib.sha256(pw.encode()).hexdigest()

def make_token(user_id, email):
    payload = {'user_id': user_id, 'email': email, 'exp': time.time() + 86400 * 7}
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth = request.headers.get('Authorization', '')
        if not auth.startswith('Bearer '):
            return jsonify({'error': 'Token required'}), 401
        try:
            payload = jwt.decode(auth[7:], SECRET_KEY, algorithms=['HS256'])
            request.user_id = payload['user_id']
            request.user_email = payload['email']
        except Exception:
            return jsonify({'error': 'Invalid token'}), 401
        return f(*args, **kwargs)
    return decorated

# ─── AUTH ROUTES ──────────────────────────────────────────────────────────────
@app.route('/api/auth/register', methods=['POST', 'OPTIONS'])
def register():
    if request.method == 'OPTIONS': return '', 200
    data = request.json
    if not data or not all(k in data for k in ['name', 'email', 'password']):
        return jsonify({'error': 'Name, email and password required'}), 400
    if len(data['password']) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    conn = get_db()
    try:
        conn.execute('INSERT INTO users (name, email, password) VALUES (?,?,?)',
                     (data['name'].strip(), data['email'].lower().strip(), hash_password(data['password'])))
        conn.commit()
        user = conn.execute('SELECT * FROM users WHERE email=?', (data['email'].lower().strip(),)).fetchone()
        token = make_token(user['id'], user['email'])
        return jsonify({'token': token, 'user': {'id': user['id'], 'name': user['name'], 'email': user['email']}})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Email already registered'}), 409
    finally:
        conn.close()

@app.route('/api/auth/login', methods=['POST', 'OPTIONS'])
def login():
    if request.method == 'OPTIONS': return '', 200
    data = request.json
    if not data:
        return jsonify({'error': 'Email and password required'}), 400
    conn = get_db()
    user = conn.execute('SELECT * FROM users WHERE email=? AND password=?',
                        (data.get('email','').lower().strip(), hash_password(data.get('password','')))).fetchone()
    conn.close()
    if not user:
        return jsonify({'error': 'Invalid email or password'}), 401
    token = make_token(user['id'], user['email'])
    return jsonify({'token': token, 'user': {'id': user['id'], 'name': user['name'], 'email': user['email']}})

@app.route('/api/auth/me', methods=['GET'])
@token_required
def me():
    conn = get_db()
    user = conn.execute('SELECT id, name, email, created_at FROM users WHERE id=?', (request.user_id,)).fetchone()
    conn.close()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify(dict(user))

# ─── PRODUCT ROUTES ───────────────────────────────────────────────────────────
@app.route('/api/products', methods=['GET'])
def get_products():
    conn = get_db()
    category = request.args.get('category')
    search = request.args.get('search')
    query = 'SELECT * FROM products WHERE 1=1'
    params = []
    if category and category != 'All':
        query += ' AND category=?'; params.append(category)
    if search:
        query += ' AND (name LIKE ? OR description LIKE ?)'; params += [f'%{search}%', f'%{search}%']
    products = conn.execute(query, params).fetchall()
    conn.close()
    return jsonify([dict(p) for p in products])

@app.route('/api/products/<int:pid>', methods=['GET'])
def get_product(pid):
    conn = get_db()
    p = conn.execute('SELECT * FROM products WHERE id=?', (pid,)).fetchone()
    conn.close()
    if not p: return jsonify({'error': 'Product not found'}), 404
    return jsonify(dict(p))

@app.route('/api/products/categories', methods=['GET'])
def get_categories():
    conn = get_db()
    cats = conn.execute('SELECT DISTINCT category FROM products ORDER BY category').fetchall()
    conn.close()
    return jsonify(['All'] + [c['category'] for c in cats])

# ─── ORDER ROUTES ─────────────────────────────────────────────────────────────
@app.route('/api/orders', methods=['POST', 'OPTIONS'])
@token_required
def create_order():
    if request.method == 'OPTIONS': return '', 200
    data = request.json
    if not data or 'items' not in data or not data['items']:
        return jsonify({'error': 'Order items required'}), 400
    conn = get_db()
    try:
        total = 0
        item_details = []
        for item in data['items']:
            p = conn.execute('SELECT * FROM products WHERE id=?', (item['product_id'],)).fetchone()
            if not p: return jsonify({'error': f'Product {item["product_id"]} not found'}), 404
            qty = item.get('quantity', 1)
            total += p['price'] * qty
            item_details.append((p['id'], qty, p['price']))
        cursor = conn.execute(
            'INSERT INTO orders (user_id, total, status, shipping_address) VALUES (?,?,?,?)',
            (request.user_id, round(total, 2), 'confirmed', data.get('shipping_address', ''))
        )
        order_id = cursor.lastrowid
        conn.executemany('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?,?,?,?)',
                         [(order_id, *i) for i in item_details])
        conn.commit()
        return jsonify({'order_id': order_id, 'total': round(total, 2), 'status': 'confirmed'}), 201
    finally:
        conn.close()

@app.route('/api/orders', methods=['GET'])
@token_required
def get_orders():
    conn = get_db()
    orders = conn.execute('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC', (request.user_id,)).fetchall()
    result = []
    for o in orders:
        items = conn.execute('''
            SELECT oi.*, p.name, p.image_url FROM order_items oi
            JOIN products p ON oi.product_id=p.id WHERE oi.order_id=?
        ''', (o['id'],)).fetchall()
        result.append({**dict(o), 'items': [dict(i) for i in items]})
    conn.close()
    return jsonify(result)

if __name__ == '__main__':
    init_db()
    print('\n🛍️  Shop running at http://localhost:5000\n')
    app.run(debug=True, port=5000)
