# Chute Light Color Alternation Logic - Implementation Complete ✅

## Overview
The system now implements **dynamic PTL (Pick-to-Light) color alternation** based on shipment scanning patterns to the same chute. When multiple different shipments are scanned to the same chute, the light color alternates between GREEN (odd counts) and ORANGE (even counts).

---

## Logic Explanation

### Color Pattern
```
Scan #1 (WBN-A to Chute-1) → GREEN ✓ (count: 1, 1 % 2 = odd)
Scan #2 (WBN-B to Chute-1) → ORANGE ✓ (count: 2, 2 % 2 = even)
Scan #3 (WBN-C to Chute-1) → GREEN ✓ (count: 3, 3 % 2 = odd)
Scan #4 (WBN-D to Chute-1) → ORANGE ✓ (count: 4, 4 % 2 = even)
Rescan (WBN-A to Chute-1) → GREEN ✓ (same as original, NO CHANGE)
```

### Key Rules
1. **Different WBN + Same Chute**: Color changes based on total scan count for that chute
2. **Same WBN + Same Chute**: Color stays the same (no change, no increment)
3. **Different Chute**: Independent tracking (each chute maintains its own count)

---

## Implementation Details

### 1. Backend: Shipment Service
**File**: `src/services/shipmentService.js` → `trackChuteScans()` function

**Logic Flow**:
```javascript
function trackChuteScans(wbn, chuteId):
  1. Check if (chute_id, wbn) exists in chute_scan_history
  2. If YES → return stored color/count (no change)
  3. If NO:
     a. Get total_scans from chute_totals for this chute
     b. Increment: total_scans += 1
     c. Calculate: light_color = (total_scans % 2 === 1) ? "green" : "orange"
     d. Store in chute_scan_history with new count and color
     e. Update chute_totals
     f. Return new color/count
```

**Database Tables**:
- `chute_scan_history`: Tracks (chute_id, wbn, scan_count, light_color)
- `chute_totals`: Tracks total_scans per chute_id

**API Response**:
```json
{
  "chute_id": "0001",
  "light_color": "green",
  "scan_count": 1,
  "is_first_scan": true
}
```

### 2. Backend: PTL Controller
**File**: `src/services/ptlController.js` → `activatePtlChute()` function

**Updates**:
- Now accepts `lightColor` parameter: "green" or "orange"
- Converts to AT500 hardware color codes:
  - `0x01` = GREEN (for odd counts)
  - `0x02` = ORANGE (for even counts)
- Sends correct color code to PTL hardware

**AT500 Command**:
```
0x1f (color configuration) + 0x00 (LED setting) + 0x01/0x02 (GREEN/ORANGE)
```

### 3. Backend: API Endpoint
**File**: `src/routes/shipmentRoutes.js` → `POST /api/ptl-activate`

**Updated to accept**:
```json
{
  "chuteId": "0001",
  "lightColor": "green"
}
```

**Returns**:
```json
{
  "success": true,
  "data": {
    "chuteId": "0001",
    "nodeNumber": 1,
    "awbCount": 5,
    "lightColor": "GREEN",
    "message": "PTL activated for chute 0001 on node 1 - 5 shipments - GREEN LED ON"
  }
}
```

### 4. Frontend: TestAWB Component
**File**: `delhivery-ui/src/components/TestAWB.jsx`

**Updates**:
- Extracts `light_color` from API response
- Passes it to PTL activation endpoint
- Displays actual color in status message:
  - "✅ PTL Activated: Chute 0001 → Node 1 | Shipments: 5 | GREEN LED ON"
  - "✅ PTL Activated: Chute 0001 → Node 1 | Shipments: 10 | ORANGE LED ON"

---

## Testing Results ✅

### Test 1: Color Alternation Pattern
```
Chute 0005 - 5 Scans:
  Scan 1: WBN-1 → GREEN (count: 1) ✅
  Scan 2: WBN-2 → ORANGE (count: 2) ✅
  Scan 3: WBN-3 → GREEN (count: 3) ✅
  Scan 4: WBN-4 → ORANGE (count: 4) ✅
  Scan 5: WBN-5 → GREEN (count: 5) ✅
```

### Test 2: Rescan Same WBN
```
Scan WBN-1 to Chute 0005 again:
  Expected: GREEN (same as original)
  Got: GREEN ✅
  Count: 1 (same, no increment) ✅
```

### Test 3: Multiple Chutes
```
Chute 0005: 🟢 🟠 🟢 🟠 🟢 (5 scans)
Chute 0009: 🟢 🟠 🟢 🟠 (4 scans)
✅ Each chute tracks independently
```

---

## Files Modified

1. **src/services/ptlController.js**
   - Added `getColorCode()` function
   - Updated `activatePtlChute()` to accept `lightColor` parameter
   - Dynamic color code calculation

2. **src/routes/shipmentRoutes.js**
   - Updated `/api/ptl-activate` endpoint
   - Accepts and passes `lightColor` parameter

3. **delhivery-ui/src/components/TestAWB.jsx**
   - Updated `handleScan()` to extract `light_color`
   - Updated `activatePtl()` to pass `lightColor` to backend
   - Dynamic status message with actual color

---

## How to Use

### Scanning Shipments
1. Go to TestAWB interface
2. Enter WBN and click "Scan WBN"
3. Observe PTL light status:
   - First scan of any chute → GREEN LED
   - Second scan of same chute → ORANGE LED
   - Third scan → GREEN LED (pattern repeats)

### Database Inspection
```bash
# Check scan history for a chute
SELECT wbn, scan_count, light_color 
FROM chute_scan_history 
WHERE chute_id = '0005' 
ORDER BY scan_count;

# Check total scans per chute
SELECT * FROM chute_totals;
```

---

## Summary

✅ **Color Alternation Logic**: Working correctly (GREEN → ORANGE → GREEN...)
✅ **Same WBN Handling**: No change (returns original color/count)
✅ **PTL Hardware Integration**: Dynamic color codes sent to AT500
✅ **Frontend Display**: Shows actual LED color in status
✅ **Database Tracking**: Accurate count and color storage

The system is ready for production use!
