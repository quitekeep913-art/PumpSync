const express = require('express');
const router = express.Router();
const pool = require('../db/db');
const authMiddleware = require('../middleware/authMiddleware');

function normalizeRole(role) {
  if (!role) return '';
  return role.toString().trim().toLowerCase().replace(/\s+/g, '_');
}

router.get('/all', authMiddleware, async (req, res) => {
  try {
    const role = normalizeRole(req.user?.role);
    if (role !== 'inspector' && role !== 'owner') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await pool.query(`
      SELECT
        id,
        user_id AS "userId",
        user_name AS "userName",
        role,
        action,
        entity_type AS "entityType",
        entity_id AS "entityId",
        details,
        created_at AS "createdAt"
      FROM audit_logs
      ORDER BY id DESC
      LIMIT 100
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ message: 'Error fetching audit logs' });
  }
});

module.exports = router;
