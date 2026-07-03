-- Table to track scan counts and colors per chute
CREATE TABLE IF NOT EXISTS chute_scan_history (
  id SERIAL PRIMARY KEY,
  chute_id VARCHAR(10) NOT NULL,
  ptl_id VARCHAR(10) NOT NULL,
  station_id VARCHAR(50) NULL,
  wbn VARCHAR(50) NOT NULL,
  scan_count INTEGER NOT NULL DEFAULT 0,
  light_color VARCHAR(20) DEFAULT 'green',
  is_first_scan BOOLEAN DEFAULT TRUE,
  scanned_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(ptl_id, wbn)
);

-- Table to track total scans per chute
CREATE TABLE IF NOT EXISTS chute_totals (
  chute_id VARCHAR(10) PRIMARY KEY,
  total_scans INTEGER DEFAULT 0,
  last_updated TIMESTAMP DEFAULT NOW()
);

-- Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_chute_scan_history_chute_id ON chute_scan_history(chute_id);
CREATE INDEX IF NOT EXISTS idx_chute_scan_history_ptl_id ON chute_scan_history(ptl_id);
CREATE INDEX IF NOT EXISTS idx_chute_scan_history_wbn ON chute_scan_history(wbn);
