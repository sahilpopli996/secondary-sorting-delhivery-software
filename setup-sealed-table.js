const pool = require('./src/config/db');

async function setupSealedTable() {
  try {
    console.log('⏳ Creating sealed_bags table...');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS sealed_bags (
        id SERIAL PRIMARY KEY,
        ptl_id VARCHAR(50) NOT NULL,
        bag_code VARCHAR(50) NOT NULL,
        seal_number VARCHAR(100) NOT NULL,
        destination VARCHAR(200) NULL,
        operator VARCHAR(100) NULL,
        first_drop TIMESTAMP NULL,
        sealed_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        awb_count INTEGER NOT NULL DEFAULT 0,
        awb_list TEXT[] NULL,
        created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_sealed_bags_sealed_at ON sealed_bags (sealed_at DESC);
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS sealed_awb (
        id SERIAL PRIMARY KEY,
        wbn VARCHAR(100) NOT NULL,
        chute_id VARCHAR(50) NULL,
        bag_code VARCHAR(50) NULL,
        seal_time TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_sealed_awb_seal_time ON sealed_awb (seal_time DESC);
      CREATE INDEX IF NOT EXISTS idx_sealed_awb_wbn ON sealed_awb (wbn);
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION sealed_bags_set_updated_at()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        NEW.updated_at := NOW();
        RETURN NEW;
      END;
      $$;
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_sealed_bags_updated_at ON sealed_bags;
      CREATE TRIGGER trg_sealed_bags_updated_at
      BEFORE INSERT OR UPDATE ON sealed_bags
      FOR EACH ROW EXECUTE FUNCTION sealed_bags_set_updated_at();
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION sealed_awb_set_updated_at()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        NEW.updated_at := NOW();
        RETURN NEW;
      END;
      $$;
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_sealed_awb_updated_at ON sealed_awb;
      CREATE TRIGGER trg_sealed_awb_updated_at
      BEFORE INSERT OR UPDATE ON sealed_awb
      FOR EACH ROW EXECUTE FUNCTION sealed_awb_set_updated_at();
    `);

    console.log('✅ sealed_bags table created successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to create sealed_bags table:', error.message);
    process.exit(1);
  }
}

setupSealedTable();
