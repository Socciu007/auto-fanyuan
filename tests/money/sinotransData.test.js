const assert = require('node:assert/strict');
const { buildSinotransManifestData } = require('../../money/sinotransData');

/** Dữ liệu đơn hàng mẫu: 3 liên hệ + 1 hàng hóa + 1 container */
function buildOrder() {
  return {
    blNo: 'BL123456',
    entrustNub: 'SO-001',
    voyage: '  V.001W  ',
    shipName: 'COSCO',
    cabContacts: [
      { type: false, master: 'Shipper Co', address: 'Shipper Address', country: 'CN', phone: '138 0000 1111' },
      { type: true, master: 'Consignee Co', address: 'Consignee Address', country: 'US', phone: '090 123 4567' },
      { type: 2, master: 'Notify Co', address: 'Notify Address', country: 'JP', phone: '081-234-5678' },
    ],
    aimPortData: { code: 'CNSHA', nameEn: 'SHANGHAI' },
    uploadPortData: { code: 'VNSGN', nameEn: 'HO CHI MINH' },
    cdgoods: [
      { name: 'COTTON', shantou: 'ABC', amount: '100', weight: '1500', volume: '3.5', unit: 'PKG' },
    ],
    cdCon: [
      { boxNub: 'TGHU1234567', sealNUb: 'SEAL001', cType: '2', amount: '100', weight: '1500', volume: '3.5' },
    ],
  };
}

(async () => {
  // Case 1: thông tin người gửi / người nhận / người được thông báo
  {
    const data = buildSinotransManifestData(buildOrder());
    assert.equal(data.shipper, 'Shipper Co');
    assert.equal(data.shipperAddress, 'Shipper Address');
    assert.equal(data.consignee, 'Consignee Co');
    assert.equal(data.consigneeAddress, 'Consignee Address');
    assert.equal(data.notifyName, 'Notify Co');
    assert.equal(data.notifyAddress, 'Notify Address');
    // điện thoại bỏ khoảng trắng
    assert.equal(data.phone, '13800001111');
    assert.equal(data.consigneePhone, '0901234567');
    assert.equal(data.notifyPhone, '081-234-5678');
  }

  // Case 2: mã quốc gia được map qua country.json, không map được thì giữ nguyên
  {
    const data = buildSinotransManifestData(buildOrder());
    assert.ok(data.country, 'country của người gửi phải có giá trị');
    assert.ok(data.consigneeCountry, 'country của người nhận phải có giá trị');
    assert.ok(data.notifyCountry, 'country của người được thông báo phải có giá trị');
  }

  // Case 3: thông tin vận chuyển
  {
    const data = buildSinotransManifestData(buildOrder());
    assert.equal(data.blNumber, 'BL123456');
    assert.equal(data.shippingOrderNumber, 'SO-001');
    assert.equal(data.voyage, 'V.001W', 'voyage phải trim');
    assert.equal(data.shipName, 'COSCO');
    assert.equal(data.dischargePort, 'CNSHA');
    assert.equal(data.transferPort, 'CNSHA');
    assert.equal(data.uploadPort, 'VNSGN');
  }

  // Case 4: hàng hóa + container
  {
    const data = buildSinotransManifestData(buildOrder());
    assert.equal(data.goods.length, 1);
    assert.equal(data.goods[0].name, 'COTTON');
    assert.equal(data.goods[0].shantou, 'ABC');
    assert.equal(data.goods[0].unit, 'PKG');
    assert.equal(data.containers.length, 1);
    assert.equal(data.containers[0].boxNub, 'TGHU1234567');
    assert.equal(data.containers[0].sealNUb, 'SEAL001');
    assert.equal(data.containers[0].cType, '40HQ', 'cType phải map qua containerTypeMap');
    assert.equal(
      buildSinotransManifestData({ cdCon: [{ cType: '99' }] }).containers[0].cType,
      null,
      'cType không có trong bảng thì trả về null'
    );
  }

  // Case 5: dữ liệu rỗng không được làm hỏng
  {
    const data = buildSinotransManifestData({});
    assert.equal(data.shipper, undefined);
    assert.deepEqual(data.goods, []);
    assert.deepEqual(data.containers, []);
  }

  // Case 6: quốc gia của người được thông báo không map được thì lấy quốc gia gốc của người gửi
  {
    const order = buildOrder();
    order.cabContacts[2].country = 'ZZ';
    const data = buildSinotransManifestData(order);
    assert.equal(data.notifyCountry, 'CN', 'fallback về quốc gia gốc của người gửi');
  }

  // Case 7: containerMark -> 整拼 (LCL = "Y", full box = "N")
  {
    const order = buildOrder();
    order.cdCon[0].containnerMark = true;
    const data = buildSinotransManifestData(order);
    assert.equal(data.containers[0].containerMark, 'Y', 'containnerMark true -> LCL');

    const noMark = buildSinotransManifestData({ cdCon: [{ cType: '2' }] });
    assert.equal(noMark.containers[0].containerMark, 'N', 'khong co containnerMark -> full box');
  }

  console.log('All sinotransData tests passed');
})();
