const API = '';  // same origin

// ─── STATE ─────────────────────────────────────────────────────────────────────
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let allProducts = [];
let activeCategory = 'All';
let currentDetailQty = 1;

// ─── INIT ──────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  initAuth();
  loadProducts();
  renderCart();
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 20);
  });
});

// ─── AUTH ──────────────────────────────────────────────────────────────────────
function initAuth() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (token && user) {
    document.body.classList.add('logged-in');
    document.getElementById('user-greeting').textContent = `Hi, ${user.name.split(' ')[0]}`;
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  document.body.classList.remove('logged-in');
  document.getElementById('user-greeting').textContent = '';
  showPage('home');
  showToast('Signed out');
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';
  if (!email || !password) { errEl.textContent = 'Please fill all fields'; return; }
  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.error || 'Login failed'; return; }
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    initAuth();
    showPage('home');
    showToast(`Welcome back, ${data.user.name.split(' ')[0]}! 👋`, 'success');
  } catch {
    errEl.textContent = 'Connection error. Is the server running?';
  }
}

async function doRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('reg-error');
  errEl.textContent = '';
  if (!name || !email || !password) { errEl.textContent = 'Please fill all fields'; return; }
  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.error || 'Registration failed'; return; }
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    initAuth();
    showPage('home');
    showToast(`Welcome, ${data.user.name.split(' ')[0]}! 🎉`, 'success');
  } catch {
    errEl.textContent = 'Connection error. Is the server running?';
  }
}

function switchTab(tab) {
  document.getElementById('form-login').classList.toggle('hidden', tab !== 'login');
  document.getElementById('form-register').classList.toggle('hidden', tab !== 'register');
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
}

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
async function loadProducts() {
  try {
    const [products, categories] = await Promise.all([
      fetch(`${API}/api/products`).then(r => r.json()),
      fetch(`${API}/api/products/categories`).then(r => r.json())
    ]);
    allProducts = products;
    renderCategoryPills(categories);
    renderProducts(products);
  } catch {
    document.getElementById('products-grid').innerHTML =
      '<p style="color:var(--text3);grid-column:1/-1;text-align:center;padding:3rem">Unable to load products. Start the server with <code>python app.py</code></p>';
  }
}

function renderCategoryPills(cats) {
  const container = document.getElementById('category-pills');
  container.innerHTML = cats.map(c =>
    `<button class="pill ${c === 'All' ? 'active' : ''}" onclick="selectCategory('${c}')">${c}</button>`
  ).join('');
}

function selectCategory(cat) {
  activeCategory = cat;
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.textContent === cat));
  filterProducts();
}

function filterProducts() {
  const search = document.getElementById('search-input').value.toLowerCase();
  const filtered = allProducts.filter(p => {
    const matchCat = activeCategory === 'All' || p.category === activeCategory;
    const matchSearch = !search || p.name.toLowerCase().includes(search) || p.description.toLowerCase().includes(search);
    return matchCat && matchSearch;
  });
  renderProducts(filtered);
}

function renderProducts(products) {
  const grid = document.getElementById('products-grid');
  if (!products.length) {
    grid.innerHTML = '<p style="color:var(--text3);grid-column:1/-1;text-align:center;padding:3rem">No products found</p>';
    return;
  }
  grid.innerHTML = products.map((p, i) => `
    <div class="product-card" style="animation-delay:${i * 0.06}s" onclick="showDetail(${p.id})">
      <div class="card-img-wrap">
        <img src="${p.image_url}" alt="${p.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/400x400/1e1e1e/666?text=Product'"/>
        ${p.badge ? `<span class="card-badge">${p.badge}</span>` : ''}
      </div>
      <div class="card-body">
        <div class="card-cat">${p.category}</div>
        <div class="card-name">${p.name}</div>
        <div class="card-stars">${stars(p.rating)} <span>(${p.reviews.toLocaleString()})</span></div>
        <div class="card-footer">
          <div class="card-price">
            $${p.price.toFixed(2)}
            ${p.original_price ? `<del>$${p.original_price.toFixed(2)}</del>` : ''}
          </div>
          <button class="add-to-cart" onclick="event.stopPropagation(); addToCart(${p.id})">Add</button>
        </div>
      </div>
    </div>
  `).join('');
}

// ─── PRODUCT DETAIL ────────────────────────────────────────────────────────────
async function showDetail(id) {
  showPage('detail');
  currentDetailQty = 1;
  const container = document.getElementById('detail-container');
  container.innerHTML = '<div style="display:flex;justify-content:center;padding:6rem"><div class="spinner"></div></div>';
  try {
    const p = await fetch(`${API}/api/products/${id}`).then(r => r.json());
    container.innerHTML = `
      <a class="detail-back" href="#" onclick="showPage('home'); return false;">
        ← Back to Shop
      </a>
      <div class="detail-grid">
        <div class="detail-img">
          <img src="${p.image_url}" alt="${p.name}" onerror="this.src='https://via.placeholder.com/600x600/1e1e1e/666?text=Product'"/>
        </div>
        <div class="detail-info">
          <div class="detail-cat">${p.category}</div>
          <h1 class="detail-name">${p.name}</h1>
          <div class="detail-stars">${stars(p.rating)} <span style="color:var(--text3);font-size:0.85rem">${p.rating} · ${p.reviews.toLocaleString()} reviews</span></div>
          <p class="detail-desc">${p.description}</p>
          <div class="detail-price-row">
            <span class="detail-price">$${p.price.toFixed(2)}</span>
            ${p.original_price ? `<span class="detail-original">$${p.original_price.toFixed(2)}</span>` : ''}
          </div>
          <div class="detail-stock">✓ In stock (${p.stock} available)</div>
          <div class="detail-actions">
            <div class="qty-control">
              <button class="qty-btn" onclick="changeDetailQty(-1)">−</button>
              <span class="qty-val" id="detail-qty">1</span>
              <button class="qty-btn" onclick="changeDetailQty(1)">+</button>
            </div>
            <button class="btn-primary" onclick="addToCart(${p.id}, currentDetailQty)">Add to Cart</button>
          </div>
        </div>
      </div>
    `;
  } catch {
    container.innerHTML = '<p style="color:var(--text3);text-align:center;padding:3rem">Failed to load product</p>';
  }
}

function changeDetailQty(delta) {
  currentDetailQty = Math.max(1, currentDetailQty + delta);
  document.getElementById('detail-qty').textContent = currentDetailQty;
}

// ─── CART ──────────────────────────────────────────────────────────────────────
function addToCart(productId, qty = 1) {
  const product = allProducts.find(p => p.id === productId);
  if (!product) return;
  const existing = cart.find(i => i.id === productId);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ id: product.id, name: product.name, price: product.price, image: product.image_url, qty });
  }
  saveCart();
  renderCart();
  showToast(`${product.name.split(' ').slice(0,3).join(' ')} added to cart`, 'success');
  bumpCartCount();
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  saveCart(); renderCart();
}

function updateQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  saveCart(); renderCart();
}

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function renderCart() {
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const countEl = document.getElementById('cart-count');
  const totalQty = cart.reduce((s, i) => s + i.qty, 0);
  countEl.textContent = totalQty;

  const itemsEl = document.getElementById('cart-items');
  const footerEl = document.getElementById('cart-footer');

  if (!cart.length) {
    itemsEl.innerHTML = '';
    footerEl.innerHTML = '<div class="cart-empty">Your cart is empty</div>';
    return;
  }
  itemsEl.innerHTML = cart.map(i => `
    <div class="cart-item">
      <img class="cart-item-img" src="${i.image}" alt="${i.name}" onerror="this.src='https://via.placeholder.com/64/1e1e1e/666'"/>
      <div class="cart-item-info">
        <div class="cart-item-name">${i.name}</div>
        <div class="cart-item-price">$${(i.price * i.qty).toFixed(2)}</div>
        <div class="cart-item-actions">
          <button class="qty-sm" onclick="updateQty(${i.id}, -1)">−</button>
          <span class="qty-num">${i.qty}</span>
          <button class="qty-sm" onclick="updateQty(${i.id}, 1)">+</button>
          <button class="remove-btn" onclick="removeFromCart(${i.id})">Remove</button>
        </div>
      </div>
    </div>
  `).join('');

  footerEl.innerHTML = `
    <div class="cart-total">
      <span>Total</span>
      <span class="cart-total-amt">$${total.toFixed(2)}</span>
    </div>
    <button class="btn-primary full" onclick="openCheckout()">Checkout</button>
  `;
}

function bumpCartCount() {
  const el = document.getElementById('cart-count');
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
  setTimeout(() => el.classList.remove('bump'), 300);
}

function toggleCart() {
  document.getElementById('cart-sidebar').classList.toggle('open');
  document.getElementById('cart-overlay').classList.toggle('open');
}

// ─── CHECKOUT ─────────────────────────────────────────────────────────────────
function openCheckout() {
  const token = localStorage.getItem('token');
  if (!token) {
    toggleCart();
    showPage('auth');
    showToast('Please sign in to checkout');
    return;
  }
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  document.getElementById('order-summary').innerHTML = `
    ${cart.map(i => `<div class="order-summary-row"><span>${i.name} × ${i.qty}</span><span>$${(i.price*i.qty).toFixed(2)}</span></div>`).join('')}
    <div class="order-summary-row total"><span>Total</span><span>$${total.toFixed(2)}</span></div>
  `;
  document.getElementById('checkout-modal').classList.remove('hidden');
  toggleCart();
}

function closeCheckout() {
  document.getElementById('checkout-modal').classList.add('hidden');
}

async function placeOrder() {
  const token = localStorage.getItem('token');
  const address = document.getElementById('shipping-address').value.trim();
  if (!address) { showToast('Please enter shipping address', 'error'); return; }
  try {
    const res = await fetch(`${API}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        items: cart.map(i => ({ product_id: i.id, quantity: i.qty })),
        shipping_address: address
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    cart = [];
    saveCart(); renderCart();
    closeCheckout();
    showToast(`Order #${data.order_id} confirmed! 🎉`, 'success');
    showPage('orders');
    loadOrders();
  } catch (e) {
    showToast(e.message || 'Order failed', 'error');
  }
}

// ─── ORDERS ───────────────────────────────────────────────────────────────────
async function loadOrders() {
  const token = localStorage.getItem('token');
  if (!token) { showPage('auth'); return; }
  const list = document.getElementById('orders-list');
  list.innerHTML = '<div style="display:flex;justify-content:center;padding:3rem"><div class="spinner"></div></div>';
  try {
    const res = await fetch(`${API}/api/orders`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const orders = await res.json();
    if (!orders.length) {
      list.innerHTML = '<p style="color:var(--text3);text-align:center;padding:3rem">No orders yet. Start shopping!</p>';
      return;
    }
    list.innerHTML = orders.map(o => `
      <div class="order-card">
        <div class="order-header">
          <div>
            <div class="order-id">Order #${o.id}</div>
            <div class="order-date">${new Date(o.created_at).toLocaleDateString('en-US', {year:'numeric',month:'long',day:'numeric'})}</div>
          </div>
          <span class="order-status status-${o.status}">${o.status}</span>
        </div>
        <div class="order-items-mini">
          ${o.items.map(i => `<img class="order-item-img" src="${i.image_url}" alt="${i.name}" title="${i.name}" onerror="this.src='https://via.placeholder.com/48/1e1e1e/666'"/>`).join('')}
        </div>
        <div class="order-total">$${o.total.toFixed(2)}</div>
      </div>
    `).join('');
  } catch {
    list.innerHTML = '<p style="color:var(--text3);text-align:center">Failed to load orders</p>';
  }
}

// ─── NAVIGATION ───────────────────────────────────────────────────────────────
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${name}`).classList.add('active');
  window.scrollTo(0, 0);
  if (name === 'orders') loadOrders();
}

// ─── UTILS ────────────────────────────────────────────────────────────────────
function stars(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - (half ? 1 : 0));
}

let toastTimer;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2800);
}
