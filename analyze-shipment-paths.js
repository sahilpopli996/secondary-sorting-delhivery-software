const fs = require('fs');

const shipmentServiceCode = fs.readFileSync('./src/services/shipmentService.js', 'utf8');

// Find handleScannedShipment function
const funcStart = shipmentServiceCode.indexOf('const handleScannedShipment = async (shipmentData) => {');
const funcEnd = shipmentServiceCode.indexOf('module.exports =', funcStart);
const funcBody = shipmentServiceCode.substring(funcStart, funcEnd);

console.log('='.repeat(80));
console.log('ANALYZING handleScannedShipment FUNCTION PATHS');
console.log('='.repeat(80));

// Find all return statements
const returnMatches = Array.from(funcBody.matchAll(/^\s*(return|throw)[\s\S]*?;/gm));
console.log(`\nFound ${returnMatches.length} return/throw statements\n`);

// Find all activatePtlAsync calls
const activateMatches = Array.from(funcBody.matchAll(/activatePtlAsync\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g));
console.log(`Found ${activateMatches.length} calls to activatePtlAsync\n`);

// Analyze each return path
let inPath = false;
let pathCode = '';
let pathNum = 0;

const lines = funcBody.split('\n');
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  // Look for significant code patterns
  if (line.includes('activatePtlAsync')) {
    console.log(`\n📍 activatePtlAsync Call at line ${i}:`);
    console.log(`   Params: ${line.trim()}`);
    // Look at surrounding context
    console.log(`   Context (previous 2 lines):`);
    if (i >= 1) console.log(`     ${lines[i-1].trim()}`);
    if (i >= 2) console.log(`     ${lines[i-2].trim()}`);
  }
  
  if (line.includes('throw new Error') || line.includes('return {')) {
    if (line.includes('throw new Error') && i < 30) {
      const errorLine = line.trim();
      if (!errorLine.includes('[PTL]') && !errorLine.includes('payload')) {
        pathNum++;
        console.log(`\n⚠️  Path ${pathNum}: ${errorLine.substring(0, 80)}`);
      }
    }
  }
}

console.log('\n' + '='.repeat(80));
console.log('KEY FINDINGS:');
console.log('='.repeat(80));
console.log('\n1. Check if there are early rejection paths that skip PTL activation');
console.log('2. Check if there are conditional branches where activatePtlAsync is NOT called');
console.log('3. Look for async/await issues that might prevent PTL from activating');

process.exit(0);
