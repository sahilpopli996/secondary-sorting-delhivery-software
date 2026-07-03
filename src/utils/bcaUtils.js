/**
 * BCA (Bag Closing Event) Utility Functions
 */

/**
 * Convert current time to HHMM format
 */
const getCurrentTimeHHMM = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
};

/**
 * Check if current time matches any cutoff time
 * @param {string} cutoffTimesString - Format: "0030;0130;0730;1330;1830"
 * @returns {boolean}
 */
const isCurrentTimeInCutoffWindow = (cutoffTimesString) => {
  if (!cutoffTimesString) return false;

  const currentTimeHHMM = getCurrentTimeHHMM();
  const times = cutoffTimesString.split(';').map(t => t.trim());
  
  console.log(`[BCA] Current time: ${currentTimeHHMM}, Cutoff times: ${times.join(', ')}`);
  
  return times.includes(currentTimeHHMM);
};

/**
 * Check if within 1-minute window of cutoff time
 * (To handle timing precision issues)
 */
const isNearCutoffTime = (cutoffTimesString) => {
  if (!cutoffTimesString) return false;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const times = cutoffTimesString.split(';').map(t => t.trim());

  return times.some(timeStr => {
    const [hours, minutes] = [timeStr.slice(0, 2), timeStr.slice(2, 4)];
    const cutoffMinutes = parseInt(hours) * 60 + parseInt(minutes);
    const diff = Math.abs(currentMinutes - cutoffMinutes);
    return diff <= 1; // Within 1 minute
  });
};

/**
 * Determine BCA state and response
 */
const getBCAResponse = (isInCutoff, isAlreadyTriggered, awbCount, isFreshScan) => {
  // Not in cutoff window
  if (!isInCutoff) {
    return {
      is_bca_event: false,
      bca_temporary_display: false,
      display_value: null
    };
  }

  // In cutoff window but no shipments
  if (awbCount === 0) {
    return {
      is_bca_event: false,
      bca_temporary_display: false,
      display_value: null
    };
  }

  // In cutoff window with shipments and not yet triggered
  if (!isAlreadyTriggered) {
    return {
      is_bca_event: true,
      bca_temporary_display: false,
      bca_triggered: true, // Signal to mark as triggered
      display_value: "BCA"
    };
  }

  // Already in BCA state
  if (isAlreadyTriggered) {
    if (isFreshScan) {
      // New shipment during BCA: show GREEN temporarily with count, then revert to BLUE BCA
      return {
        is_bca_event: true,
        bca_temporary_display: true,
        bca_revert_after_ms: 10000,
        display_value_temporary: String(awbCount).padStart(6, ' '),
        display_value_revert: "BCA"
      };
    } else {
      // Duplicate scan or status check: show BLUE BCA
      return {
        is_bca_event: true,
        bca_temporary_display: false,
        display_value: "BCA"
      };
    }
  }
};

module.exports = {
  getCurrentTimeHHMM,
  isCurrentTimeInCutoffWindow,
  isNearCutoffTime,
  getBCAResponse
};
