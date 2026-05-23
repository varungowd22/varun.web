const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'resto.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to the SQLite database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

// Helper functions using Promises for clean async/await syntax in routes
function dbRun(query, params = []) {
    return new Promise((resolve, reject) => {
        db.run(query, params, function (err) {
            if (err) reject(err);
            else resolve(this); // returns 'this' containing lastID and changes
        });
    });
}

function dbAll(query, params = []) {
    return new Promise((resolve, reject) => {
        db.all(query, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function dbGet(query, params = []) {
    return new Promise((resolve, reject) => {
        db.get(query, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function initDb() {
    db.serialize(() => {
        // Create menu table
        db.run(`
            CREATE TABLE IF NOT EXISTS menu (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                price REAL NOT NULL,
                image_url TEXT,
                category TEXT DEFAULT 'Main',
                description TEXT
            )
        `);

        // Create orders table
        db.run(`
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                customer_phone TEXT NOT NULL,
                customer_address TEXT NOT NULL,
                items TEXT NOT NULL, -- JSON string
                total_price REAL NOT NULL,
                payment_method TEXT DEFAULT 'Cash',
                table_number INTEGER DEFAULT NULL,
                status TEXT DEFAULT 'Pending',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create restaurant_tables table
        db.run(`
            CREATE TABLE IF NOT EXISTS restaurant_tables (
                id INTEGER PRIMARY KEY,
                capacity INTEGER NOT NULL,
                status TEXT DEFAULT 'Available'
            )
        `, (err) => {
            if (err) {
                console.error('Error creating tables table:', err.message);
            } else {
                // Database category migrations for iteration 9
                db.run("UPDATE menu SET category = 'Soft Drink' WHERE name IN ('Coke', 'Fresh Lime Soda')");
                db.run("UPDATE menu SET category = 'Cool Drink' WHERE name IN ('Mango Lassi', 'Cold Coffee with Ice Cream')");

                seedTables();
                seedDatabase();
                
                // Create feedback table
                db.run(`
                    CREATE TABLE IF NOT EXISTS feedback (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        customer_name TEXT NOT NULL,
                        customer_phone TEXT NOT NULL,
                        rating INTEGER NOT NULL,
                        comments TEXT NOT NULL,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `, (err2) => {
                    if (err2) {
                        console.error('Error creating feedback table:', err2.message);
                    } else {
                        seedFeedback();
                    }
                });
            }
        });
    });
}

const defaultItems = [
    {
        name: 'Pizza',
        price: 299,
        image_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Classic cheese and tomato pizza topped with rich herbs.'
    },
    {
        name: 'Burger',
        price: 199,
        image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Juicy, flame-grilled patty with fresh lettuce, tomatoes, and dynamic sauce.'
    },
    {
        name: 'French Fries',
        price: 149,
        image_url: 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?q=80&w=1200&auto=format&fit=crop',
        category: 'Side',
        description: 'Golden, crispy potatoes sprinkled with sea salt.'
    },
    {
        name: 'Coke',
        price: 99,
        image_url: 'https://images.unsplash.com/photo-1581636625402-29b2a704ef13?q=80&w=1200&auto=format&fit=crop',
        category: 'Soft Drink',
        description: 'Chilled refreshing Coca-Cola.'
    },
    {
        name: 'Ice Cream',
        price: 129,
        image_url: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?q=80&w=1200&auto=format&fit=crop',
        category: 'Dessert',
        description: 'Creamy vanilla ice cream scoop with rich chocolate syrup.'
    },
    {
        name: 'Cup Cake',
        price: 99,
        image_url: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?q=80&w=1200&auto=format&fit=crop',
        category: 'Dessert',
        description: 'Fluffy, sweet baked miniature cake topped with rich vanilla frosting and colorful sprinkles.'
    },
    {
        name: 'Choco Lava Cake',
        price: 149,
        image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?q=80&w=1200&auto=format&fit=crop',
        category: 'Dessert',
        description: 'Decadent chocolate cake with a warm, gooey, molten liquid chocolate center.'
    },
    {
        name: 'Chocolate Fudge Brownie',
        price: 169,
        image_url: 'https://images.unsplash.com/photo-1606312619070-d48b4c652a52?q=80&w=1200&auto=format&fit=crop',
        category: 'Dessert',
        description: 'Rich, dense, and ultra-fudgy chocolate brownie served warm with rich chocolate syrup drizzle.'
    },
    {
        name: 'Biryani',
        price: 349,
        image_url: 'biryani_custom.jpg',
        category: 'Main',
        description: 'Luxury clay-oven baked chicken biryani cooked in authentic spices.'
    },
    {
        name: 'Kebab',
        price: 279,
        image_url: 'kebab_custom.jpg',
        category: 'Main',
        description: 'Skewered grilled tandoori seekh kebabs, charred to perfection.'
    },
    {
        name: 'Chilli Chicken',
        price: 259,
        image_url: 'chilli_chicken.jpg',
        category: 'Main',
        description: 'Juicy batter-fried chicken chunks tossed in a rich, savory, and spicy chilli-garlic glaze.'
    },
    {
        name: 'Butter Chicken',
        price: 329,
        image_url: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Tender chicken pieces cooked in a rich, creamy, and mildly spiced butter gravy.'
    },
    {
        name: 'Mutton Rogan Josh',
        price: 449,
        image_url: 'mutton_custom.jpg',
        category: 'Main',
        description: 'Traditional slow-cooked tender lamb shank curry simmered in rich spices and red gravy.'
    },
    {
        name: 'Fish Tikka',
        price: 299,
        image_url: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Succulent chunks of fish marinated in aromatic tikka spices and charcoal grilled.'
    },
    {
        name: 'Chicken Shawarma',
        price: 179,
        image_url: 'https://images.unsplash.com/photo-1644704170910-a0cdf183649b?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Freshly sliced spit-roasted spiced chicken wrapped in warm pita bread with garlic sauce.'
    },
    {
        name: 'Prawn Masala',
        price: 399,
        image_url: 'prawn_masala.png',
        category: 'Main',
        description: 'Fresh ocean prawns sautéed in a thick, rich deep-red tomato and onion gravy.'
    },
    {
        name: 'Lobster Thermidor',
        price: 799,
        image_url: 'https://images.unsplash.com/photo-1553618551-fba689030290?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Luxury lobster meat cooked in a rich, creamy cheese sauce, served baked in its shell.'
    },
    {
        name: 'Garlic Butter Crab',
        price: 599,
        image_url: 'https://images.unsplash.com/photo-1551248429-40975aa4de74?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Freshly caught mud crabs stir-fried in a rich, velvety garlic-infused butter glaze.'
    },
    {
        name: 'Paneer Butter Masala',
        price: 249,
        image_url: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Soft cottage cheese cubes simmered in a smooth, rich, and creamy butter tomato gravy.'
    },
    {
        name: 'Garlic Naan',
        price: 79,
        image_url: 'garlic_naan.png',
        category: 'Side',
        description: 'Traditional clay oven-baked soft flatbread infused with fresh garlic and melted butter.'
    },
    {
        name: 'Tandoori Pomfret',
        price: 499,
        image_url: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?q=80&w=1200&auto=format&fit=crop',
        category: 'Main',
        description: 'Whole fresh Pomfret fish marinated in tandoori spices and charcoal baked in clay oven.'
    },
    {
        name: 'Golden Fried Calamari',
        price: 329,
        image_url: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?q=80&w=1200&auto=format&fit=crop',
        category: 'Side',
        description: 'Tender squid rings batter-fried to golden crispness, served with spicy garlic dip.'
    },
    {
        name: 'Fresh Lime Soda',
        price: 119,
        image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?q=80&w=1200&auto=format&fit=crop',
        category: 'Soft Drink',
        description: 'Refreshing chilled soda water tossed with fresh key lime juice, sugar, and salt.'
    },
    {
        name: 'Mango Lassi',
        price: 149,
        image_url: 'https://images.unsplash.com/photo-1541658016709-82535e94bc69?q=80&w=1200&auto=format&fit=crop',
        category: 'Cool Drink',
        description: 'Traditional sweet and rich mango-yogurt smoothie infused with cardamoms.'
    },
    {
        name: 'Cold Coffee with Ice Cream',
        price: 169,
        image_url: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?q=80&w=1200&auto=format&fit=crop',
        category: 'Cool Drink',
        description: 'Chilled robust milk coffee topped with a premium scoop of vanilla ice cream.'
    },
    {
        name: 'Sprite',
        price: 99,
        image_url: 'sprite.png',
        category: 'Soft Drink',
        description: 'Chilled crisp lemon-lime flavored sparkling soft drink.'
    },
    {
        name: 'Fanta',
        price: 99,
        image_url: 'https://images.unsplash.com/photo-1624552184280-9e9631bbeee9?q=80&w=1200&auto=format&fit=crop',
        category: 'Soft Drink',
        description: 'Chilled sweet orange flavored sparkling bubbly soft drink.'
    },
    {
        name: 'Badam Milk',
        price: 129,
        image_url: 'https://images.unsplash.com/photo-1541658016709-82535e94bc69?q=80&w=1200&auto=format&fit=crop',
        category: 'Cool Drink',
        description: 'Traditional cooling milk enriched with crushed almonds, saffron, and cardamoms.'
    },
    {
        name: 'Rose Milk',
        price: 119,
        image_url: 'https://images.unsplash.com/photo-1541658016709-82535e94bc69?q=80&w=1200&auto=format&fit=crop',
        category: 'Cool Drink',
        description: 'Chilled rose-infused sweetened pink milk, extremely cooling and refreshing.'
    },
    {
        name: 'Fresh Orange Juice',
        price: 139,
        image_url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?q=80&w=1200&auto=format&fit=crop',
        category: 'Fresh Juice',
        description: '100% freshly squeezed juice from select sweet oranges, served cold with ice.'
    },
    {
        name: 'Watermelon Juice',
        price: 119,
        image_url: 'watermelon_juice.png',
        category: 'Fresh Juice',
        description: 'Freshly pressed sweet red watermelon juice served ice-cold.'
    },
    {
        name: 'Pineapple Juice',
        price: 129,
        image_url: 'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?q=80&w=1200&auto=format&fit=crop',
        category: 'Fresh Juice',
        description: 'Freshly squeezed tropical pineapple juice with a hint of mint.'
    },
    {
        name: 'Mega Non-Veg Feast Combo',
        price: 699,
        image_url: 'biryani_custom.jpg',
        category: 'Combo',
        description: 'Includes 1 Chicken Biryani + 1 Butter Chicken + 1 Seekh Kebab + 1 Coke. (Save ₹200!)'
    },
    {
        name: 'Seafood Splendor Combo',
        price: 1099,
        image_url: 'prawn_masala.png',
        category: 'Combo',
        description: 'Includes 1 Lobster Thermidor + 1 Garlic Butter Crab + 1 Prawn Masala + 1 Calamari. (Save ₹350!)'
    },
    {
        name: 'Veggie Delight Combo',
        price: 399,
        image_url: 'garlic_naan.png',
        category: 'Combo',
        description: 'Includes 1 Paneer Butter Masala + 2 Garlic Naan + 1 Fresh Lime Soda. (Save ₹100!)'
    }
];

function seedDatabase() {
    console.log('Seeding/checking default menu items in database...');
    const insertStmt = db.prepare(`
        INSERT OR IGNORE INTO menu (name, price, image_url, category, description)
        VALUES (?, ?, ?, ?, ?)
    `);
    defaultItems.forEach(item => {
        insertStmt.run(item.name, item.price, item.image_url, item.category, item.description, (err) => {
            if (err) {
                console.error(`Failed to seed ${item.name}:`, err.message);
            }
        });
    });
    insertStmt.finalize(() => {
        console.log('Default menu items check/seeding complete.');
    });
}

function seedTables() {
    db.get("SELECT COUNT(*) AS count FROM restaurant_tables", [], (err, row) => {
        if (err) {
            console.error('Error counting tables:', err.message);
            return;
        }
        if (row && row.count === 0) {
            console.log('Seeding default restaurant tables (Tables 1-8)...');
            const insertStmt = db.prepare(`
                INSERT INTO restaurant_tables (id, capacity, status)
                VALUES (?, ?, 'Available')
            `);
            const capacities = [2, 4, 4, 2, 6, 4, 6, 2];
            for (let i = 1; i <= 8; i++) {
                insertStmt.run(i, capacities[i - 1]);
            }
            insertStmt.finalize(() => {
                console.log('Restaurant tables successfully seeded.');
            });
        }
    });
}

function seedFeedback() {
    db.get("SELECT COUNT(*) AS count FROM feedback", [], (err, row) => {
        if (err) {
            console.error('Error counting feedback:', err.message);
            return;
        }
        if (row && row.count === 0) {
            console.log('Seeding initial warm customer reviews...');
            const insertStmt = db.prepare(`
                INSERT INTO feedback (customer_name, customer_phone, rating, comments)
                VALUES (?, ?, ?, ?)
            `);
            const defaultFeedback = [
                { name: 'Karthik Kumar', phone: '9845123456', rating: 5, comments: 'The Biryani is absolutely stellar! Tastes incredibly authentic and delivery was blazing fast. 10/10 recommended!' },
                { name: 'Priya Sharma', phone: '8618223344', rating: 4, comments: 'Loved the Garlic Naan and Butter Chicken. Food was served nice and piping hot. Will definitely order again.' },
                { name: 'Sandeep V', phone: '9353998877', rating: 5, comments: 'VARUNAVI never disappoints! The sea food is fresh, prawns are succulent, and ordering via WhatsApp is very convenient.' }
            ];
            defaultFeedback.forEach(f => {
                insertStmt.run(f.name, f.phone, f.rating, f.comments);
            });
            insertStmt.finalize(() => {
                console.log('Default customer reviews successfully seeded.');
            });
        }
    });
}

module.exports = {
    db,
    dbRun,
    dbAll,
    dbGet
};
