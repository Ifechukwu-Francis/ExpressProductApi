// Load environment variables FIRST
require('dotenv').config();

//import express
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

//create our app
const app = express();

//set port number
const PORT = 3000;

//middleware- to understand json
app.use(express.json());

// ================================
// AUTHENTICATION MIDDLEWARE
// ================================

// 1. Token Verification Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer TOKEN"
    
    if (!token) {
        return res.status(401).json({ error: "Access token required" });
    }
    
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: "Invalid or expired token" });
        }
        req.user = user;
        next();
    });
};

// 2. Role-Based Authorization Middleware
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: "User not authenticated" });
        }
        
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ 
                error: "Access denied. Insufficient permissions." 
            });
        }
        
        next();
    };
};


app.get('/', (req, res) => {
    res.send('Hello Everyone! i am excited to announce that My API is working');
});

//our database - in-memory array
let products = [
    { id: 1, name: "Laptop", price: 999.99 },
    { id: 2, name: "Mouse", price:25.50}
];

// ================================
// USER DATABASE (In-Memory)
// ================================

let users = [
    // Initial admin user - password will be hashed on startup
    {
        id: 1,
        email: "igbokwefrancis123@gmail.com",
        password: "", // Will be hashed
        role: "admin",
        name: "System Administrator"
    }
];

// Counter for user IDs
let nextUserId = 2;

// Hash the admin password on startup
const hashAdminPassword = async () => {
    try {
        const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
        users[0].password = hashedPassword;
        console.log("✅ Admin user password hashed successfully");
    } catch (error) {
        console.error("❌ Error hashing admin password:", error);
    }
};

// Call this function when server starts
hashAdminPassword();

// ================================
// PROTECTED PRODUCT ROUTES
// ================================

// ROUTE 1: GET ALL PRODUCTS (Public - no auth required)
app.get('/api/products', (req, res) => {
    res.json({
        count: products.length,
        products: products
    });
});

// ROUTE 2: GET ONE PRODUCT (Public - no auth required)
app.get('/api/products/:id', (req, res) => {
    const productId = parseInt(req.params.id);
    const product = products.find(p => p.id === productId);
    
    if (!product) {
        return res.status(404).json({
            error: "Product not found"
        });
    }
    
    res.json(product);
});

// ROUTE 3: CREATE PRODUCT (Protected - requires authentication & admin role)
app.post('/api/products', authenticateToken, authorizeRoles('admin'), (req, res) => {
    const { name, price } = req.body;
    
    if (!name || !price) {
        return res.status(400).json({
            error: "Name and price are required"
        });
    }
    
    const newProduct = {
        id: nextId++,
        name,
        price,
        createdBy: req.user.id, // Track who created this
        createdAt: new Date().toISOString()
    };
    
    products.push(newProduct);
    
    res.status(201).json({
        message: "Product created successfully",
        product: newProduct
    });
});

// ROUTE 4: UPDATE PRODUCT (Protected - requires authentication & admin role)
app.put('/api/products/:id', authenticateToken, authorizeRoles('admin'), (req, res) => {
    const productId = parseInt(req.params.id);
    const productIndex = products.findIndex(p => p.id === productId);
    
    if (productIndex === -1) {
        return res.status(404).json({
            error: "Product not found"
        });
    }
    
    products[productIndex] = {
        ...products[productIndex],
        ...req.body,
        id: productId,
        updatedBy: req.user.id, // Track who updated this
        updatedAt: new Date().toISOString()
    };
    
    res.json({
        message: "Product updated",
        product: products[productIndex]
    });
});

// ROUTE 5: DELETE PRODUCT (Protected - requires authentication & admin role)
app.delete('/api/products/:id', authenticateToken, authorizeRoles('admin'), (req, res) => {
    const productId = parseInt(req.params.id);
    const productIndex = products.findIndex(p => p.id === productId);
    
    if (productIndex === -1) {
        return res.status(404).json({
            error: "Product not found"
        });
    }
    
    const deletedProduct = products.splice(productIndex, 1)[0];
    
    res.json({
        message: "Product deleted",
        product: deletedProduct
    });
});


// ================================
// AUTHENTICATION ROUTES
// ================================

// 1. REGISTER (Create new user)
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password, role = 'user' } = req.body;
        
        // Validation
        if (!name || !email || !password) {
            return res.status(400).json({
                error: "Name, email, and password are required"
            });
        }
        
        // Check if user already exists
        const existingUser = users.find(u => u.email === email);
        if (existingUser) {
            return res.status(409).json({
                error: "User with this email already exists"
            });
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Create new user
        const newUser = {
            id: nextUserId++,
            name,
            email,
            password: hashedPassword,
            role: role === 'admin' ? 'user' : role, // Prevent admin self-registration
            createdAt: new Date().toISOString()
        };
        
        // Add to database
        users.push(newUser);
        
        // Create JWT token
        const token = jwt.sign(
            { id: newUser.id, email: newUser.email, role: newUser.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN }
        );
        
        // Return response (don't send password)
        const userResponse = { ...newUser };
        delete userResponse.password;
        
        res.status(201).json({
            message: "User registered successfully",
            user: userResponse,
            token
        });
        
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// 2. LOGIN
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Validation
        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required"
            });
        }
        
        // Find user
        const user = users.find(u => u.email === email);
        if (!user) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }
        
        // Check password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }
        
        // Create JWT token
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN }
        );
        
        // Return response (don't send password)
        const userResponse = { ...user };
        delete userResponse.password;
        
        res.json({
            message: "Login successful",
            user: userResponse,
            token
        });
        
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// 3. GET CURRENT USER PROFILE
app.get('/api/auth/me', authenticateToken, (req, res) => {
    const user = users.find(u => u.id === req.user.id);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    
    const userResponse = { ...user };
    delete userResponse.password;
    
    res.json(userResponse);
});


app.listen(PORT, () => {
    console.log('========================================');
    console.log('✅ Secure Product API Server Started!');
    console.log(`📍 Local: http://localhost:${PORT}`);
    console.log('========================================');
    console.log('\n🔐 AUTHENTICATION ENDPOINTS:');
    console.log('POST   /api/auth/register - Register new user');
    console.log('POST   /api/auth/login    - Login user');
    console.log('GET    /api/auth/me       - Get current user (requires token)');
    console.log('\n🛒 PRODUCT ENDPOINTS:');
    console.log('GET    /api/products      - Get all products (Public)');
    console.log('GET    /api/products/:id  - Get one product (Public)');
    console.log('POST   /api/products      - Create product (Admin only)');
    console.log('PUT    /api/products/:id  - Update product (Admin only)');
    console.log('DELETE /api/products/:id  - Delete product (Admin only)');
    console.log('\n🔑 DEFAULT ADMIN CREDENTIALS:');
    console.log(`Email: ${process.env.ADMIN_EMAIL}`);
    console.log(`Password: ${process.env.ADMIN_PASSWORD}`);
    console.log('========================================');
    console.log('\n💡 TIP: Use Postman to test authentication first!');
    console.log('========================================');
});