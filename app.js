// app.js
const express = require('express');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
dotenv.config();

const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');

const app = express();
app.use(bodyParser.json());

app.use('/api/products', productsRouter);   // CRUD for products
app.use('/api/orders', ordersRouter);       // CRUD for orders

app.get('/', (req, res) => res.send('Emart API is running'));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server listening on port ${port}`));
