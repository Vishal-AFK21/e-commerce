import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = "https://hxjkimkxqfrwkhtztanl.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh4amtpbWt4cWZyd2todHp0YW5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzNjcyNTAsImV4cCI6MjA4ODk0MzI1MH0.1G8dw0VOg3y9TiTMirirzZSAsOw8OT-ATH34fJ5wZkM";

const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Product Data
let products = []; // Fetched from Supabase

// App State
let cart = [];

// DOM Elements
const productGrid = document.getElementById('productGrid');
const cartToggle = document.getElementById('cartToggle');
const closeCart = document.getElementById('closeCart');
const cartSidebar = document.getElementById('cartSidebar');
const cartOverlay = document.getElementById('cartOverlay');
const cartItemsContainer = document.getElementById('cartItems');
const cartCountElements = document.querySelectorAll('.cart-count');
const cartTotalPriceElement = document.getElementById('cartTotalPrice');

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
    await fetchProductsFromSupabase();
    renderProducts();
    setupEventListeners();

    // Navbar scroll effect
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(255, 255, 255, 0.95)';
            navbar.style.boxShadow = '0 5px 20px rgba(0,0,0,0.05)';
        } else {
            navbar.style.background = 'rgba(251, 251, 253, 0.8)';
            navbar.style.boxShadow = 'none';
        }
    });

    // Check localStorage for cart
    const savedCart = localStorage.getItem('synthCart');
    if (savedCart) {
        cart = JSON.parse(savedCart);
        updateCartUI();
    }
});

// Fetch Data from Supabase
async function fetchProductsFromSupabase() {
    try {
        const { data, error } = await supabaseClient
            .from('products')
            .select('*')
            .order('id', { ascending: true });

        if (error) {
            console.error("Error fetching products:", error.message);
            products = [];
        } else {
            products = data;
        }
    } catch (err) {
        console.error("Supabase connection failed:", err);
    }
}

// Render Products to DOM
function renderProducts() {
    productGrid.innerHTML = '';

    if (products.length === 0) {
        productGrid.innerHTML = '<p style="text-align: center; grid-column: 1/-1;">Could not load products. Make sure your Supabase API keys are correct and the tables exist.</p>';
        return;
    }

    products.forEach((product, index) => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.style.animationDelay = `${index * 0.15}s`;

        card.innerHTML = `
            <div class="product-image-container">
                <img src="${product.image}" alt="${product.title}" class="product-image">
            </div>
            <div class="product-info">
                <span class="product-category">${product.category}</span>
                <h3 class="product-title">${product.title}</h3>
                <p class="product-desc">${product.description}</p>
                <div class="product-footer">
                    <span class="product-price">$${product.price.toFixed(2)}</span>
                    <button class="add-to-cart-btn" onclick="addToCart(${product.id})" aria-label="Add to cart">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    </button>
                </div>
            </div>
        `;

        productGrid.appendChild(card);
    });
}

// Setup Event Listeners
function setupEventListeners() {
    // Cart Toggle
    cartToggle.addEventListener('click', toggleCart);
    closeCart.addEventListener('click', toggleCart);
    cartOverlay.addEventListener('click', toggleCart);

    // Checkout Button
    const checkoutBtn = document.querySelector('.checkout-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', processCheckout);
    }
}

// Supabase Checkout Process
async function processCheckout() {
    if (cart.length === 0) return;

    const checkoutBtn = document.querySelector('.checkout-btn');
    checkoutBtn.textContent = "Processing...";
    checkoutBtn.style.opacity = "0.7";
    checkoutBtn.disabled = true;

    const totalAmount = cart.reduce((total, item) => total + (item.price * item.quantity), 0);

    try {
        // 1. Create Order
        const { data: orderData, error: orderError } = await supabaseClient
            .from('orders')
            .insert([
                {
                    customer_name: "Guest Shopper", // Using guest for simplicity
                    customer_email: "guest@example.com",
                    total_amount: totalAmount,
                    status: 'completed'
                }
            ])
            .select()
            .single();

        if (orderError) throw orderError;

        // 2. Create Order Items
        const orderId = orderData.id;
        const itemsToInsert = cart.map(item => ({
            order_id: orderId,
            product_id: item.id,
            quantity: item.quantity,
            price_at_time: item.price
        }));

        const { error: itemsError } = await supabaseClient
            .from('order_items')
            .insert(itemsToInsert);

        if (itemsError) throw itemsError;

        // Success Checkout flow
        alert('Order completed successfully! Saved to Supabase. Order ID: ' + orderId);

        // Clear Cart
        cart = [];
        saveCart();
        updateCartUI();
        toggleCart();

    } catch (err) {
        console.error("Checkout failed:", err);
        alert('Checkout failed! Check console for errors. Did you run the schema.sql in Supabase?');
    } finally {
        checkoutBtn.textContent = "Checkout";
        checkoutBtn.style.opacity = "1";
        checkoutBtn.disabled = false;
    }
}

// Cart Logic
window.toggleCart = function () {
    cartSidebar.classList.toggle('active');
    cartOverlay.classList.toggle('active');

    if (cartSidebar.classList.contains('active')) {
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    } else {
        document.body.style.overflow = '';
    }
}

window.addToCart = function (productId) {
    const product = products.find(p => p.id === productId);

    if (!product) return;

    const existingItem = cart.find(item => item.id === productId);

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ ...product, quantity: 1 });
    }

    // Tiny feedback animation on the cart icon
    cartToggle.style.transform = 'scale(1.2)';
    setTimeout(() => {
        cartToggle.style.transform = 'scale(1)';
    }, 200);

    saveCart();
    updateCartUI();

    // Optional: Open cart when item is added
    if (!cartSidebar.classList.contains('active')) {
        toggleCart();
    }
}

window.removeFromCart = function (productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartUI();
}

window.updateQuantity = function (productId, delta) {
    const item = cart.find(i => i.id === productId);

    if (item) {
        item.quantity += delta;
        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else {
            saveCart();
            updateCartUI();
        }
    }
}

function saveCart() {
    localStorage.setItem('synthCart', JSON.stringify(cart));
}

function updateCartUI() {
    // Update Counts
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
    cartCountElements.forEach(el => el.textContent = totalItems);

    // Update Total Price
    const totalPrice = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
    cartTotalPriceElement.textContent = `$${totalPrice.toFixed(2)}`;

    // Render Cart Items
    renderCartItems();
}

function renderCartItems() {
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="empty-cart-msg">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 1rem;"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                <p>Your cart is empty.</p>
                <p style="font-size: 0.9rem; margin-top: 0.5rem; cursor: pointer; color: var(--accent);" onclick="toggleCart()">Browse products</p>
            </div>
        `;
        return;
    }

    cartItemsContainer.innerHTML = '';

    cart.forEach(item => {
        const itemElement = document.createElement('div');
        itemElement.className = 'cart-item';

        itemElement.innerHTML = `
            <img src="${item.image}" alt="${item.title}" class="cart-item-img">
            <div class="cart-item-details">
                <div>
                    <h4 class="cart-item-title">${item.title}</h4>
                    <span class="cart-item-price">$${item.price.toFixed(2)}</span>
                </div>
                <div class="cart-item-actions">
                    <div class="quantity-control">
                        <button class="qty-btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                        <span class="qty-display">${item.quantity}</span>
                        <button class="qty-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                    </div>
                    <button class="remove-btn" onclick="removeFromCart(${item.id})">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                        Remove
                    </button>
                </div>
            </div>
            <div style="display: flex; align-items: center;">
                <span class="item-total">$${(item.price * item.quantity).toFixed(2)}</span>
            </div>
        `;

        cartItemsContainer.appendChild(itemElement);
    });
}
