const assert = require('node:assert/strict');
const { buildCimcManifestData, capitalizeFirst, groupContainersByType } = require('../../money/cimcData');

const sampleEbData = {
  blNo: 'KMTCSHA123456',
  subNumber: 'SUB-001',
  entrustNub: 'ENTRUST-9',
  voyage: '  V.001W  ',
  shipName: 'KMTC',
  aimPortCode: 'CNSHA',
  uploadCode: 'CNNGB',
  loadCode: 'USLAX',
  cabContacts: [
    { type: true, master: 'CONSIGNEE CO', address: '10 Main St', phone: '+1 (555) 010-1234', country: 'US' },
    { type: 2, master: 'NOTIFY CO', address: '20 Main St', phone: '021-12345678', country: 'CN' },
    { type: false, master: 'SHIPPER CO', address: '30 Main St', phone: 'Tel: 021-87654321', country: 'CN' },
  ],
  cdgoods: [
    {
      name: 'ELECTRONIC PARTS',
      shantou: 'N/M',
      amount: '100',
      weight: '1500',
      volume: '3.5',
      unit: 'PKG',
      cargoType: 'DG',
      sign: '3',
      exigencyName: 'John Doe',
      exigencyPhone: '021-99998888',
    },
  ],
  cdCon: [
    { boxNub: 'TGHU1234567', sealNUb: 'SEAL001', cType: '2', amount: '100', weight: '1500', volume: '3.5' },
    { boxNub: 'TGHU7654321', sealNUb: 'SEAL002', cType: '1', amount: '50', weight: '800', volume: '2' },
  ],
};

(async () => {
  // Case 1: capitalizeFirst viết hoa chữ cái đầu mỗi từ
  {
    assert.equal(capitalizeFirst('SOUTH AFRICA'), 'South Africa');
    assert.equal(capitalizeFirst(''), '');
    assert.equal(capitalizeFirst(undefined), undefined);
  }

  // Case 2: map thông tin chuyến đi + bỏ khoảng trắng voyage
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.blNumber, 'KMTCSHA123456');
    assert.equal(data.shippingOrderNumber, 'ENTRUST-9');
    assert.equal(data.voyage, 'V.001W');
    assert.equal(data.shipName, 'KMTC');
    assert.equal(data.paymentType, 'PPD');
    assert.equal(data.payAtName, 'SHANGHAI,CHINA');
    assert.equal(data.payAtCode, 'CNSHA');
  }

  // Case 3: mapping cảng giữ nguyên như luồng CIMC cũ
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.destPort, 'CNSHA');   // #DestName_Ship <- aimPortCode
    assert.equal(data.podPort, 'CNNGB');    // #PODName_Ship  <- uploadCode
  }

  // Case 4: thứ tự 3 bên (shipper = type false, consignee = type true, notify = type 2)
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.parties.length, 3);
    assert.deepEqual(data.parties.map((p) => p.role), ['Shipper', 'Consignee', 'Notifier']);
    assert.equal(data.parties[0].name, 'SHIPPER CO');
    assert.equal(data.parties[1].name, 'CONSIGNEE CO');
    assert.equal(data.parties[2].name, 'NOTIFY CO');
  }

  // Case 5: số điện thoại chỉ giữ chữ số và dấu -
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.parties[0].phone, '021-87654321');
    assert.equal(data.parties[1].phone, '1555010-1234');
  }

  // Case 6: quốc gia lấy từ countryMap và viết hoa chữ cái đầu
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.parties[0].country, 'China');
    assert.equal(data.parties[1].country, 'United States');
  }

  // Case 7: box type map sang ký hiệu container
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.containers.length, 2);
    assert.equal(data.containers[0].cType, '40HQ');
    assert.equal(data.containers[1].cType, '40GP');
    assert.equal(data.containers[0].boxNub, 'TGHU1234567');
  }

  // Case 8: giữ nguyên thông tin hàng nguy hiểm
  {
    const data = buildCimcManifestData(sampleEbData);
    assert.equal(data.goods.length, 1);
    assert.equal(data.goods[0].cargoType, 'DG');
    assert.equal(data.goods[0].sign, '3');
    assert.equal(data.goods[0].exigencyName, 'John Doe');
    assert.equal(data.goods[0].exigencyPhone, '021-99998888');
    assert.equal(data.goods[0].shantou, 'N/M');
  }

  // Case 9: đơn không có hàng / container thì trả mảng rỗng, không lỗi
  {
    const data = buildCimcManifestData({ blNo: 'X1' });
    assert.deepEqual(data.goods, []);
    assert.deepEqual(data.containers, []);
    assert.equal(data.parties.length, 3);
    assert.equal(data.parties[0].name, undefined);
    assert.equal(data.parties[0].country, undefined);
  }

  // Case 10: ebData rỗng không làm vỡ hàm
  {
    const data = buildCimcManifestData(null);
    assert.equal(data.blNumber, undefined);
    assert.deepEqual(data.goods, []);
    assert.deepEqual(data.containers, []);
  }

  // Case 11: gom container theo cType + containerMark - cung loai va cung mark moi gom 1 nhom
  {
    const groups = groupContainersByType([
      { cType: '40HQ', boxNub: 'A1', containerMark: false },
      { cType: '20GP', boxNub: 'B1', containerMark: false },
      { cType: '40HQ', boxNub: 'A2', containerMark: false },
      { cType: '40HQ', boxNub: 'A3', containerMark: true },
    ]);
    assert.equal(groups.length, 3, 'cung loai nhung khac containerMark phai tach ra');
    assert.equal(groups[0].cType, '40HQ');
    assert.equal(groups[0].count, 2);
    assert.equal(groups[0].lc, 'False', 'containerMark false -> LC = False (整箱)');
    assert.deepEqual(groups[0].containers.map((c) => c.boxNub), ['A1', 'A2']);
    assert.equal(groups[1].cType, '20GP');
    assert.equal(groups[1].count, 1);
    assert.equal(groups[2].cType, '40HQ');
    assert.equal(groups[2].count, 1);
    assert.equal(groups[2].lc, 'True', 'containerMark true -> LC = True (拼箱)');
  }

  // Case 12: containerMark chi true moi tinh la LCL, truong hop khac -> FCL
  {
    const groups = groupContainersByType([
      { cType: '40HQ', boxNub: 'A1', containerMark: undefined },
      { cType: '40HQ', boxNub: 'A2', containerMark: false },
    ]);
    assert.equal(groups.length, 1, 'undefined va false cung vao 1 nhom (LC = False)');
    assert.equal(groups[0].count, 2);
    assert.equal(groups[0].lc, 'False');
  }

  // Case 13: du lieu don hang duoc mapping them containerMark
  {
    const data = buildCimcManifestData({
      cdCon: [
        { boxNub: 'A1', cType: '2', containnerMark: true },
        { boxNub: 'A2', cType: '2' },
      ],
    });
    assert.equal(data.containers[0].containerMark, true);
    assert.equal(data.containers[1].containerMark, false);
  }

  // Case 14: gom container rong hoac khong co cType
  {
    assert.deepEqual(groupContainersByType([]), []);
    assert.deepEqual(groupContainersByType(undefined), []);
    const groups = groupContainersByType([{ boxNub: 'A1' }, { boxNub: 'A2' }]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].cType, '');
    assert.equal(groups[0].count, 2);
  }

  console.log('All cimcData tests passed');
})();
