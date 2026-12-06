const express = require('express');
const router = express.Router();
const pool = require('../db/db');
const authMiddleware = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/auditLogger');

// Create the daily_sales table automatically if it does not exist
pool
  .query(`
    CREATE TABLE IF NOT EXISTS daily_sales (
      id SERIAL PRIMARY KEY,
      pump_number VARCHAR(100) NOT NULL,
      fuel_type VARCHAR(50) NOT NULL,
      liters_sold NUMERIC(10, 2) NOT NULL,
      price_per_liter NUMERIC(10, 2) NOT NULL,
      total_amount NUMERIC(12, 2) NOT NULL,
      created_by_user_id INTEGER,
      created_by_role VARCHAR(50),
      sale_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)
  .catch((err) => console.error('Error creating daily_sales table:', err));

// Ensure user tracking columns exist even on an older table
pool
  .query(`
    ALTER TABLE daily_sales
    ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER,
    ADD COLUMN IF NOT EXISTS created_by_role VARCHAR(50)
  `)
  .catch((err) => console.error('Error altering daily_sales table:', err));

function normalizeRole(role) {
  if (!role) return '';
  const cleaned = role.toString().trim().toLowerCase().replace(/\s+/g, '_');
  return cleaned === 'manager' ? 'fleet_manager' : cleaned;
}

// Get sales records (filtered for Attendant/Driver; full for Inspector/Owner/Fleet Manager)
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId;
    const role = normalizeRole(req.user?.role);

    let query = `
      SELECT
        id,
        pump_number AS "pumpNumber",
        fuel_type AS "fuelType",
        liters_sold AS "litersSold",
        price_per_liter AS "pricePerLiter",
        total_amount AS "totalAmount",
        created_by_user_id AS "createdByUserId",
        created_by_role AS "createdByRole",
        sale_date AS "saleDate"
      FROM daily_sales
    `;
    const params = [];

    if (role === 'attendant' || role === 'driver') {
      query += ' WHERE created_by_user_id = $1';
      params.push(userId);
    }

    query += ' ORDER BY id DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching sales:', error);
    res.status(500).json({ message: 'Error fetching sales' });
  }
});

// Add a new sale and deduct stock from fuel_inventory (Inspector & Driver cannot add)
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (role === 'inspector' || role === 'driver') {
      return res.status(403).json({ message: 'You do not have permission to add sales' });
    }

    const userId = req.user?.id || req.user?.userId || null;
    const { pumpNumber, fuelType, litersSold, pricePerLiter } = req.body;
    const totalAmount = Number(litersSold) * Number(pricePerLiter);

    const result = await pool.query(
      `INSERT INTO daily_sales (
        pump_number, fuel_type, liters_sold, price_per_liter, total_amount,
        created_by_user_id, created_by_role
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        pump_number AS "pumpNumber",
        fuel_type AS "fuelType",
        liters_sold AS "litersSold",
        price_per_liter AS "pricePerLiter",
        total_amount AS "totalAmount",
        created_by_user_id AS "createdByUserId",
        created_by_role AS "createdByRole",
        sale_date AS "saleDate"`,
      [pumpNumber, fuelType, litersSold, pricePerLiter, totalAmount, userId, role || null]
    );

    await pool.query(
      'UPDATE fuel_inventory SET current_stock = GREATEST(0, current_stock - $1), updated_at = CURRENT_TIMESTAMP WHERE fuel_type = $2',
      [litersSold, fuelType]
    );

    const createdSale = result.rows[0];

    await logAudit({
      req,
      action: 'ADD_SALE',
      entityType: 'daily_sales',
      entityId: createdSale.id,
      details: `Pump ${pumpNumber} | ${fuelType} | ${litersSold} L | Rs ${totalAmount}`,
    });

    res.status(201).json(createdSale);
  } catch (error) {
    console.error('Error adding sale:', error);
    res.status(500).json({ message: 'Error adding sale' });
  }
});

// Delete a sale record (Inspector & Driver cannot delete)
router.delete('/delete/:id', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (role === 'inspector' || role === 'driver') {
      return res.status(403).json({ message: 'You do not have permission to delete sales' });
    }

    const { id } = req.params;
    const deletedRes = await pool.query(
      'DELETE FROM daily_sales WHERE id = $1 RETURNING *',
      [id]
    );

    if (deletedRes.rows.length === 0) {
      return res.status(404).json({ message: 'Sale record not found' });
    }

    const deleted = deletedRes.rows[0];

    await logAudit({
      req,
      action: 'DELETE_SALE',
      entityType: 'daily_sales',
      entityId: id,
      details: `Deleted sale #${id} (Pump ${deleted.pump_number} | ${deleted.fuel_type} | ${deleted.liters_sold} L | Rs ${deleted.total_amount})`,
    });

    res.json({ message: 'Sale deleted successfully' });
  } catch (error) {
    console.error('Error deleting sale:', error);
    res.status(500).json({ message: 'Error deleting sale' });
  }
});

module.exports = router;