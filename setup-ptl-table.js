const pool = require("./src/config/db");

async function setupPtlTable() {
  try {
    console.log("⏳ Creating ptl_ids table and shipment triggers...");

    await pool.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'ptl_ids' AND column_name = 'bag_code'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'ptl_ids' AND column_name = 'chute_id'
        ) THEN
          ALTER TABLE ptl_ids RENAME COLUMN bag_code TO chute_id;
        END IF;
      END $$;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ptl_ids (
        ptl_id VARCHAR(50) PRIMARY KEY,
        chute_id VARCHAR(50) NOT NULL,
        awb_count INTEGER NOT NULL DEFAULT 0,
        station_id VARCHAR(50) NULL,
        first_drop TIMESTAMP WITHOUT TIME ZONE NULL,
        sealed_at TIMESTAMP WITHOUT TIME ZONE NULL,
        seal_number VARCHAR(100) NULL,
        destination VARCHAR(100) NULL,
        awb_list TEXT[] NULL,
        created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_ptl_ids_set_bag_code ON ptl_ids;
      DROP FUNCTION IF EXISTS ptl_ids_set_bag_code();
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION ptl_ids_set_chute_id()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        NEW.chute_id := COALESCE(TRIM(NEW.chute_id), COALESCE(TRIM(NEW.ptl_id), ''));
        NEW.updated_at := NOW();
        RETURN NEW;
      END;
      $$;
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_ptl_ids_set_chute_id ON ptl_ids;
      CREATE TRIGGER trg_ptl_ids_set_chute_id
      BEFORE INSERT OR UPDATE ON ptl_ids
      FOR EACH ROW EXECUTE FUNCTION ptl_ids_set_chute_id();
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION refresh_ptl_awb_count_for(ptl_value VARCHAR)
      RETURNS VOID LANGUAGE plpgsql AS $$
      BEGIN
        IF ptl_value IS NULL OR TRIM(ptl_value) = '' THEN
          RETURN;
        END IF;

        INSERT INTO ptl_ids (ptl_id, chute_id, awb_count, first_drop, destination, awb_list)
        VALUES (
          TRIM(ptl_value),
          TRIM(ptl_value),
          COALESCE((SELECT COUNT(*) FROM shipments WHERE chute_id = TRIM(ptl_value)), 0),
          (SELECT MIN(created_at) FROM shipments WHERE chute_id = TRIM(ptl_value)),
          (SELECT ndc_code FROM setup_sortplan WHERE chute_id = TRIM(ptl_value) LIMIT 1),
          (SELECT ARRAY_AGG(wbn) FROM shipments WHERE chute_id = TRIM(ptl_value) AND wbn IS NOT NULL)
        )
        ON CONFLICT (ptl_id) DO UPDATE
          SET awb_count = COALESCE((SELECT COUNT(*) FROM shipments WHERE chute_id = TRIM(ptl_value)), 0),
              first_drop = (SELECT MIN(created_at) FROM shipments WHERE chute_id = TRIM(ptl_value)),
              destination = (SELECT ndc_code FROM setup_sortplan WHERE chute_id = TRIM(ptl_value) LIMIT 1),
              awb_list = (SELECT ARRAY_AGG(wbn) FROM shipments WHERE chute_id = TRIM(ptl_value) AND wbn IS NOT NULL),
              updated_at = NOW();
      END;
      $$;
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION trg_update_ptl_ids_awb_count()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      DECLARE
        old_value VARCHAR;
        new_value VARCHAR;
      BEGIN
        IF (TG_OP = 'INSERT') THEN
          new_value := TRIM(NEW.chute_id);
          PERFORM refresh_ptl_awb_count_for(new_value);
          RETURN NEW;
        ELSIF (TG_OP = 'UPDATE') THEN
          old_value := TRIM(OLD.chute_id);
          new_value := TRIM(NEW.chute_id);
          IF old_value IS DISTINCT FROM new_value THEN
            PERFORM refresh_ptl_awb_count_for(old_value);
            PERFORM refresh_ptl_awb_count_for(new_value);
          END IF;
          RETURN NEW;
        ELSIF (TG_OP = 'DELETE') THEN
          old_value := TRIM(OLD.chute_id);
          PERFORM refresh_ptl_awb_count_for(old_value);
          RETURN OLD;
        END IF;
        RETURN NULL;
      END;
      $$;
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_shipments_ptl_count ON shipments;
      CREATE TRIGGER trg_shipments_ptl_count
      AFTER INSERT OR UPDATE OR DELETE ON shipments
      FOR EACH ROW EXECUTE FUNCTION trg_update_ptl_ids_awb_count();
    `);

    await pool.query(`
      CREATE OR REPLACE FUNCTION trg_shipments_stamp_sorted()
      RETURNS TRIGGER LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
          IF NEW.chute_id IS NOT NULL AND TRIM(NEW.chute_id) <> '' THEN
            NEW.sorted := TRUE;
            IF NEW.sorted_at IS NULL THEN
              NEW.sorted_at := NOW();
            END IF;
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$;
    `);

    await pool.query(`
      DROP TRIGGER IF EXISTS trg_shipments_stamp_sorted ON shipments;
      CREATE TRIGGER trg_shipments_stamp_sorted
      BEFORE INSERT OR UPDATE ON shipments
      FOR EACH ROW EXECUTE FUNCTION trg_shipments_stamp_sorted();
    `);

    await pool.query(`
      TRUNCATE TABLE ptl_ids RESTART IDENTITY;
    `);

    await pool.query(`
      WITH ranked_plan AS (
        SELECT
          ptl_id,
          chute_id,
          station_id,
          ROW_NUMBER() OVER (PARTITION BY ptl_id ORDER BY id) AS rn
        FROM setup_ptl_plan
        WHERE ptl_id IS NOT NULL
          AND TRIM(ptl_id) <> ''
      )
      INSERT INTO ptl_ids (ptl_id, chute_id, awb_count, station_id, first_drop, destination, awb_list)
      SELECT
        rp.ptl_id,
        TRIM(rp.chute_id) AS chute_id,
        COALESCE((SELECT COUNT(*) FROM shipments WHERE chute_id = TRIM(rp.chute_id)), 0) AS awb_count,
        rp.station_id,
        (SELECT MIN(created_at) FROM shipments WHERE chute_id = TRIM(rp.chute_id)) AS first_drop,
        (SELECT ndc_code FROM setup_sortplan WHERE chute_id = TRIM(rp.chute_id) LIMIT 1) AS destination,
        (SELECT ARRAY_AGG(wbn) FROM shipments WHERE chute_id = TRIM(rp.chute_id) AND wbn IS NOT NULL) AS awb_list
      FROM ranked_plan rp
      WHERE rp.rn = 1
      ON CONFLICT (ptl_id) DO UPDATE
        SET chute_id = EXCLUDED.chute_id,
            awb_count = EXCLUDED.awb_count,
            station_id = EXCLUDED.station_id,
            first_drop = EXCLUDED.first_drop,
            destination = EXCLUDED.destination,
            awb_list = EXCLUDED.awb_list,
            updated_at = NOW();
    `);

    console.log("✅ ptl_ids table and triggers created successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Failed to create ptl_ids table or triggers:", error.message);
    process.exit(1);
  }
}

setupPtlTable();