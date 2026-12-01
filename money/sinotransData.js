const countryMap = require('../mockdata/country.json');
const { containerTypeMap, pkgMap } = require('./constants');

/**
 * Chuyển dữ liệu đơn hàng (ebData) sang cấu trúc cho form manifest của Sinotrans.
 * Hàm thuần tuý - không chạm vào trình duyệt.
 */
function buildSinotransManifestData(ebData) {
  // type: false = 发货人, true = 收货人, 2 = 通知人
  const contact = (type) => ebData?.cabContacts?.find((c) => c.type === type) || {};
  const shipper = contact(false);
  const consignee = contact(true);
  const notify = contact(2);

  const mapCountry = (code) => countryMap[code] || code;
  const cleanPhone = (phone) => phone?.replace(/[^0-9-]/g, '');

  return {
    // 发货人
    shipper: shipper.master,
    shipperAddress: shipper.address,
    country: mapCountry(shipper.country),
    phone: cleanPhone(shipper.phone),

    // 收货人
    consignee: consignee.master,
    consigneeAddress: consignee.address,
    consigneeCountry: mapCountry(consignee.country),
    consigneePhone: cleanPhone(consignee.phone),

    // 通知人
    notifyName: notify.master,
    notifyAddress: notify.address,
    notifyCountry: countryMap[notify.country] || shipper.country,
    notifyPhone: cleanPhone(notify.phone),

    // thông tin vận chuyển
    shipName: ebData?.shipName,
    blNumber: ebData?.blNo || ebData?.subNumber,
    shippingOrderNumber: ebData?.entrustNub || ebData?.blNo,
    voyage: ebData?.voyage?.trim(),

    // 卸货港 / 中转港 / 装货港
    dischargePort: ebData?.aimPortData?.code || ebData?.aimPortData?.nameEn,
    transferPort: ebData?.aimPortData?.code || ebData?.aimPortData?.nameEn,
    uploadPort: ebData?.uploadPortData?.code || ebData?.uploadPortData?.nameEn,

    goods: (ebData?.cdgoods || []).map((goods) => ({
      name: goods?.name, // 货物名称
      shantou: goods?.shantou, // 唛头
      amount: goods?.amount, // 数量
      weight: goods?.weight, // 重量
      volume: goods?.volume, // 体积
      unit: goods?.unit, // 单位
      dangerClass: goods?.sign, // 危险品等级
      cargoType: goods?.cargoType, // 货物类型
      hscode: goods?.hscode, // 海关编码
      dangerPoint: goods?.dangerPoint, // 危险品点
      exigencyName: goods?.exigencyName, // 紧急联系人
      exigencyPhone: goods?.exigencyPhone, // 紧急联系电话
      exigencyEmail: goods?.exigencyEmail, // 紧急联系邮箱
      exigencyFax: goods?.exigencyFax || goods?.exigencyEmail, // 紧急联系传真
      unNub: goods?.unNub, // 联合国编号
    })),
    containers: (ebData?.cdCon || []).map((container) => ({
      boxNub: container?.boxNub, // 箱号
      sealNUb: container?.sealNUb, // 封号
      cType: containerTypeMap[container?.cType] || null, // 箱型
      amount: container?.amount, // 数量
      weight: container?.weight, // 重量
      volume: container?.volume, // 体积
      containerMark: container?.containnerMark ? 'Y' : 'N' // 箱型标记
    })),
  };
}

module.exports = {
  buildSinotransManifestData,
};
