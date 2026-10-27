// Bảng tra cứu dùng chung cho các luồng manifest (Sinotrans + CIMC)
const containerTypeMap = {
    '0': '20GP',
    '1': '40GP',
    '2': '40HQ',
    '3': '20FR',
    '4': '40FR',
    '5': '20RF',
    '6': '40RF',
    '7': '20OT',
    '8': '40OT',
    '9': '40OH',
    '10': '20TK',
    '11': '40TK',
    '12': '20HT',
    '13': '40HT',
    '14': '45HQ',
    '15': '20GD',
    '16': '40GD'
};

const shipNameMap = {
    'SOCG': 'SOCG',
    'KMTCSHA': 'KMTCSHA',
    'SINOKOR': 'SNKO0202',
    'I23': 'I23',
    'ONEY': 'ONEY',
    'POBUSHA': 'POBUSHA'
};

module.exports = {
    containerTypeMap,
    shipNameMap
};
