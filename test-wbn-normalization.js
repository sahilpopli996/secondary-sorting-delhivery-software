const ScannerService = require('./src/services/ScannerService');

// Create an instance
const scanner = new ScannerService();

// Test the normalizeWbn function directly
const testWbns = [
  '1490836680977265',           // Original scanned WBN
  '  1490836680977265  ',       // With spaces
  '1490836680977265\n',         // With newline
  'S1234567890123',             // With S prefix
  '1490836680977265 ',          // Trailing space
  ' 1490836680977265',          // Leading space
  '12345',                      // Too short - should fail
  '12345678901234567',          // Too long - should fail
];

console.log('\n=== WBN Normalization Tests ===\n');

testWbns.forEach(wbn => {
  const result = scanner.normalizeWbn(wbn);
  const status = result ? '✅' : '❌';
  console.log(`${status} Input: ${JSON.stringify(wbn)} → Output: ${result || 'INVALID'}`);
});

console.log('\n=== Done ===\n');

process.exit(0);
