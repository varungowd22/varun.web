// API Base URL
const API_URL = ''; // Relative path since served from Express

// State
let orders = [];
let menuItems = [];

// DOM Elements
const ordersList = document.getElementById('orders-list');
const adminMenuList = document.getElementById('admin-menu-list');
const menuModal = document.getElementById('menu-modal');
const closeMenuModal = document.getElementById('close-menu-modal');
const openAddModalBtn = document.getElementById('open-add-modal-btn');
const menuForm = document.getElementById('menu-form');
const modalTitle = document.getElementById('modal-title');

// Initialize Admin Panel
document.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    loadOrders();
    loadMenu();
    setupEventListeners();
});

// Setup Tab Switching Logic
function setupTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');

            // Set active button
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Show active section
            tabContents.forEach(content => {
                if (content.id === targetTab) {
                    content.classList.add('active');
                } else {
                    content.classList.remove('active');
                }
            });

            // Refresh details based on active tab
            if (targetTab === 'orders-section') loadOrders();
            if (targetTab === 'menu-section') loadMenu();
            if (targetTab === 'tables-section') loadAdminTables();
            if (targetTab === 'feedback-section') loadAdminFeedback();
        });
    });
}

// Setup Event Listeners
function setupEventListeners() {
    openAddModalBtn.addEventListener('click', openAddModal);
    closeMenuModal.addEventListener('click', closeMenuModalBox);
    menuForm.addEventListener('submit', handleMenuFormSubmit);

    // Close Receipt Modal
    const adminReceiptModal = document.getElementById('admin-receipt-modal');
    const closeAdminReceiptModal = document.getElementById('close-admin-receipt-modal');
    const closeAdminReceiptBtn = document.getElementById('close-admin-receipt-btn');

    closeAdminReceiptModal.addEventListener('click', () => adminReceiptModal.classList.remove('open'));
    closeAdminReceiptBtn.addEventListener('click', () => adminReceiptModal.classList.remove('open'));
}

// --- ORDER OPERATIONS ---

// Fetch and display active orders
async function loadOrders() {
    try {
        const response = await fetch(`${API_URL}/api/orders`);
        if (!response.ok) throw new Error('Failed to fetch orders from database.');

        orders = await response.json();
        renderOrders(orders);
    } catch (err) {
        console.error(err);
        ordersList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #dc3545;">
                <i class="fa-solid fa-triangle-exclamation fa-2x" style="margin-bottom: 10px;"></i>
                <p>Failed to load orders. Please make sure the server is active.</p>
            </div>
        `;
    }
}

// Render Orders Grid
function renderOrders(ordersData) {
    if (ordersData.length === 0) {
        ordersList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 50px 0; color: var(--color-text-muted);">
                <i class="fa-solid fa-clipboard fa-3x" style="margin-bottom: 15px;"></i>
                <p>No active orders placed yet.</p>
            </div>
        `;
        return;
    }

    ordersList.innerHTML = ordersData.map(order => {
        // Format creation time
        const date = new Date(order.created_at);
        const formattedDate = date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

        return `
            <div class="order-card ${order.status}" id="order-card-${order.id}">
                <div class="order-card-header">
                    <span class="order-id">Order #${order.id}</span>
                    <span class="order-time">${formattedDate}</span>
                </div>
                
                <div class="order-cust-details">
                    <div><i class="fa-solid fa-user"></i> <strong>${order.customer_name}</strong></div>
                    <div><i class="fa-solid fa-phone"></i> <a href="tel:${order.customer_phone}" style="color: white; text-decoration: none;">${order.customer_phone}</a></div>
                    <div>
                        <i class="fa-solid ${order.table_number ? 'fa-table' : 'fa-location-dot'}"></i> 
                        ${order.table_number ? `Dine-In (Table #${order.table_number})` : order.customer_address}
                    </div>
                </div>

                <div class="order-items-list">
                    ${order.items.map(item => `
                        <div class="order-item-desc">
                            <span>${item.name} x ${item.quantity}</span>
                            <span>₹${item.price * item.quantity}</span>
                        </div>
                    `).join('')}
                    <div class="order-item-desc" style="margin-top: 5px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 5px; font-weight: bold;">
                        <span>Total:</span>
                        <span style="color: var(--color-success)">₹${order.total_price}</span>
                    </div>
                </div>

                <div class="order-actions">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span class="status-badge ${order.status}">${order.status}</span>
                    </div>
                    <div class="status-select-wrapper">
                        <select class="status-select" onchange="updateOrderStatus(${order.id}, this.value)">
                            <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                            <option value="Preparing" ${order.status === 'Preparing' ? 'selected' : ''}>Preparing</option>
                            <option value="Completed" ${order.status === 'Completed' ? 'selected' : ''}>Completed</option>
                            <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                        </select>
                    </div>
                    <div style="margin-top: 10px; border-top: 1px dashed rgba(255,255,255,0.08); padding-top: 10px;">
                        <button class="edit-btn" style="width: 100%; justify-content: center; border-color: var(--color-gold); color: var(--color-gold); background: transparent;" onclick="printOrderReceipt(${order.id})">
                            <i class="fa-solid fa-print"></i> Generate & Print Bill
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Update status of order
window.updateOrderStatus = async function (orderId, newStatus) {
    try {
        const response = await fetch(`${API_URL}/api/orders/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: newStatus })
        });

        if (!response.ok) throw new Error('Failed to update status on server.');

        showToast(`Order #${orderId} status changed to ${newStatus}!`, 'success');

        // Refresh orders view
        loadOrders();
    } catch (err) {
        console.error(err);
        showToast('Failed to update order status.', 'error');
    }
};

// --- MENU OPERATIONS ---

// Fetch and display menu
async function loadMenu() {
    try {
        const response = await fetch(`${API_URL}/api/menu`);
        if (!response.ok) throw new Error('Failed to fetch menu items.');

        menuItems = await response.json();
        renderMenuTable(menuItems);
    } catch (err) {
        console.error(err);
        adminMenuList.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: #dc3545; padding: 25px;">
                    <i class="fa-solid fa-triangle-exclamation fa-lg"></i> Error loading menu database.
                </td>
            </tr>
        `;
    }
}

// Render Menu Table Rows
function renderMenuTable(items) {
    if (items.length === 0) {
        adminMenuList.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 30px;">
                    No dishes found in the database. Click "Add New Dish" to add one!
                </td>
            </tr>
        `;
        return;
    }

    adminMenuList.innerHTML = items.map(item => `
        <tr id="menu-row-${item.id}">
            <td><img class="table-img" src="${item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=100&auto=format&fit=crop'}" alt="${item.name}"></td>
            <td style="font-weight: 600; color: white;">${item.name}</td>
            <td><span style="background: rgba(255,255,255,0.06); padding: 4px 10px; border-radius: 4px; font-size: 13px;">${item.category}</span></td>
            <td style="color: var(--color-success); font-weight: bold;">₹${item.price}</td>
            <td style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.description || 'N/A'}</td>
            <td>
                <div class="table-actions">
                    <button class="edit-btn" onclick="editMenuItem(${item.id})">
                        <i class="fa-solid fa-pen-to-square"></i> Edit
                    </button>
                    <button class="delete-btn" onclick="deleteMenuItem(${item.id})">
                        <i class="fa-solid fa-trash"></i> Delete
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Open modal for new dish
function openAddModal() {
    menuForm.reset();
    document.getElementById('menu-item-id').value = '';
    modalTitle.innerHTML = '<i class="fa-solid fa-circle-plus" style="color: gold;"></i> Add New Menu Item';
    menuModal.classList.add('open');
}

// Close Modal
function closeMenuModalBox() {
    menuModal.classList.remove('open');
}

// Fill modal details and open for editing
window.editMenuItem = function (id) {
    const item = menuItems.find(i => i.id === id);
    if (!item) return;

    document.getElementById('menu-item-id').value = item.id;
    document.getElementById('item-name').value = item.name;
    document.getElementById('item-price').value = item.price;
    document.getElementById('item-category').value = item.category || 'Main';
    document.getElementById('item-image').value = item.image_url || '';
    document.getElementById('item-desc').value = item.description || '';

    modalTitle.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color: gold;"></i> Edit Menu Item';
    menuModal.classList.add('open');
};

// Delete menu item
window.deleteMenuItem = async function (id) {
    const item = menuItems.find(i => i.id === id);
    if (!item) return;

    if (!confirm(`Are you sure you want to delete "${item.name}" from the menu database?`)) return;

    try {
        const response = await fetch(`${API_URL}/api/menu/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete item from database.');

        showToast(`Successfully deleted ${item.name} from the menu.`, 'info');
        loadMenu();
    } catch (err) {
        console.error(err);
        showToast('Failed to delete item from database.', 'error');
    }
};

// Handle submission of Menu Form (Add or Edit)
async function handleMenuFormSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('menu-item-id').value;
    const name = document.getElementById('item-name').value.trim();
    const price = parseFloat(document.getElementById('item-price').value);
    const category = document.getElementById('item-category').value;
    const image_url = document.getElementById('item-image').value.trim();
    const description = document.getElementById('item-desc').value.trim();

    const itemData = { name, price, category, image_url, description };

    const isEdit = id !== '';
    const fetchUrl = isEdit ? `${API_URL}/api/menu/${id}` : `${API_URL}/api/menu`;
    const fetchMethod = isEdit ? 'PUT' : 'POST';

    try {
        const response = await fetch(fetchUrl, {
            method: fetchMethod,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(itemData)
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Failed to save menu item in database.');
        }

        showToast(
            isEdit ? `Successfully updated "${name}"!` : `Successfully added "${name}" to the menu!`,
            'success'
        );

        closeMenuModalBox();
        loadMenu();
    } catch (err) {
        console.error(err);
        showToast(err.message || 'Database transaction failed.', 'error');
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

// Generate and display receipt modal for admin
window.printOrderReceipt = function (orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const receiptBillContent = document.getElementById('admin-receipt-bill-content');
    if (!receiptBillContent) return;

    const date = new Date(order.created_at);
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
            <div class="receipt-divider"></div>
            <div><strong>Customer:</strong> <span>${order.customer_name}</span></div>
            <div><strong>Phone:</strong> <span>${order.customer_phone}</span></div>
            <div><strong>${order.table_number ? 'Table Number' : 'Address'}:</strong> <span style="text-align: right; max-width: 60%; word-break: break-word;">${order.table_number ? `Table #${order.table_number}` : order.customer_address}</span></div>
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

    document.getElementById('admin-receipt-modal').classList.add('open');
};

// Global Print Div function
window.printBillDiv = function (divId) {
    window.print();
};

// --- TABLES OPERATIONS ---

// Fetch and display restaurant tables
async function loadAdminTables() {
    const adminTablesList = document.getElementById('admin-tables-list');
    if (!adminTablesList) return;

    try {
        const response = await fetch(`${API_URL}/api/tables`);
        if (!response.ok) throw new Error('Failed to fetch restaurant tables.');

        const tables = await response.json();
        renderAdminTables(tables);
    } catch (err) {
        console.error(err);
        adminTablesList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #dc3545;">
                <i class="fa-solid fa-triangle-exclamation fa-2x" style="margin-bottom: 10px;"></i>
                <p>Failed to load restaurant tables. Please make sure the server is active.</p>
            </div>
        `;
    }
}

// Render Restaurant Tables Grid for Admin
function renderAdminTables(tablesData) {
    const adminTablesList = document.getElementById('admin-tables-list');
    if (!adminTablesList) return;

    if (tablesData.length === 0) {
        adminTablesList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 50px 0; color: var(--color-text-muted);">
                <i class="fa-solid fa-chair fa-3x" style="margin-bottom: 15px;"></i>
                <p>No restaurant tables configured in database.</p>
            </div>
        `;
        return;
    }

    adminTablesList.innerHTML = tablesData.map(table => {
        const isBooked = table.status === 'Booked';

        return `
            <div class="table-card-admin ${table.status}" id="table-card-${table.id}">
                <i class="fa-solid fa-chair table-icon"></i>
                <h4>Table #${table.id}</h4>
                <div class="table-cap"><i class="fa-solid fa-users"></i> Capacity: ${table.capacity} Seats</div>
                <div>
                    <span class="table-status-badge">${table.status}</span>
                </div>
                <div style="width: 100%; margin-top: auto; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.05);">
                    ${isBooked ? `
                        <button class="add-item-btn" style="background: var(--color-success); width: 100%; justify-content: center; padding: 8px;" onclick="releaseTable(${table.id})">
                            <i class="fa-solid fa-unlock"></i> Release / Free Table
                        </button>
                    ` : `
                        <button class="edit-btn" style="width: 100%; justify-content: center; padding: 8px; border-color: rgba(255,255,255,0.1); color: var(--color-text-muted); cursor: not-allowed; background: transparent;" disabled>
                            <i class="fa-solid fa-lock-open"></i> Available
                        </button>
                    `}
                </div>
            </div>
        `;
    }).join('');
}

// Release/Free Table Status
window.releaseTable = async function (tableId) {
    if (!confirm(`Are you sure you want to release Table #${tableId} and make it available?`)) return;

    try {
        const response = await fetch(`${API_URL}/api/tables/${tableId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: 'Available' })
        });

        if (!response.ok) throw new Error('Failed to update table status on server.');

        showToast(`Table #${tableId} has been successfully released/freed!`, 'success');

        // Refresh tables view
        loadAdminTables();
    } catch (err) {
        console.error(err);
        showToast('Failed to release restaurant table.', 'error');
    }
};

// --- FEEDBACK OPERATIONS ---

// Fetch and display customer reviews
async function loadAdminFeedback() {
    const adminFeedbackList = document.getElementById('admin-feedback-list');
    if (!adminFeedbackList) return;

    try {
        const response = await fetch(`${API_URL}/api/feedback`);
        if (!response.ok) throw new Error('Failed to fetch reviews.');

        const reviews = await response.json();
        renderAdminFeedback(reviews);
    } catch (err) {
        console.error(err);
        adminFeedbackList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #dc3545;">
                <i class="fa-solid fa-triangle-exclamation fa-2x" style="margin-bottom: 10px;"></i>
                <p>Failed to load customer reviews. Please make sure the server is active.</p>
            </div>
        `;
    }
}

// Render Customer Reviews Grid for Admin
function renderAdminFeedback(reviewsData) {
    const adminFeedbackList = document.getElementById('admin-feedback-list');
    if (!adminFeedbackList) return;

    if (reviewsData.length === 0) {
        adminFeedbackList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 50px 0; color: var(--color-text-muted);">
                <i class="fa-solid fa-comments fa-3x" style="margin-bottom: 15px;"></i>
                <p>No customer reviews submitted yet.</p>
            </div>
        `;
        return;
    }

    adminFeedbackList.innerHTML = reviewsData.map(review => {
        // Format creation time
        const date = new Date(review.created_at);
        const formattedDate = date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

        // Build stars HTML
        let starsHtml = '';
        for (let i = 1; i <= 5; i++) {
            if (i <= review.rating) {
                starsHtml += '<i class="fa-solid fa-star" style="color: var(--color-gold); margin-right: 3px;"></i>';
            } else {
                starsHtml += '<i class="fa-regular fa-star" style="color: var(--color-text-muted); margin-right: 3px;"></i>';
            }
        }

        return `
            <div class="feedback-card-admin rating-${review.rating}">
                <div class="feedback-card-header">
                    <span class="cust-reviewer"><i class="fa-solid fa-circle-user" style="color: var(--color-gold); margin-right: 8px;"></i>${review.customer_name}</span>
                    <span class="feedback-time">${formattedDate}</span>
                </div>
                <div style="margin: 10px 0;">
                    ${starsHtml}
                </div>
                <p class="review-text">"${review.comments}"</p>
                <div style="margin-top: auto; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.05); font-size: 12px; color: var(--color-text-muted); text-align: left;">
                    <i class="fa-solid fa-phone" style="font-size: 10px; margin-right: 5px;"></i> Contact: ${review.customer_phone}
                </div>
            </div>
        `;
    }).join('');
}
