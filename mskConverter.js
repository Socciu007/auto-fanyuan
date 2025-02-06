// convert data to same format as eb
// 将数据转换为与eb相同的格式
const fetch = require('node-fetch');
const moment = require('moment');
const axios = require('axios');

const portMap = {
  "CONSTANTA": "CONSTANTZA",
  "TUGHLAKABAD": "ICD TUGHLAKABAD",
  "GUAYAQUIL URBAN PERIMETER": "GUAYAQUIL",
  "JAWAHARLAL NEHRU": "NHAVA SHEVA",
  "PORT SAID EAST": "PORT SAID",
  "ALEXANDRIA DEKHEILA": "ALEXANDRIA",
  "FOS SUR MER": "FOS"
};

const routeNameMap = {
  "ALEXANDRIA": "地中海线",
  "ASHDOD": "地中海线",
  "BARCELONA": "地中海线",
  "DAMIETTA": "地中海线",
  "LIMASSOL": "地中海线",
  "MERSIN": "地中海线",
  "PORT SAID": "地中海线",
  "GENOA": "地中海线",
  "FOS": "地中海线",
  "ISTANBUL": "地中海线",
  "KOPER": "地中海线",
  "POTI": "地中海线",
  "PIRAEUS": "地中海线",
  "RIJEKA": "地中海线",
  "HAIFA": "地中海线",
  "GEMLIK": "地中海线",

  "ANTWERP": "欧洲线",
  "BREMERHAVEN": "欧洲线",
  "FELIXSTOWE": "欧洲线",
  "GDANSK": "欧洲线",
  "LE HAVRE": "欧洲线",
  "ROTTERDAM": "欧洲线",
  "SOUTHAMPTON": "欧洲线",
  "DUBLIN": "欧洲线",
  "LISBON": "欧洲线",

  "BIRGUNJ": "印巴线",
  "COLOMBO": "印巴线",
  "KARACHI": "印巴线",
  "NHAVA SHEVA": "印巴线",

  "CAPE TOWN": "非洲线",
  "DURBAN": "非洲线",

  "GUAYAQUIL": "南美线",
  "IQUIQUE": "南美线",
  "KINGSTON,AU": "南美线",
  "MANZANILLO": "南美线",

  "JEBEL ALI": "中东线"
};

const exchangeRates = {
  "USD": 1, "AED": 3.67, "AFN": 68.14, "ALL": 93.26, "AMD": 397.93, "ANG": 1.79, "AOA": 920.65, "ARS": 1011.92,
  "AUD": 1.54, "AWG": 1.79, "AZN": 1.7, "BAM": 1.86, "BBD": 2, "BDT": 119.5, "BGN": 1.86, "BHD": 0.376, "BIF": 2932.62,
  "BMD": 1, "BND": 1.35, "BOB": 6.91, "BRL": 6.02, "BSD": 1, "BTN": 84.75, "BWP": 13.67, "BYN": 3.27, "BZD": 2,
  "CAD": 1.4, "CDF": 2854.88, "CHF": 0.886, "CLP": 973.66, "CNY": 7.28, "COP": 4442.21, "CRC": 508.18, "CUP": 24,
  "CVE": 105.01, "CZK": 24.04, "DJF": 177.72, "DKK": 7.1, "DOP": 60.32, "DZD": 133.55, "EGP": 49.72, "ERN": 15,
  "ETB": 123.86, "EUR": 0.952, "FJD": 2.27, "FKP": 0.79, "FOK": 7.1, "GBP": 0.79, "GEL": 2.85, "GGP": 0.79, "GHS": 15.23,
  "GIP": 0.79, "GMD": 71.88, "GNF": 8584.2, "GTQ": 7.72, "GYD": 209.16, "HKD": 7.78, "HNL": 25.3, "HRK": 7.18,
  "HTG": 131.09, "HUF": 394.79, "IDR": 15925.79, "ILS": 3.65, "IMP": 0.79, "INR": 84.75, "IQD": 1312.91, "IRR": 41940.49,
  "ISK": 138.75, "JEP": 0.79, "JMD": 157.03, "JOD": 0.709, "JPY": 149.72, "KES": 129.75, "KGS": 86.85, "KHR": 4041.98,
  "KID": 1.54, "KMF": 468.52, "KRW": 1405.08, "KWD": 0.307, "KYD": 0.833, "KZT": 525.26, "LAK": 21935.76, "LBP": 89500,
  "LKR": 290.52, "LRD": 179.2, "LSL": 18.16, "LYD": 4.87, "MAD": 10.02, "MDL": 18.3, "MGA": 4656.01, "MKD": 58.3,
  "MMK": 2102.27, "MNT": 3426.86, "MOP": 8.02, "MRU": 39.89, "MUR": 46.52, "MVR": 15.45, "MWK": 1744.23, "MXN": 20.42,
  "MYR": 4.46, "MZN": 63.97, "NAD": 18.16, "NGN": 1674.42, "NIO": 36.8, "NOK": 11.1, "NPR": 135.6, "NZD": 1.7,
  "OMR": 0.384, "PAB": 1, "PEN": 3.76, "PGK": 4.02, "PHP": 58.69, "PKR": 277.9, "PLN": 4.08, "PYG": 7843.06, "QAR": 3.64,
  "RON": 4.74, "RSD": 111.43, "RUB": 106.29, "RWF": 1387.78, "SAR": 3.75, "SBD": 8.51, "SCR": 14.41, "SDG": 454.47,
  "SEK": 10.99, "SGD": 1.35, "SHP": 0.79, "SLE": 22.73, "SLL": 22732.29, "SOS": 571.12, "SRD": 35.52, "SSP": 3697.38,
  "STN": 23.33, "SYP": 12920.01, "SZL": 18.16, "THB": 34.48, "TJS": 10.79, "TMT": 3.5, "TND": 3.16, "TOP": 2.38,
  "TRY": 34.75, "TTD": 6.75, "TVD": 1.54, "TWD": 32.61, "TZS": 2640.11, "UAH": 41.68, "UGX": 3694.24, "UYU": 43.08,
  "UZS": 12836.64, "VES": 47.73, "VND": 25380.76, "VUV": 118.62, "WST": 2.77, "XAF": 624.7, "XCD": 2.7, "XDR": 0.762,
  "XOF": 624.7, "XPF": 113.65, "YER": 249.78, "ZAR": 18.15, "ZMW": 26.94, "ZWL": 25.57
};

async function convertToUSD(amount, currency) {
  const rate = exchangeRates[currency];
  if (!rate) {
    throw new Error(`Exchange rate for ${currency} to USD not found.`);
  }
  return amount / rate;
}

async function calculateTotalByBasis(charges) {
  const totals = {
    'Container\n20 Dry Standard': 0,
    'Container\n40 Dry Standard': 0,
    'Container\n40 Dry High': 0
  };

  for (const charge of charges) {
    const { basis, currency, totalPrice } = charge;
    const priceInUSD = await convertToUSD(parseFloat(totalPrice), currency);

    if (totals.hasOwnProperty(basis)) {
      totals[basis] += priceInUSD;
    }
  }

  return totals;
}

async function fetchLocationData(cityName, countryName, regionName) {
  const encodedCityName = encodeURIComponent(cityName.toLowerCase());
  const encodedCountryName = encodeURIComponent(countryName.toLowerCase());
  const encodedRegionName = encodeURIComponent(regionName.toLowerCase());

  const response = await fetch(
    `https://api.maersk.com.cn/synergy/reference-data/geography/locations?cityName=${encodedCityName}&countryName=${encodedCountryName}&pageSize=30&regionName=${encodedRegionName}&sort=cityName&type=city`,
    {
      headers: {
        'accept': 'application/json',
        'consumer-key': 'uXe7bxTHLY0yY0e8jnS6kotShkLuAAqG',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36'
      }
    }
  );

  return response.json();
}

async function fetchMaerskData(from, to, date) {
  const response = await fetch('https://api.maersk.com.cn/delivery-network/mepc/routing/maeu/future-schedules?' + new URLSearchParams({
    from: from,
    to: to,
    containerIsoCode: '45G1',
    fromServiceMode: 'CY',
    toServiceMode: 'CY',
    numberOfWeeks: 4,
    dateType: 'D',
    date: date,
    vesselFlag: '',
    cargoType: 'DRY',
    containerType: 'HDRY',
    containerLength: 40,
    brandCode: 'maeu'
  }), {
    headers: {
      'accept': 'application/json',
      'accept-language': 'en-US,en;q=0.9',
      'consumer-key': 'uXe7bxTHLY0yY0e8jnS6kotShkLuAAqG',
      'origin': 'https://www.maersk.com',
      'referer': 'https://www.maersk.com/',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    }
  });

  return response.json();
}

async function convertMSK(allEnrichedData) {
  const results = [];

  for (const enrichedData of allEnrichedData) {
    for (const sailingData of enrichedData.sailings) {
      const toLocation = enrichedData.toLocation;
      const fromLocation = enrichedData.fromLocation;
      const vesselVoyage = sailingData.vesselVoyage;
      const transitTime = sailingData.transitTime;
      const transferPort = portMap[sailingData.transferPort.toUpperCase()] || sailingData.transferPort.toUpperCase();
      const range = parseInt(transitTime.match(/(\d+)\s+days/)?.[1]);

      const processLocation = (location) => {
        const parts = location.split(',').map(part => part.trim());
        let cityName, regionName, country;

        if (parts.length === 2) {
          const [cityRegion, countryPart] = parts;
          country = countryPart;

          if (cityRegion.includes('(')) {
            [cityName, regionName] = cityRegion.split('(').map(part => part.replace(')', '').trim());
          } else {
            cityName = cityRegion;
            regionName = cityRegion;
          }
        } else if (parts.length === 1) {
          cityName = parts[0];
          regionName = cityName;
          country = '';
        } else {
          throw new Error('Invalid location format');
        }

        return { cityName, regionName, country };
      };

      const { cityName: toCityName, regionName: toRegionName, country: toCountry } = processLocation(toLocation);
      const { cityName: fromCityName, regionName: fromRegionName, country: fromCountry } = processLocation(fromLocation);

      const toData = await fetchLocationData(toCityName, toCountry, toRegionName);
      const fromData = await fetchLocationData(fromCityName, fromCountry, fromRegionName);

      const endPortCode = toData.map(location => location.cityName);
      const geoLocationIdTo = toData[0].maerskGeoLocationId;
      const startPortCode = fromData.map(location => location.cityName);
      const geoLocationIdFrom = fromData[0].maerskGeoLocationId;

      const formattedDate = moment(sailingData.date, 'DD MMM YYYY').format('YYYY-MM-DD');
      const formattedDeparture = moment(sailingData.departure, 'DD MMM YYYY, HH:mm').format('YYYY-MM-DD');
      const dateOfWeek = moment(sailingData.departure, 'DD MMM YYYY, HH:mm').format('ddd').toUpperCase();

      const parts = vesselVoyage.split('/');
      const voyageNumber = parts[1].trim();

      let serviceName = "";
      const scheduleData = await fetchMaerskData(geoLocationIdFrom, geoLocationIdTo, formattedDate);

      if (scheduleData && scheduleData.products && Array.isArray(scheduleData.products)) {
        for (const product of scheduleData.products) {
          if (product.schedules && Array.isArray(product.schedules)) {
            for (const schedule of product.schedules) {
              const scheduleDetails = schedule.scheduleDetails;

              if (Array.isArray(scheduleDetails)) {
                for (const detail of scheduleDetails) {
                  if (detail.transport?.voyageNumber === voyageNumber &&
                    detail.fromLocation?.date === formattedDate) {
                    serviceName = detail.serviceName || "";
                    break;
                  }
                }
              }
            }
          }
        }
      }

      const allCharges = [
        ...sailingData.priceDetails.freightCharges,
        ...sailingData.priceDetails.originCharges,
        ...sailingData.priceDetails.destinationCharges
      ];

      const totalChargesByBasis = await calculateTotalByBasis(allCharges);

      const gp20 = Math.round(totalChargesByBasis['Container\n20 Dry Standard']);
      const gp40 = Math.round(totalChargesByBasis['Container\n40 Dry Standard']);
      const hq40 = Math.round(totalChargesByBasis['Container\n40 Dry High']);

      let startPort = portMap[startPortCode[0].toUpperCase()] || startPortCode[0].toUpperCase();
      const endPort = portMap[endPortCode[0].toUpperCase()] || endPortCode[0].toUpperCase();

      const routeName = routeNameMap[endPort] || "";
      let startPortPier = "";

      if (startPort === "SHANGHAI") {
        startPortPier = "YANGSHAN"
      } else if (startPort === "SHEKOU") {
        startPort = "SHENZHEN"
        startPortPier = "SHEKOU"
      } else if (startPort === "YANTIAN") {
        startPort = "SHENZHEN"
        startPortPier = "YANTIAN"
      }

      if (gp20 !== 0 && serviceName && serviceName.trim() !== "") {
        results.push({
          startPort: startPort,
          endPort: endPort,
          shipCompany: "MAERSK",
          transferPort: transferPort,
          startPortPier: startPortPier,
          endPortPier: "",
          routeName: routeName,
          code: serviceName,
          overTime: "",
          use: 0,
          firstSupply: "上海泛远国际货运代理有限公司",
          remark: "",
          remarkOp: vesselVoyage,
          range: range,
          sailingDay: formattedDate,
          startTime: formattedDeparture,
          schedule: dateOfWeek,
          gp20: gp20,
          gp40: gp40,
          hq40: hq40,
          uid: 4433
        });
      }
    }
  }

  const groupedByRoute = results.reduce((acc, current) => {
    const routeName = current.routeName;
    if (!acc[routeName]) {
      acc[routeName] = [];
    }
    acc[routeName].push(current);
    return acc;
  }, {});

  for (const [routeName, routeData] of Object.entries(groupedByRoute)) {
    if (routeName && routeData.length > 0) {
      try {
        const response = await axios.post('https://www.dadaex.cn/api/interface/freight/saveBychrome',
          { results: routeData }
        );
        console.log(`Data sent successfully for route ${routeName}:`, response.data);
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        console.error(`Error processing route ${routeName}:`, error.message);
      }
    }
  }

  return results;
}

module.exports = {
  convertMSK
}; 