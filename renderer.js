// Shanghai Port
// 上海港
let destinations = [
  "Alexandria Dekheila, Egypt",
  "Antwerp (Antwerp), Belgium",
  "Ashdod, Israel",
  "Barcelona, Spain",
  "Birgunj, Nepal",
  "Bremerhaven (Bremen), Germany",
  "Cape Town (Western Cape), South Africa",
  "Colombo, Sri Lanka",
  "Damietta, Egypt",
  "Durban (KwaZulu-Natal), South Africa",
  "Felixstowe, United Kingdom",
  "Gdansk, Poland",
  "Iquique, Chile",
  "Jebel Ali, United Arab Emirates",
  "Karachi, Pakistan",
  "Guayaquil Urban Perimeter, Ecuador",
  "Le Havre (Seine-Maritime), France",
  "Limassol, Cyprus",
  "Mersin, Turkey",
  "Jawaharlal Nehru (MAHARASHTRA), India",
  "Port Said, Egypt",
  "Rotterdam (Zuid-Holland), Netherlands",
  "Southampton (Massachusetts), United States",
  "Port Said East, Egypt",
];

// Shekou Port
// 蛇口港
let destinationsShekou = [
  "Genoa (Genova), Italy",
  "Istanbul, Turkey",
  "Poti, Georgia",
  "Haifa, Israel",
  "Gemlik, Turkey",
  "Koper, Slovenia",
  "Piraeus, Greece",
  "Rijeka, Croatia",
  "Limassol, Cyprus",
  "Dublin, Ireland",
  "Lisbon, Portugal",
  "Bremerhaven (Bremen), Germany"
];

// Yantian Port
// 盐田港
let destinationsYantian = [
  "Fos sur Mer (Bouches-du-Rhone), France",
  "Gdansk, Poland"
];

// 出发地
let fromLocations = [
  "Shanghai (Shanghai), China",
  "Shekou (Guangdong), China",
  "Yantian (Guangdong), China"
];

async function playRecorded() {
  try {
    for (const fromLocation of fromLocations) {
      let toLocations;
      if (fromLocation.includes("Shanghai")) {
        toLocations = destinations;
      } else if (fromLocation.includes("Shekou")) {
        toLocations = destinationsShekou;
      } else if (fromLocation.includes("Yantian")) {
        toLocations = destinationsYantian;
      }
      var formData = {
        fromLocation: fromLocation,
        toLocations: toLocations,
        cargoType: document.getElementById("cargoType").value,
        weight: document.getElementById("weight").value,
        date: new Date().toISOString().split('T')[0],
      };
      await window.electronAPI.minimizeWindow();
      await new Promise(resolve => setTimeout(resolve, 1000));
      await window.electronAPI.playAllActions(formData);
    }
  } catch (err) {
    console.error('Failed to play recorded actions:', err);
  }
}

window.electronAPI.onAutoStart(() => {
  playRecorded();
});
