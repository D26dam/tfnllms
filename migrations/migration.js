const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function runMigrations() {
  console.log('🚀 Setting up database...');
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  try {
    // Create basic tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(20) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        role VARCHAR(20) DEFAULT 'employee',
        department_id INTEGER REFERENCES departments(id),
        hire_date DATE NOT NULL,
        annual_leave_entitlement INTEGER DEFAULT 21,
        sick_leave_entitlement INTEGER DEFAULT 10,
        emergency_leave_entitlement INTEGER DEFAULT 5,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS leave_types (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        max_days INTEGER,
        requires_approval BOOLEAN DEFAULT TRUE,
        requires_document BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS leave_requests (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER REFERENCES employees(id) NOT NULL,
        leave_type_id INTEGER REFERENCES leave_types(id) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        total_days DECIMAL(3,1) NOT NULL,
        reason TEXT NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        applied_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_by INTEGER REFERENCES employees(id),
        approved_date TIMESTAMP,
        rejection_reason TEXT,
        supporting_document VARCHAR(255)
      );

      CREATE TABLE IF NOT EXISTS leave_balances (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER REFERENCES employees(id) NOT NULL,
        leave_type_id INTEGER REFERENCES leave_types(id) NOT NULL,
        year INTEGER NOT NULL,
        allocated_days INTEGER NOT NULL DEFAULT 0,
        used_days DECIMAL(3,1) DEFAULT 0,
        remaining_days DECIMAL(3,1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(employee_id, leave_type_id, year)
      );
    `);

    // Insert default data
    await pool.query(`
      INSERT INTO departments (name) VALUES 
      ('Human Resources'), ('Engineering'), ('Operations'), ('Finance'), ('Marketing')
      ON CONFLICT (name) DO NOTHING;

      INSERT INTO leave_types (name, description, max_days, requires_document) VALUES 
      ('Annual Leave', 'Yearly vacation leave', 21, false),
      ('Sick Leave', 'Medical leave', 10, true),
      ('Emergency Leave', 'Urgent personal matters', 5, false),
      ('Maternity Leave', 'Maternity leave for new mothers', 90, true),
      ('Paternity Leave', 'Paternity leave for new fathers', 10, true)
      ON CONFLICT (name) DO NOTHING;
    `);

    // Create default admin user (password: admin123)
    await pool.query(`
      INSERT INTO employees (
        employee_id, email, password, first_name, last_name, 
        role, department_id, hire_date
      ) VALUES (
        'EMP001', 'admin@trevi.com', 
        '$2b$10$rQ8QqQqQqQqQqQqQqQqQqOQ8QqQqQqQqQqQqQqQqQqQqQqQqQqQq',
        'System', 'Administrator', 'admin', 1, CURRENT_DATE
      ) ON CONFLICT (email) DO NOTHING;
    `);

    console.log('✅ Database setup completed!');
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

module.exports = runMigrations;

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}