const assert = require('node:assert/strict');
const { parseContactLines, countDigits, extractTax } = require('../../money/contactParser');

(async () => {
  // Case 1: TEL và FAX nằm chung một dòng, phân tách bằng " | "
  {
    const result = parseContactLines([
      'BOWANG INDUSTRIAL DEVELOPMENT ZONE',
      'MAANSHAN, ANHUI ,CHINA',
      'TEL: 86-555-6760666 | FAX: 86-555-6767077',
    ].join('\n'));
    assert.equal(result.tel, '86-555-6760666');
    assert.equal(result.fax, '86-555-6767077');
    assert.equal(result.email, '');
  }

  // Case 2: địa chỉ Ấn Độ - PAN và IEC nằm chung dòng
  {
    const result = parseContactLines([
      '49, ASIATIC ARCADE, POKHRAN ROAD NO.1, VARTAK',
      'NAGAR, THANE WEST - 400606, MUMBAI, INDIA.',
      'GSTIN :27AALCA2962P1Z1',
      'PAN: AALCA2962P IEC: 0313024332 *',
    ].join('\n'));
    assert.equal(result.panNo, 'AALCA2962P');
    assert.equal(result.cin, '0313024332', 'IEC phai duoc lay lam CIN');
    assert.equal(result.tel, '', 'IEC khong duoc coi la so dien thoai');
    assert.equal(result.postalCode, '400606');
  }

  // Case 3: số điện thoại/fax ngắn (khớp nhầm) thì bỏ qua
  {
    const result = parseContactLines([
      'UNIT 12 T: 22',
      'F: 123',
      'TEL: 12345',
    ].join('\n'));
    assert.equal(result.tel, '');
    assert.equal(result.fax, '');
  }

  // Case 4: email + điện thoại viết bằng nhiều kiểu
  {
    const result = parseContactLines([
      'PHONE: 021-87654321',
      'E-MAIL: contact@example.com',
      'T. 0901234567',
    ].join('\n'));
    assert.equal(result.tel, '021-87654321', 'lay so dien thoai dau tien');
    assert.equal(result.email, 'contact@example.com');
  }

  // Case 5: địa chỉ rỗng hoặc không phải chuỗi thì trả về kết quả rỗng
  {
    const empty = parseContactLines('');
    assert.equal(empty.tel, '');
    assert.equal(empty.fax, '');
    assert.equal(empty.cin, '');
    const invalid = parseContactLines(null);
    assert.equal(invalid.email, '');
  }

  // Case 6: countDigits
  {
    assert.equal(countDigits('86-555-6760666'), 12);
    assert.equal(countDigits('AALCA2962P'), 4);
    assert.equal(countDigits(''), 0);
    assert.equal(countDigits(undefined), 0);
  }

  // Case 7: mã số thuế - bỏ khoảng trắng, lấy 16 chữ số
  {
    assert.equal(extractTax('0022 0896 2760 4000'), '0022089627604000');
    assert.equal(extractTax('0022089627604000'), '0022089627604000', 'đã có 16 số thì giữ nguyên');
    assert.equal(extractTax('0022 0896 2760 4000 123'), '2089627604000123', 'dài hơn 16 số thì lấy 16 số cuối');
    assert.equal(extractTax('TAX: 0022089627604000'), '0022089627604000');
    assert.equal(extractTax(''), '');
    assert.equal(extractTax(undefined), '');
  }

  console.log('All contactParser tests passed');
})();
