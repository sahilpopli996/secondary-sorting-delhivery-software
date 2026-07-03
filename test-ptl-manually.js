const db = require('./src/config/db');
const { activatePtlChute, chuteIdToNodeNumber } = require('./src/services/ptlController');

(async () => {
  try {
    console.log('\n\n===== TESTING CHUTE ID CONVERSION =====\n');

    // Test the chuteIdToNodeNumber conversion
    const testChuteIds = ['0003', '0008', '3', '8', '00003', '00008'];
    for (const chuteId of testChuteIds) {
      const node = chuteIdToNodeNumber(chuteId);
      console.log(`chuteIdToNodeNumber("${chuteId}") = ${node}`);
    }

    console.log('\n\n===== SIMULATING PTL ACTIVATION (NO HARDWARE) =====\n');

    // Intercept console.log to capture PTL commands
    const originalLog = console.log;
    const ptlCommands = [];
    const originalConsoleLog = console.log;

    console.log = function(...args) {
      const msg = args.join(' ');
      if (msg.includes('[PTL]')) {
        ptlCommands.push(msg);
      }
      originalConsoleLog.apply(console, args);
    };

    console.log('\n\n[TEST] Testing bag 3 (chute_id = 0003)');
    console.log('[TEST] ==========================================');

    try {
      await activatePtlChute('0003', 5, 'green');
    } catch (error) {
      // Hardware not available, that's ok for this test
      console.log('[TEST] Hardware not available (expected)');
    }

    console.log('\n[PTL COMMANDS FOR BAG 3]');
    const bag3Commands = [...ptlCommands];
    console.table(bag3Commands);

    // Clear commands for next test
    ptlCommands.length = 0;

    console.log('\n\n[TEST] Testing bag 8 (chute_id = 0008)');
    console.log('[TEST] ==========================================');

    try {
      await activatePtlChute('0008', 3, 'orange');
    } catch (error) {
      // Hardware not available, that's ok for this test
      console.log('[TEST] Hardware not available (expected)');
    }

    console.log('\n[PTL COMMANDS FOR BAG 8]');
    const bag8Commands = [...ptlCommands];
    console.table(bag8Commands);

    // Restore console.log
    console.log = originalLog;

    console.log('\n\n===== ANALYSIS =====\n');
    console.log('✅ Bag 3 Commands:', bag3Commands.length);
    console.log('✅ Bag 8 Commands:', bag8Commands.length);

    // Check if node numbers are being sent correctly
    const bag3Nodes = bag3Commands
      .map(cmd => {
        const match = cmd.match(/node (\d+)/i);
        return match ? match[1] : null;
      })
      .filter(Boolean);

    const bag8Nodes = bag8Commands
      .map(cmd => {
        const match = cmd.match(/node (\d+)/i);
        return match ? match[1] : null;
      })
      .filter(Boolean);

    console.log('\nNode references in Bag 3 commands:', bag3Nodes);
    console.log('Node references in Bag 8 commands:', bag8Nodes);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
})();
