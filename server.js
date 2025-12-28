//import express
const express = require('express');

//create our app
const app = express();

//set port number
const PORT = 3000;

//middleware- to understand json
app.use(express.json());

app.get('/', (req, res) => {
    res.send('Hello Everyone! i am excited to announce that My API is working');
});

//our database - in-memory array
let products = [
    { id: 1, name: "Laptop", price: 999.99 },
    { id: 2, name: "Mouse", price:25.50}
];

app.get('/api/products', (req, res) => {
    res.json({
        count: products.length,
        products: products
    });
});

let nextId = 3;  //for creating new products

app.post('/api/products', (req, res) => {
    console.log("Someone is trying to create a product");
    console.log("They sent this data:", req.body);

    const newProduct = req.body;

    newProduct.id = nextId;
    nextId = nextId + 1;

    products.push(newProduct);

    res.json({
        message: "Product created",
        product: newProduct
    });
});

//READ - get one product by ID
app.get('/api/products/:id', (req, res) => {

    //get id from the url
    const productId = parseInt(req.params.id);

    //find the product
    const product = products.find(p => p.id === productId);

    //check if found
    if (product) {
        res.json(product);

    } else{
        res.status(404).json({
            error : "Product not found"
        });
    }
});

//UPDATE - modify a product
app.put('/api/products/:id', (req, res) => {
    const productId = parseInt(req.params.id);
    const updateData = req.body;

    //find the product
    const productIndex = products.findIndex(p => p.id === productId);

    if (productIndex === -1) {
        return res.status(404).json({
            error: "Product not found"
        });
    }

    //update the product
    products[productIndex] = {
        ...products[productIndex], //keep existind data
        ...updateData,    //add new data
        id: productId    //make sure id does not change
    };

    res.json({
        message: "Product updated",
        product: products[productIndex]
    });
});

//DELETE- remove a product
app.delete('/api/products/:id', (req, res) => {
    const productId = parseInt(req.params.id);

    //check if product exists
    const productIndex = products.findIndex(p => p.id === productId);

    if(productIndex === -1) {
        return res.status(404).json({
            error: "Product not found"
        });
    }

    //remove from array
    const deletedProduct = products.splice(productIndex, 1);

    res.json({
        message: "Product deleted",
        product: deletedProduct[0]
    });
});

app.listen(PORT, () => {
    console.log('Server is running at http://localhost:${PORT}');
    console.log('Try visiting: http://localhost:3000/api/products');
});