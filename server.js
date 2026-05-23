const express = require('express');
const cors = require('cors');
const path = require('path');
const { dbRun, dbAll, dbGet } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname)));

// --- MENU API ENDPOINTS ---

// Get all menu items
app.get('/api/menu', async (req, res) => {
    try {
        const items = await dbAll('SELECT * FROM menu ORDER BY name ASC');
        res.json(items);
    } catch (err) {
        console.error('Error fetching menu:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Get a single menu item
app.get('/api/menu/:id', async (req, res) => {
    try {
        const item = await dbGet('SELECT * FROM menu WHERE id = ?', [req.params.id]);
        if (!item) {
            return res.status(404).json({ error: 'Menu item not found' });
        }
        res.json(item);
    } catch (err) {
        console.error('Error fetching menu item:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Add a new menu item
app.post('/api/menu', async (req, res) => {
    const { name, price, image_url, category, description } = req.body;

    if (!name || !price) {
        return res.status(400).json({ error: 'Name and price are required fields.' });
    }

    try {
        const result = await dbRun(
            `INSERT INTO menu (name, price, image_url, category, description) 
             VALUES (?, ?, ?, ?, ?)`,
            [name, price, image_url || '', category || 'Main', description || '']
        );
        res.status(201).json({ id: result.lastID, name, price, image_url, category, description });
    } catch (err) {
        console.error('Error adding menu item:', err.message);
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'A menu item with this name already exists.' });
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Update an existing menu item
app.put('/api/menu/:id', async (req, res) => {
    const { name, price, image_url, category, description } = req.body;
    const { id } = req.params;

    if (!name || !price) {
        return res.status(400).json({ error: 'Name and price are required fields.' });
    }

    try {
        const item = await dbGet('SELECT * FROM menu WHERE id = ?', [id]);
        if (!item) {
            return res.status(404).json({ error: 'Menu item not found.' });
        }

        await dbRun(
            `UPDATE menu 
             SET name = ?, price = ?, image_url = ?, category = ?, description = ? 
             WHERE id = ?`,
            [name, price, image_url || '', category || 'Main', description || '', id]
        );
        res.json({ message: 'Menu item updated successfully.', id, name, price, image_url, category, description });
    } catch (err) {
        console.error('Error updating menu item:', err.message);
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'A menu item with this name already exists.' });
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Delete a menu item
app.delete('/api/menu/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const item = await dbGet('SELECT * FROM menu WHERE id = ?', [id]);
        if (!item) {
            return res.status(404).json({ error: 'Menu item not found.' });
        }

        await dbRun('DELETE FROM menu WHERE id = ?', [id]);
        res.json({ message: 'Menu item deleted successfully.', id });
    } catch (err) {
        console.error('Error deleting menu item:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});


// --- ORDERS API ENDPOINTS ---

// Get all orders (newest first)
app.get('/api/orders', async (req, res) => {
    try {
        const orders = await dbAll('SELECT * FROM orders ORDER BY created_at DESC');
        // Parse items back to objects for the client
        const parsedOrders = orders.map(order => ({
            ...order,
            items: JSON.parse(order.items)
        }));
        res.json(parsedOrders);
    } catch (err) {
        console.error('Error fetching orders:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Place a new order
app.post('/api/orders', async (req, res) => {
    const { customer_name, customer_phone, customer_address, items, total_price, payment_method, table_number } = req.body;

    if (!customer_name || !customer_phone || !customer_address || !items || !total_price) {
        return res.status(400).json({ error: 'Please provide customer_name, customer_phone, customer_address, items, and total_price.' });
    }

    try {
        const itemsStr = typeof items === 'string' ? items : JSON.stringify(items);
        const method = payment_method || 'Cash';
        const tblNum = table_number ? parseInt(table_number) : null;
        const result = await dbRun(
            `INSERT INTO orders (customer_name, customer_phone, customer_address, items, total_price, payment_method, table_number, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')`,
            [customer_name, customer_phone, customer_address, itemsStr, total_price, method, tblNum]
        );

        // If it's a Dine-In order, book the table
        if (tblNum) {
            await dbRun("UPDATE restaurant_tables SET status = 'Booked' WHERE id = ?", [tblNum]);
        }

        res.status(201).json({
            id: result.lastID,
            customer_name,
            customer_phone,
            customer_address,
            items: JSON.parse(itemsStr),
            total_price,
            payment_method: method,
            table_number: tblNum,
            status: 'Pending'
        });
    } catch (err) {
        console.error('Error creating order:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Update order status
app.put('/api/orders/:id/status', async (req, res) => {
    const { status } = req.body;
    const { id } = req.params;

    const validStatuses = ['Pending', 'Preparing', 'Completed', 'Cancelled'];
    if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    try {
        const order = await dbGet('SELECT * FROM orders WHERE id = ?', [id]);
        if (!order) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        await dbRun('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
        res.json({ message: 'Order status updated successfully.', id, status });
    } catch (err) {
        console.error('Error updating order status:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// --- TABLES MANAGEMENT API ---

// Get all tables
app.get('/api/tables', async (req, res) => {
    try {
        const tables = await dbAll('SELECT * FROM restaurant_tables ORDER BY id ASC');
        res.json(tables);
    } catch (err) {
        console.error('Error fetching tables:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Update table status
app.put('/api/tables/:id/status', async (req, res) => {
    const { status } = req.body;
    const { id } = req.params;

    const validStatuses = ['Available', 'Booked'];
    if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    try {
        const table = await dbGet('SELECT * FROM restaurant_tables WHERE id = ?', [id]);
        if (!table) {
            return res.status(404).json({ error: 'Table not found.' });
        }

        await dbRun('UPDATE restaurant_tables SET status = ? WHERE id = ?', [status, id]);
        res.json({ message: 'Table status updated successfully.', id, status });
    } catch (err) {
        console.error('Error updating table status:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// --- FEEDBACK API ENDPOINTS ---

// Get all customer feedback (newest first)
app.get('/api/feedback', async (req, res) => {
    try {
        const reviews = await dbAll('SELECT * FROM feedback ORDER BY created_at DESC');
        res.json(reviews);
    } catch (err) {
        console.error('Error fetching feedback:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Submit new customer feedback
app.post('/api/feedback', async (req, res) => {
    const { customer_name, customer_phone, rating, comments } = req.body;

    if (!customer_name || !customer_phone || !rating || !comments) {
        return res.status(400).json({ error: 'Please provide customer_name, customer_phone, rating, and comments.' });
    }

    const ratingVal = parseInt(rating);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
        return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }

    try {
        const result = await dbRun(
            `INSERT INTO feedback (customer_name, customer_phone, rating, comments) 
             VALUES (?, ?, ?, ?)`,
            [customer_name, customer_phone, ratingVal, comments]
        );
        res.status(201).json({
            id: result.lastID,
            customer_name,
            customer_phone,
            rating: ratingVal,
            comments,
            status: 'success'
        });
    } catch (err) {
        console.error('Error saving feedback:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});


// Catch-all route to serve standard index.html if routes aren't matched
app.get(/.*/, (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running successfully at http://localhost:${PORT}`);
});
