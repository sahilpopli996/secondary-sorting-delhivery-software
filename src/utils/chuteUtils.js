const formatChuteIdD = (chuteId) => {
  if (chuteId == null) return null;
  const raw = String(chuteId).trim();
  if (raw === '') return null;

  let numeric = raw.replace(/^D/i, '');
  numeric = numeric.replace(/^0+/, '');
  if (numeric === '') numeric = '0';
  if (numeric.length < 3) {
    numeric = numeric.padStart(3, '0');
  }
  return `D${numeric}`;
};

module.exports = {
  formatChuteIdD,
};
