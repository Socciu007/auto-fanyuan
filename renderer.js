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

let destinationsYantian = [
  "Fos sur Mer (Bouches-du-Rhone), France",
  "Gdansk, Poland"
];

let fromLocations = [
  "Shanghai (Shanghai), China",
  "Shekou (Guangdong), China",
  "Yantian (Guangdong), China"
];

function initializeTagsInput() {
  const input = document.getElementById('toLocation');
  const tagsDisplay = document.getElementById('tags-display');
  const suggestionsDiv = document.getElementById('suggestions');
  let debounceTimer;

  // Handle input to display suggestions
  input.addEventListener('input', async function () {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      const query = this.value.trim();

      if (query.length < 2) {
        suggestionsDiv.style.display = 'none';
        return;
      }

      try {
        const cities = await window.electronAPI.fetchPortSuggestions(query);
        console.log('Received cities:', cities); // Debug received data
        showSuggestions(cities);
      } catch (error) {
        console.error('Error fetching suggestions:', error);
        showSuggestions([]); // Hiển thị Not found khi có lỗi
      }
    }, 300);
  });

  // Function to display suggestions
  function showSuggestions(cities) {
    suggestionsDiv.innerHTML = '';
    let firstItem = null;

    if (!cities || !Array.isArray(cities) || cities.length === 0) {
      const notFoundDiv = document.createElement('div');
      notFoundDiv.className = 'suggestion-item not-found';
      notFoundDiv.textContent = 'Not found';
      suggestionsDiv.appendChild(notFoundDiv);
      suggestionsDiv.style.display = 'block';
      return;
    }

    cities.forEach((city, index) => {
      if (city && city.cityName && city.countryName) {
        const div = document.createElement('div');
        div.className = 'suggestion-item';
        if (index === 0) {
          div.className += ' selected';
          firstItem = div;
        }

        // Format location with regionName if available
        let locationText = city.cityName;
        if (city.regionName) {
          locationText += ` (${city.regionName})`;
        }
        locationText += `, ${city.countryName}`;

        div.textContent = locationText;

        div.addEventListener('click', () => {
          addDestination(locationText);
        });

        div.addEventListener('mouseover', () => {
          const selected = suggestionsDiv.querySelector('.selected');
          if (selected) selected.classList.remove('selected');
          div.classList.add('selected');
        });

        suggestionsDiv.appendChild(div);
      }
    });

    suggestionsDiv.style.display = 'block';
  }

  function addDestination(value) {
    if (value) {
      destinations.push(value);
      const tagElement = document.createElement('span');
      tagElement.className = 'tag';
      tagElement.innerHTML = `
        ${value}
        <span class="tag-close">&times;</span>
      `;

      tagElement.querySelector('.tag-close').addEventListener('click', function () {
        const index = destinations.indexOf(value);
        if (index > -1) {
          destinations.splice(index, 1);
        }
        tagElement.remove();
      });

      tagsDisplay.appendChild(tagElement);
      input.value = '';
      suggestionsDiv.style.display = 'none';
    }
  }

  // Handle Enter to add tag
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const selected = suggestionsDiv.querySelector('.selected');
      if (selected && !selected.classList.contains('not-found')) {
        addDestination(selected.textContent);
      }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = suggestionsDiv.querySelectorAll('.suggestion-item:not(.not-found)');
      const selected = suggestionsDiv.querySelector('.selected');
      let nextIndex = 0;

      items.forEach((item, index) => {
        if (item === selected) {
          if (e.key === 'ArrowDown') {
            nextIndex = (index + 1) % items.length;
          } else {
            nextIndex = (index - 1 + items.length) % items.length;
          }
        }
      });

      if (selected) selected.classList.remove('selected');
      items[nextIndex].classList.add('selected');
    }
  });

  // Hide suggestions when clicking outside
  document.addEventListener('click', (e) => {
    if (!suggestionsDiv.contains(e.target) && e.target !== input) {
      suggestionsDiv.style.display = 'none';
    }
  });
}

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


// async function playRecordedOOCL() {
//   try {
//     var formData = {
//       fromLocation: "Shanghai, China",
//       toLocations: "Singapore, Singapore",
//     };
//     await window.electronAPI.minimizeWindow();
//     await new Promise(resolve => setTimeout(resolve, 1000));
//     await window.electronAPI.playAllActionsOOCL(formData);
//   } catch (err) {
//     console.error('Failed to play recorded actions:', err);
//   }
// }