const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 5000;
const pool = require('./db/db');

// Middleware
app.use(cors());
app.use(express.json());

// Basic test route
app.get('/', (req, res) => {
    res.send('PumpSync Backend is running!');
});

// API Routes
app.use('/auth', require('./routes/auth'));
app.use('/api/pumps', require('./routes/pump'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/fleet', require('./routes/fleet'));
app.use('/api/fuel-entry', require('./routes/fuelEntry'));
app.use('/api/reconciliation', require('./routes/reconciliation'));
app.use('/api/audit', require('./routes/audit'));

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});