// Cart State Management
let cart = JSON.parse(localStorage.getItem('varunavi_cart')) || [];
let menuItems = [];

// DOM Elements
const menuContainer = document.getElementById('menu-container');
const cartToggle = document.getElementById('cart-toggle');
const cartDrawer = document.getElementById('cart-drawer');
const closeCart = document.getElementById('close-cart');
const drawerOverlay = document.getElementById('drawer-overlay');
const cartItemsContainer = document.getElementById('cart-items-container');
const cartTotalPrice = document.getElementById('cart-total-price');
const cartCount = document.getElementById('cart-count');
const checkoutBtn = document.getElementById('checkout-btn');

// Checkout Modal Elements
const checkoutModal = document.getElementById('checkout-modal');
const closeCheckoutModal = document.getElementById('close-checkout-modal');
const checkoutForm = document.getElementById('checkout-form');
const checkoutSummaryItems = document.getElementById('checkout-summary-items');
const checkoutSummaryTotal = document.getElementById('checkout-summary-total');

// API Base URL
const API_URL = ''; // Relative paths since static assets are served from same Express app

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    fetchMenu();
    updateCartUI();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Cart Toggle Click
    cartToggle.addEventListener('click', openCartDrawer);
    closeCart.addEventListener('click', closeCartDrawer);
    drawerOverlay.addEventListener('click', closeCartDrawer);

    // Checkout Modal Toggle
    checkoutBtn.addEventListener('click', openCheckoutModal);
    closeCheckoutModal.addEventListener('click', closeCheckoutModalBox);
    
    // Checkout Form Submission
    checkoutForm.addEventListener('submit', handleCheckoutSubmit);

    // Close Receipt Modal
    const receiptModal = document.getElementById('receipt-modal');
    const closeReceiptModal = document.getElementById('close-receipt-modal');
    const closeReceiptBtn = document.getElementById('close-receipt-btn');
    
    closeReceiptModal.addEventListener('click', () => receiptModal.classList.remove('open'));
    closeReceiptBtn.addEventListener('click', () => receiptModal.classList.remove('open'));

    // Order Type Service change listener
    const serviceType = document.getElementById('service-type');
    const tableSelectGroup = document.getElementById('table-select-group');
    const addressGroup = document.getElementById('address-group');
    const addressInput = document.getElementById('cust-address');
    
    serviceType.addEventListener('change', () => {
        if (serviceType.value === 'DineIn') {
            tableSelectGroup.style.display = 'block';
            addressGroup.style.display = 'none';
            addressInput.required = false;
            addressInput.value = 'Dine-In Table Order';
            loadRestaurantTablesForSelection();
        } else {
            tableSelectGroup.style.display = 'none';
            addressGroup.style.display = 'block';
            addressInput.required = true;
            addressInput.value = '';
            document.getElementById('selected-table-id').value = '';
        }
    });

    // Feedback Modal triggers
    const openFeedbackBtn = document.getElementById('open-feedback-modal-btn');
    const feedbackModal = document.getElementById('feedback-modal');
    const closeFeedbackBtn = document.getElementById('close-feedback-modal');
    const feedbackForm = document.getElementById('feedback-form');

    if (openFeedbackBtn && feedbackModal && closeFeedbackBtn) {
        openFeedbackBtn.addEventListener('click', (e) => {
            e.preventDefault();
            feedbackModal.classList.add('open');
        });
        closeFeedbackBtn.addEventListener('click', () => {
            feedbackModal.classList.remove('open');
        });
    }

    if (feedbackForm) {
        feedbackForm.addEventListener('submit', handleFeedbackSubmit);
    }
}

// Fetch Menu Items from Server
async function fetchMenu() {
    try {
        const response = await fetch(`${API_URL}/api/menu`);
        if (!response.ok) throw new Error('Failed to fetch menu items.');
        
        menuItems = await response.json();
        
        // Filter into separate categories
        const combos = menuItems.filter(item => item.category === 'Combo');
        const foods = menuItems.filter(item => ['Main', 'Side', 'Dessert'].includes(item.category));
        const softDrinks = menuItems.filter(item => item.category === 'Soft Drink');
        const coolDrinks = menuItems.filter(item => item.category === 'Cool Drink');
        const freshJuices = menuItems.filter(item => item.category === 'Fresh Juice');
        
        renderCombos(combos);
        renderMenu(foods, 'menu-container');
        renderMenu(softDrinks, 'soft-drinks-container');
        renderMenu(coolDrinks, 'cool-drinks-container');
        renderMenu(freshJuices, 'fresh-juices-container');
    } catch (err) {
        console.error(err);
        const menuContainer = document.getElementById('menu-container');
        if (menuContainer) {
            menuContainer.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 50px 0; color: #dc3545;">
                    <i class="fa-solid fa-triangle-exclamation fa-3x" style="margin-bottom: 15px;"></i>
                    <p>Failed to load the menu. Please check back later.</p>
                </div>
            `;
        }
        showToast('Error loading menu database!', 'error');
    }
}

// Render Menu Cards to DOM
function renderMenu(items, containerId = 'menu-container') {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (items.length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-text-muted); padding: 15px 0;">No items currently available in this category.</p>';
        return;
    }

    container.innerHTML = items.map(item => `
        <div class="card" data-id="${item.id}">
            <div class="card-img-container">
                <img src="${item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=800&auto=format&fit=crop'}" alt="${item.name}">
            </div>
            <div class="card-content">
                <h2>${item.name}</h2>
                <p class="card-desc">${item.description || 'Tasty, delicious preparation cooked with the finest ingredients.'}</p>
                <div class="card-footer">
                    <span class="price">₹${item.price}</span>
                    <button class="order-btn" onclick="addItemToCart(${item.id})">
                        <i class="fa-solid fa-plus"></i> Add to Cart
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// Open and Close Cart Drawer
function openCartDrawer() {
    cartDrawer.classList.add('open');
    drawerOverlay.style.display = 'block';
}

function closeCartDrawer() {
    cartDrawer.classList.remove('open');
    drawerOverlay.style.display = 'none';
}

// Add Item to Cart
window.addItemToCart = function(itemId) {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;

    const existingCartItem = cart.find(c => c.id === itemId);
    if (existingCartItem) {
        existingCartItem.quantity += 1;
    } else {
        cart.push({
            id: item.id,
            name: item.name,
            price: item.price,
            image_url: item.image_url,
            quantity: 1
        });
    }

    saveCart();
    updateCartUI();
    showToast(`Added ${item.name} to your order!`, 'success');
};

// Update Cart Quantity
window.updateCartQty = function(itemId, change) {
    const cartItem = cart.find(c => c.id === itemId);
    if (!cartItem) return;

    cartItem.quantity += change;
    if (cartItem.quantity <= 0) {
        cart = cart.filter(c => c.id !== itemId);
    }

    saveCart();
    updateCartUI();
};

// Remove Item from Cart
window.removeFromCart = function(itemId) {
    const cartItem = cart.find(c => c.id === itemId);
    cart = cart.filter(c => c.id !== itemId);
    saveCart();
    updateCartUI();
    if (cartItem) {
        showToast(`Removed ${cartItem.name} from order.`, 'info');
    }
};

// Save Cart to Local Storage
function saveCart() {
    localStorage.setItem('varunavi_cart', JSON.stringify(cart));
}

// Calculate totals and update Cart drawer display
function updateCartUI() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Update navbar badges and prices
    cartCount.innerText = totalItems;
    cartTotalPrice.innerText = `₹${totalPrice}`;

    // Enable/Disable Checkout Button
    checkoutBtn.disabled = cart.length === 0;

    // Draw Cart Items
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart-msg">Your cart is empty!</div>';
        return;
    }

    cartItemsContainer.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img src="${item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=800&auto=format&fit=crop'}" alt="${item.name}" class="cart-item-img">
            <div class="cart-item-info">
                <h4>${item.name}</h4>
                <p>₹${item.price}</p>
            </div>
            <div class="cart-item-qty">
                <button class="qty-btn" onclick="updateCartQty(${item.id}, -1)"><i class="fa-solid fa-minus"></i></button>
                <span>${item.quantity}</span>
                <button class="qty-btn" onclick="updateCartQty(${item.id}, 1)"><i class="fa-solid fa-plus"></i></button>
            </div>
            <button class="cart-item-remove" onclick="removeFromCart(${item.id})">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `).join('');
}

// Open Checkout Modal
function openCheckoutModal() {
    if (cart.length === 0) return;
    
    // Close cart drawer first
    closeCartDrawer();

    // Populate order summary
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    checkoutSummaryTotal.innerText = `₹${totalPrice}`;

    checkoutSummaryItems.innerHTML = cart.map(item => `
        <div class="summary-item">
            <span>${item.name} x ${item.quantity}</span>
            <span>₹${item.price * item.quantity}</span>
        </div>
    `).join('');

    // Open Modal
    checkoutModal.classList.add('open');
}

// Close Checkout Modal
function closeCheckoutModalBox() {
    checkoutModal.classList.remove('open');
}

// Handle Checkout Form Submit
async function handleCheckoutSubmit(e) {
    e.preventDefault();

    const name = document.getElementById('cust-name').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const address = document.getElementById('cust-address').value.trim();
    const paymentMethod = document.getElementById('payment-method').value;
    const serviceType = document.getElementById('service-type').value;
    const selectedTable = document.getElementById('selected-table-id').value;
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    if (serviceType === 'DineIn' && !selectedTable) {
        showToast('Please select a dining table!', 'error');
        return;
    }

    const orderData = {
        customer_name: name,
        customer_phone: phone,
        customer_address: serviceType === 'DineIn' ? `Dine-In Table #${selectedTable}` : address,
        payment_method: paymentMethod,
        table_number: serviceType === 'DineIn' ? parseInt(selectedTable) : null,
        items: cart.map(item => ({
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity
        })),
        total_price: totalPrice
    };

    try {
        const response = await fetch(`${API_URL}/api/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(orderData)
        });

        if (!response.ok) throw new Error('Order creation failed on the backend database.');

        const responseData = await response.json();
        
        // Success Actions
        showToast(`Thank you! Order #${responseData.id} has been placed successfully.`, 'success');
        
        // Clear Cart
        cart = [];
        saveCart();
        updateCartUI();

        // Close Modal & Reset Form
        closeCheckoutModalBox();
        checkoutForm.reset();

        // Show Bill Receipt Modal
        showBillReceipt(responseData);
    } catch (err) {
        console.error(err);
        showToast('Failed to place order. Database error!', 'error');
    }
}

// Show Custom Premium Toast Notification
function showToast(message, type = 'success') {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) return;

    // Toast Element Creation
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Choose icon based on alert type
    let icon = 'fa-circle-check';
    if (type === 'info') icon = 'fa-circle-info';
    if (type === 'error') icon = 'fa-circle-xmark';

    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <div class="toast-message">${message}</div>
    `;

    toastContainer.appendChild(toast);

    // Animate in
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);

    // Animate out and remove after 4 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove();
        }, 400);
    }, 4000);
}

let lastPlacedOrder = null;

// Show Bill Receipt Modal
function showBillReceipt(order) {
    lastPlacedOrder = order;
    const receiptBillContent = document.getElementById('receipt-bill-content');
    if (!receiptBillContent) return;

    const date = new Date(order.created_at || new Date());
    const formattedDate = date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    let qrCodeSection = '';
    if (order.payment_method === 'UPI') {
        qrCodeSection = `
            <div class="receipt-divider"></div>
            <div style="text-align: center; margin: 15px 0; background: #fff; padding: 10px; border-radius: 8px; border: 1px dashed #666;">
                <p style="font-weight: 800; font-size: 13px; color: #111; margin-bottom: 8px;">Scan to Pay Online</p>
                <img src="varunavi_qr.jpg" alt="Kotak UPI QR Code" style="width: 160px; height: auto; border: 1px solid #eee; display: block; margin: 0 auto 5px;">
                <p style="font-weight: bold; font-size: 11px; color: #111;">UPI ID: 9353243474@kotak811</p>
                <p style="font-size: 10px; color: #555;">(Varun K S)</p>
            </div>
        `;
    }

    receiptBillContent.innerHTML = `
        <div class="receipt-header">
            <img src="varunavi_logo.png" alt="VARUNAVI Logo">
            <h3>VARUNAVI RESTAURANT</h3>
            <p>Delicious Food | Fast Delivery | Best Taste</p>
            <p>Ph: +91 9353243474 | +91 8618684413</p>
        </div>

        <div class="receipt-divider"></div>

        <div class="receipt-meta">
            <div><strong>Bill No:</strong> <span>#VREST-${order.id}</span></div>
            <div><strong>Date:</strong> <span>${formattedDate}</span></div>
            <div><strong>Payment Mode:</strong> <span>${order.payment_method === 'UPI' ? 'UPI (Scanner)' : 'Cash on Delivery'}</span></div>
            <div><strong>Order Type:</strong> <span>${order.table_number ? `Dine-In (Table #${order.table_number})` : 'Home Delivery'}</span></div>
            <div class="receipt-divider"></div>
            <div><strong>Customer:</strong> <span>${order.customer_name}</span></div>
            <div><strong>Phone:</strong> <span>${order.customer_phone}</span></div>
            <div><strong>Address:</strong> <span style="text-align: right; max-width: 60%; word-break: break-word;">${order.customer_address}</span></div>
        </div>

        <div class="receipt-divider"></div>

        <table class="receipt-table">
            <thead>
                <tr>
                    <th>Item</th>
                    <th class="text-right" style="width: 50px;">Qty</th>
                    <th class="text-right" style="width: 70px;">Price</th>
                    <th class="text-right" style="width: 80px;">Total</th>
                </tr>
            </thead>
            <tbody>
                ${order.items.map(item => `
                    <tr>
                        <td>${item.name}</td>
                        <td class="text-right">${item.quantity}</td>
                        <td class="text-right">₹${item.price}</td>
                        <td class="text-right">₹${item.price * item.quantity}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div class="receipt-total-section">
            <span>GRAND TOTAL:</span>
            <span>₹${order.total_price}</span>
        </div>

        ${qrCodeSection}

        <div class="receipt-divider"></div>

        <div class="receipt-footer">
            <h4>Thank you for ordering!</h4>
            <p>Visit again to our resto</p>
        </div>
    `;

    document.getElementById('receipt-modal').classList.add('open');
}

// Send order details via WhatsApp click-to-chat
window.sendOrderToWhatsApp = function(whatsappNumber) {
    if (!lastPlacedOrder) {
        showToast('No active order details found!', 'error');
        return;
    }

    const o = lastPlacedOrder;
    const date = new Date(o.created_at || new Date());
    const formattedDate = date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    let itemsStr = '';
    o.items.forEach(item => {
        itemsStr += `• *${item.name}* x ${item.quantity} - ₹${item.price * item.quantity}\n`;
    });

    const orderType = o.table_number ? `Dine-In (Table #${o.table_number})` : 'Home Delivery';
    const message = 
`*🍽️ VARUNAVI RESTAURANT ORDER RECEIPT*
---------------------------------------
*Bill No:* #VREST-${o.id}
*Date:* ${formattedDate}
*Order Type:* ${orderType}

*👤 Customer Name:* ${o.customer_name}
*📞 Phone:* ${o.customer_phone}
*📍 Address:* ${o.customer_address}
---------------------------------------
*🛒 Items Ordered:*
${itemsStr}
*💰 GRAND TOTAL:* ₹${o.total_price}
---------------------------------------
_Thank you for ordering! Visit again to our resto_`;

    const encodedText = encodeURIComponent(message);
    const whatsappUrl = `https://api.whatsapp.com/send?phone=91${whatsappNumber}&text=${encodedText}`;
    window.open(whatsappUrl, '_blank');
};

// Render Combo Offers in Highlighted Block
function renderCombos(combos) {
    const combosWrapper = document.getElementById('combos-container-wrapper');
    const combosContainer = document.getElementById('combos-container');
    if (!combosWrapper || !combosContainer) return;
    
    if (combos.length === 0) {
        combosWrapper.style.display = 'none';
        return;
    }
    
    combosWrapper.style.display = 'block';
    combosContainer.innerHTML = combos.map(item => `
        <div class="card combo-card" data-id="${item.id}">
            <div class="combo-badge">Combo Offer</div>
            <div class="card-img-container">
                <img src="${item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=800&auto=format&fit=crop'}" alt="${item.name}">
            </div>
            <div class="card-content">
                <h2>${item.name}</h2>
                <p class="card-desc">${item.description}</p>
                <div class="card-footer">
                    <span class="price" style="color: var(--color-gold);">₹${item.price}</span>
                    <button class="order-btn" style="background: var(--color-gold); color: black;" onclick="addItemToCart(${item.id})">
                        <i class="fa-solid fa-plus"></i> Add Combo
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// Load Restaurant Tables for Selection in Checkout
async function loadRestaurantTablesForSelection() {
    const selectionGrid = document.getElementById('tables-selection-grid');
    if (!selectionGrid) return;
    
    selectionGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 20px 0;"><i class="fa-solid fa-chair fa-spin"></i> Loading tables...</p>';
    
    try {
        const response = await fetch('/api/tables');
        if (!response.ok) throw new Error('Failed to load tables.');
        
        const tables = await response.json();
        
        selectionGrid.innerHTML = tables.map(table => {
            const isAvailable = table.status === 'Available';
            return `
                <div class="table-node ${table.status}" data-id="${table.id}" onclick="${isAvailable ? `selectDiningTable(${table.id})` : ''}">
                    <i class="fa-solid fa-chair"></i>
                    <div class="table-label">Table ${table.id}</div>
                    <div class="table-status-text">${table.status}</div>
                    <div style="font-size: 9px; color: #aaa;">(${table.capacity} seats)</div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error(err);
        selectionGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: red;">Failed to load tables.</p>';
    }
}

// Select a dining table node
window.selectDiningTable = function(tableId) {
    const nodes = document.querySelectorAll('.table-node');
    nodes.forEach(n => n.classList.remove('selected'));
    
    const selectedNode = document.querySelector(`.table-node[data-id="${tableId}"]`);
    if (selectedNode) {
        selectedNode.classList.add('selected');
        document.getElementById('selected-table-id').value = tableId;
    }
};

// Global Print Div function
window.printBillDiv = function(divId) {
    window.print();
};

// Handle Feedback Form Submit
async function handleFeedbackSubmit(e) {
    e.preventDefault();

    const name = document.getElementById('feedback-name').value.trim();
    const phone = document.getElementById('feedback-phone').value.trim();
    const comments = document.getElementById('feedback-comments').value.trim();
    
    // Get active rating
    const ratingRadio = document.querySelector('input[name="feedback-rating"]:checked');
    if (!ratingRadio) {
        showToast('Please select a star rating!', 'error');
        return;
    }
    const rating = parseInt(ratingRadio.value);

    const feedbackData = {
        customer_name: name,
        customer_phone: phone,
        rating: rating,
        comments: comments
    };

    try {
        const response = await fetch(`${API_URL}/api/feedback`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(feedbackData)
        });

        if (!response.ok) throw new Error('Feedback submission failed on server.');

        showToast('Thank you! Your feedback has been received.', 'success');
        
        // Close modal & reset form
        document.getElementById('feedback-modal').classList.remove('open');
        document.getElementById('feedback-form').reset();
    } catch (err) {
        console.error(err);
        showToast('Failed to submit feedback. Database error!', 'error');
    }
}
