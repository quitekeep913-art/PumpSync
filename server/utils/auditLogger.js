const pool = require('../db/db');

// Create audit_logs table automatically if it does not exist
pool
  .query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      user_name VARCHAR(150),
      role VARCHAR(50),
      action VARCHAR(100) NOT NULL,
      entity_type VARCHAR(100) NOT NULL,
      entity_id VARCHAR(100),
      details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)
  .catch((err) => console.error('Error creating audit_logs table:', err));

async function logAudit({ req, action, entityType, entityId = null, details = '' }) {
  try {
    const userId = req?.user?.id || req?.user?.userId || null;
    const userName = req?.user?.name || req?.user?.email || 'System';
    const role = req?.user?.role || 'unknown';

    await pool.query(
      `INSERT INTO audit_logs (user_id, user_name, role, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, userName, role, action, entityType, entityId ? String(entityId) : null, details]
    );
  } catch (error) {
    console.error('Audit log insert failed:', error.message);
  }
}

module.exports = { logAudit };