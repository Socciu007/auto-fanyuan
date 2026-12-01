const countryMap = require('../mockdata/country.json');
const { containerTypeMap } = require('./constants');

/** Viết hoa chữ cái đầu mỗi từ trong chuỗi */
function capitalizeFirst(str) {
  if (!str) return str;
  return str
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Chuyển dữ liệu đơn hàng (ebData) sang cấu trúc chuẩn hoá cho form CIMC.
 * Hàm thuần tuý - không chạm vào trình duyệt.
 */
function buildCimcManifestData(ebData) {
  const mapCountry = (code) => capitalizeFirst(countryMap[code]) || code;
  const cleanPhone = (phone) => phone?.replace(/[^0-9-]/g, '');
  const contact = (type) => ebData?.cabContacts?.find((c) => c.type === type) || {};

  const shipper = contact(false);
  const consignee = contact(true);
  const notify = contact(2);

  return {
    blNumber: ebData?.blNo || ebData?.subNumber,
    shippingOrderNumber: ebData?.entrustNub,
    voyage: ebData?.voyage?.trim(),
    shipName: ebData?.shipName,
    paymentType: 'PPD',
    payAtName: 'SHANGHAI,CHINA',
    payAtCode: 'CNSHA',
    // giữ nguyên mapping cảng của luồng CIMC hiện tại
    destPort: ebData?.aimPortCode || ebData?.aimPortData?.nameEn,   // #DestName_Ship
    podPort: ebData?.uploadCode || ebData?.uploadPortData?.nameEn,  // #PODName_Ship
    parties: [
      {
        role: 'Shipper',
        name: shipper.master,
        address: shipper.address,
        phone: cleanPhone(shipper.phone),
        country: mapCountry(shipper.country),
      },
      {
        role: 'Consignee',
        name: consignee.master,
        address: consignee.address,
        phone: cleanPhone(consignee.phone),
        country: mapCountry(consignee.country),
      },
      {
        role: 'Notifier',
        name: notify.master,
        address: notify.address,
        phone: cleanPhone(notify.phone),
        country: mapCountry(notify.country),
      },
    ],
    goods: (ebData?.cdgoods || []).map((goods) => ({
      name: goods?.name,
      shantou: goods?.shantou,
      amount: goods?.amount,
      weight: goods?.weight,
      volume: goods?.volume,
      unit: goods?.unit,
      cargoType: goods?.cargoType,
      sign: goods?.sign,
      exigencyPhone: goods?.exigencyPhone,
      exigencyName: goods?.exigencyName,
    })),
    containers: (ebData?.cdCon || []).map((container) => ({
      boxNub: container?.boxNub,
      sealNUb: container?.sealNUb,
      cType: containerTypeMap[container?.cType] || null,
      containerMark: toContainerMark(container?.containnerMark),
      amount: container?.amount,
      weight: container?.weight,
      volume: container?.volume,
    })),
  };
}

/**
 * containerMark = true -> LCL (拼箱), ngược lại -> FCL (整箱).
 * Form CIMC dùng đúng giá trị "True"/"False" cho ô LC.
 */
function toContainerMark(value) {
  return value === true;
}

/**
 * Gom các container có cùng loại (cType) và cùng containerMark vào 1 nhóm.
 * Mỗi nhóm tương ứng 1 dòng tổng hợp "required container":
 * loại container + số lượng = số container của nhóm đó + LC của nhóm.
 * Thứ tự nhóm giữ theo thứ tự xuất hiện của container trong đơn.
 */
function groupContainersByType(containers) {
  const groups = [];
  const indexByKey = new Map();

  for (const container of containers || []) {
    const type = container?.cType ?? '';
    const mark = toContainerMark(container?.containerMark);
    // cung loai + cung containerMark moi vao cung 1 nhom
    const key = `${type}|${mark ? 'true' : 'false'}`;

    if (!indexByKey.has(key)) {
      indexByKey.set(key, groups.length);
      groups.push({
        cType: type,
        containerMark: mark,
        lc: mark ? 'True' : 'False',
        count: 0,
        containers: [],
      });
    }
    const group = groups[indexByKey.get(key)];
    group.count += 1;
    group.containers.push(container);
  }

  return groups;
}

module.exports = {
  capitalizeFirst,
  buildCimcManifestData,
  groupContainersByType,
};
