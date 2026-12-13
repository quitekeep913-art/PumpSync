const express = require('express');
const router = express.Router();
const pool = require('../db/db');
const authMiddleware = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/auditLogger');

// Create the station_pumps table automatically if it does not exist
pool
  .query(`
    CREATE TABLE IF NOT EXISTS station_pumps (
      id SERIAL PRIMARY KEY,
      pump_number VARCHAR(100) NOT NULL,
      fuel_type VARCHAR(50) NOT NULL,
      status VARCHAR(50) DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)
  .catch((err) => console.error('Error creating station_pumps table:', err));

function normalizeRole(role) {
  if (!role) return '';
  const cleaned = role.toString().trim().toLowerCase().replace(/\s+/g, '_');
  return cleaned === 'manager' ? 'fleet_manager' : cleaned;
}

function canModifyPumps(role) {
  return role === 'owner' || role === 'fleet_manager';
}

// Add a new pump (Read-only for Inspector, Attendant & Driver)
router.post('/add', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (!canModifyPumps(role)) {
      return res.status(403).json({ message: 'You do not have permission to add pumps' });
    }

    const { pumpNumber, fuelType } = req.body;
    const result = await pool.query(
      'INSERT INTO station_pumps (pump_number, fuel_type, status) VALUES ($1, $2, $3) RETURNING id AS "_id", pump_number AS "pumpNumber", fuel_type AS "fuelType", status',
      [pumpNumber, fuelType, 'Active']
    );

    const createdPump = result.rows[0];

    await logAudit({
      req,
      action: 'ADD_PUMP',
      entityType: 'station_pumps',
      entityId: createdPump._id,
      details: `Added Pump ${pumpNumber} (${fuelType}) with status Active`,
    });

    res.status(201).json(createdPump);
  } catch (error) {
    console.error('Error adding pump:', error);
    res.status(500).json({ message: 'Error adding pump' });
  }
});

// Get all pumps
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id AS "_id", pump_number AS "pumpNumber", fuel_type AS "fuelType", status FROM station_pumps ORDER BY id DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching pumps:', error);
    res.status(500).json({ message: 'Error fetching pumps' });
  }
});

// Toggle pump status (Active / Inactive) (Read-only for Inspector, Attendant & Driver)
router.put('/status/:id', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (!canModifyPumps(role)) {
      return res.status(403).json({ message: 'You do not have permission to update pump status' });
    }

    const { id } = req.params;
    const { status } = req.body;
    const result = await pool.query(
      'UPDATE station_pumps SET status = $1 WHERE id = $2 RETURNING id AS "_id", pump_number AS "pumpNumber", fuel_type AS "fuelType", status',
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Pump not found' });
    }

    const updatedPump = result.rows[0];

    await logAudit({
      req,
      action: 'UPDATE_PUMP_STATUS',
      entityType: 'station_pumps',
      entityId: id,
      details: `Pump ${updatedPump.pumpNumber} (#${id}) status changed to ${status}`,
    });

    res.json(updatedPump);
  } catch (error) {
    console.error('Error updating pump status:', error);
    res.status(500).json({ message: 'Error updating pump status' });
  }
});

// Delete a pump (Read-only for Inspector, Attendant & Driver)
router.delete('/delete/:id', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (!canModifyPumps(role)) {
      return res.status(403).json({ message: 'You do not have permission to delete pumps' });
    }

    const { id } = req.params;
    const deletedRes = await pool.query(
      'DELETE FROM station_pumps WHERE id = $1 RETURNING *',
      [id]
    );

    if (deletedRes.rows.length === 0) {
      return res.status(404).json({ message: 'Pump not found' });
    }

    const deletedPump = deletedRes.rows[0];

    await logAudit({
      req,
      action: 'DELETE_PUMP',
      entityType: 'station_pumps',
      entityId: id,
      details: `Deleted Pump ${deletedPump.pump_number} #${id} (${deletedPump.fuel_type})`,
    });

    res.json({ message: 'Pump deleted successfully' });
  } catch (error) {
    console.error('Error deleting pump:', error);
    res.status(500).json({ message: 'Error deleting pump' });
  }
});

module.exports = router;
