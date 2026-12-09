/**
 * Parse thông tin liên hệ từ chuỗi địa chỉ nhiều dòng:
 * điện thoại, fax, email, mã bưu chính, PAN, CIN/IEC.
 * Hàm thuần tuý - không gọi mạng, không đụng vào trình duyệt.
 */

// so dien thoai / fax phai co hon 8 chu so moi duoc lay
// (truong hop so ngan chi la do khop nham, vi du "UNIT 12 T: 22")
const MIN_DIGITS = 8;

const postalCodePattern = /\b(\d{3})\s*(\d{3})[*\s]*\b/;
const telPattern = /(?:TEL|IEC|T|PHONE|P|PH|TELEPHONE)\s*:\s*([+\d\s\-()/;]+)/i;
const faxPattern = /(?:FAX|F)[:\s]*([+\d\s\-()/;]+)/i;
const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
const panNoPattern = /(?:PAN\s*(?:NO\.?|NUMBER)?)[:\s]*([A-Z]{5}\d{4}[A-Z])/i;
// CIN hoac IEC (ma doanh nghiep India, 10 ky tu) - thuong nam chung dong voi PAN:
// "PAN: AALCA2962P IEC: 0313024332 *"
const cinPattern = /(?:CIN|IEC)\s*(?:NO\.?|NUMBER)?[:\s]*([A-Z0-9]{10})/i;

/** Đếm số chữ số trong một chuỗi */
function countDigits(value) {
  return (String(value || '').match(/\d/g) || []).length;
}

/** Bỏ ký tự phân cách ở cuối (dấu phẩy, chấm, chấm phẩy, dấu gạch chéo, khoảng trắng) */
function cleanValue(value) {
  return String(value || '').trim().replace(/[;.,/\s]+$/, '');
}

/**
 * Parse các trường liên hệ từ địa chỉ.
 * @param {string} contact địa chỉ nhiều dòng (đã gộp)
 * @returns {object} { region, city, postalCode, state_province, country_code, tel, fax, email, panNo, cin }
 */
function parseContactLines(contact) {
  const result = {
    region: '',
    city: '',
    postalCode: '',
    state_province: '',
    country_code: '',
    tel: '',
    fax: '',
    email: '',
    panNo: '',
    cin: '',
  };

  if (typeof contact !== 'string' || !contact.trim()) {
    return result;
  }

  const lines = contact.split('\n').map(line => line.trim());

  // PAN / CIN(IEC) - parse trước để biết số nào là mã IEC chứ không phải số điện thoại
  for (const line of lines) {
    const panNoMatch = line.match(panNoPattern);
    if (panNoMatch && !result.panNo) {
      result.panNo = cleanValue(panNoMatch[1]);
    }
    const cinMatch = line.match(cinPattern);
    if (cinMatch && !result.cin) {
      result.cin = cleanValue(cinMatch[1]);
    }
  }

  for (const line of lines) {
    // phone
    const telMatch = line.match(telPattern);
    if (telMatch && !result.tel) {
      const tel = cleanValue(telMatch[1]);
      if (countDigits(tel) > MIN_DIGITS && tel !== result.cin) {
        result.tel = tel;
      }
    }

    // fax
    const faxMatch = line.match(faxPattern);
    if (faxMatch && !result.fax) {
      const fax = cleanValue(faxMatch[1]);
      if (countDigits(fax) > MIN_DIGITS && fax !== result.cin) {
        result.fax = fax;
      }
    }

    // email
    const emailMatch = line.match(emailPattern);
    if (emailMatch && !result.email) {
      result.email = cleanValue(emailMatch[0]);
    }

    // postal code
    const postalMatch = line.match(postalCodePattern);
    if (postalMatch && !result.postalCode) {
      result.postalCode = postalMatch[1] + postalMatch[2];
    }
  }

  // remove special characters and extra spaces
  Object.keys(result).forEach(key => {
    if (result[key]) {
      result[key] = result[key].replace(/\s+/g, ' ').trim();
    }
  });

  return result;
}

/**
 * Mã số thuế (duty number) của đơn hàng.
 * Bỏ khoảng trắng rồi lấy 16 chữ số cuối:
 * "0022 0896 2760 4000" -> "0022089627604000"
 * Trường hợp khác (không phải mã 16 số) thì lấy phần chữ cuối sau dấu phân tách.
 */
function extractTax(dutyNumber) {
  if (!dutyNumber) return '';

  const text = String(dutyNumber);
  // bỏ khoảng trắng: "0022 0896 2760 4000" -> "0022089627604000"
  const compact = text.replace(/\s+/g, '');
  const taxId = compact.match(/\d{16,}/);
  if (taxId) {
    // lấy 16 chữ số cuối
    return taxId[0].slice(-16);
  }

  // trường hợp khác: lấy phần chữ cuối sau dấu phân tách
  const matches = text.match(/[^a-zA-Z0-9]([a-zA-Z0-9]+)$/);
  return matches ? matches[matches.length - 1].trim() : text.trim();
}

module.exports = {
  parseContactLines,
  countDigits,
  extractTax,
};
