const { formatChuteIdD } = require('./src/utils/chuteUtils');
const tests = ['0001', '0010', '0100', '1000', 'D001', 'd010', '12', null, ''];
for (const test of tests) {
  console.log(test, '=>', formatChuteIdD(test));
}
