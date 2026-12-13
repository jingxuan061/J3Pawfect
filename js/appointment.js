/* =========================================================
   Appointment page (vanilla JavaScript)
   1. Price list   2. Helpers   3. Service selects   4. Estimate
   5. Booking summary   6. Extra validation   7. Submit
   ========================================================= */
(function () {
  "use strict";

  const form = document.getElementById("appointment-form");
  if (!form) return;   // not the appointment page

  /* ---------- 1. PRICE LIST (fictional placeholders: edit the numbers here) ---------- */
    const SERVICES = [
    {
      id: "sitting",
      name: "Pet Sitting",
      price: 60,
      priceLabel: "RM 60 per visit"
    },
    {
      id: "grooming",
      name: "Pet Washing & Grooming",
      price: 90,
      priceLabel: "From RM 90"
    },
    {
      id: "boarding",
      name: "Pet Boarding",
      price: 50,
      priceLabel: "From RM 50 per night"
    },
    {
      id: "hotel",
      name: "Pet Hotel",
      price: 80,
      priceLabel: "From RM 80 per night"
    },
    {
      id: "cleaning",
      name: "Pet Room Cleaning",
      price: 80,
      priceLabel: "RM 80 per session"
    },
    {
      id: "training",
      name: "Pet Training",
      price: 60,
      priceLabel: "From RM 60 per session"
    }
  ];

  /* ---------- 2. HELPERS ---------- */
  const $ = function (id) { return document.getElementById(id); };
  const mainSelect  = $("mainService");
  const extraSelect = $("extraService");
  const meetMethods = form.querySelectorAll('input[name="meetMethod"]');
  const pickupAddress = $("pickupAddress");
  const dateInput   = $("date");
  const timeInput   = $("time");
  const ageInput    = $("petAge");

  function findService(id) {
    return SERVICES.find(function (s) { return s.id === id; });
  }
  function money(amount) { return "RM " + amount; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function capitalise(word) { return word ? word.charAt(0).toUpperCase() + word.slice(1) : ""; }

  // Today's date as YYYY-MM-DD in the visitor's own time zone
  function todayString() {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /* ---------- 3. FILL THE SERVICE DROPDOWNS ---------- */
  function fillServiceSelect(select, placeholder) {
    select.innerHTML = "";
    const first = document.createElement("option");
    first.value = "";
    first.textContent = placeholder;
    select.appendChild(first);

    SERVICES.forEach(function (s) {
      const option = document.createElement("option");
      option.value = s.id;
      option.textContent = s.name + " (" + s.priceLabel + ")";
      select.appendChild(option);
    });
  }
  fillServiceSelect(mainSelect, "Select a service");
  fillServiceSelect(extraSelect, "No Additional Service");   // first option = the default, so it is optional

  // Block dates in the past
  dateInput.min = todayString();

  // Show the location dropdown only when someone meets us in person,
  // and the address box only when "Other Address" is chosen. Hidden fields are emptied.
  function updateMeeting() {
  // Find the selected meeting method
  const selected = form.querySelector('input[name="meetMethod"]:checked');

  const method = selected ? selected.value : "";

  // Address is needed for pickup or another meeting location
  const needsAddress = method === "pickup" || method === "other";

  // Enable or disable the address field
  pickupAddress.disabled = !needsAddress;

  // Require an address only when it is needed
  pickupAddress.required = needsAddress;

  // Clear the address when the user chooses to bring the pet to our store
  if (!needsAddress) {
    pickupAddress.value = "";
  }
}

  // The extra service can never be the same as the main service
  function blockDuplicateService() {
    Array.from(extraSelect.options).forEach(function (option) {
      option.disabled = option.value !== "" && option.value === mainSelect.value;
    });
    if (extraSelect.value !== "" && extraSelect.value === mainSelect.value) {
      extraSelect.value = "";
    }
  }

  /* ---------- 4. ESTIMATED TOTAL ---------- */
  function updateEstimate() {
  const main = findService(mainSelect.value);
  const extra = findService(extraSelect.value);

  const lines = $("estimateLines");
  const hint = $("estimateHint");
  lines.innerHTML = "";

  function addLine(service) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const price = document.createElement("span");

    name.textContent = service.name;
    price.textContent = service.priceLabel;

    li.appendChild(name);
    li.appendChild(price);
    lines.appendChild(li);
  }

  if (main) addLine(main);
  if (extra) addLine(extra);

  if (!main) {
    hint.textContent = "Choose a main service to see your estimate.";
    $("estimateTotal").textContent = "—";
    return null;
  }

  hint.textContent = "Prices shown are starting estimates. Final charges may vary depending on your pet's needs.";

  const total = main.price + (extra ? extra.price : 0);

  $("estimateTotal").textContent = money(total);

  return total;
}

  /* ---------- 5. BOOKING SUMMARY ---------- */
  function setSummary(id, value) {
    const el = $(id);
    el.textContent = value || "—";
    el.classList.toggle("is-empty", !value);
  }

  function formatDate(value) {
    if (!value) return "";
    const parts = value.split("-");                       // [year, month, day]
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  }
  function formatTime(value) {
    if (!value) return "";
    const parts = value.split(":");
    const d = new Date(2000, 0, 1, Number(parts[0]), Number(parts[1]));
    return d.toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" });
  }

  function updateSummary(total) {
    const f = form.elements;
    const main  = findService(mainSelect.value);
    const extra = findService(extraSelect.value);

    setSummary("sum-title", f.title.value);
    setSummary("sum-name",  f.fullName.value.trim());
    setSummary("sum-phone", f.phone.value.trim());
    setSummary("sum-email", f.email.value.trim());

    setSummary("sum-date", formatDate(f.date.value));
    setSummary("sum-time", formatTime(f.time.value));

    // How We Meet
    const selectedMeet = form.querySelector('input[name="meetMethod"]:checked');
    const meetText = selectedMeet
    ? selectedMeet.nextElementSibling.textContent
    : "";

    const address = pickupAddress.value.trim();
    const needsAddress = selectedMeet &&
    (selectedMeet.value === "pickup" || selectedMeet.value === "other");

    setSummary("sum-meet", meetText);
    $("sum-address-row").hidden = !needsAddress;
    setSummary("sum-address", needsAddress ? address : "");

    setSummary("sum-pet-type", capitalise(f.petType.value));
    setSummary("sum-pet-name", f.petName.value.trim());
    setSummary("sum-pet-age",  f.petAge.value ? f.petAge.value + " " + f.ageUnit.value : "");
    setSummary("sum-pet-sex",  f.petSex.value);

    setSummary("sum-main", main ? main.name : "");
    setSummary("sum-extra", extra ? extra.name : "No Additional Service");
    setSummary("sum-total", total === null ? "" : money(total));
  }

  /* ---------- 6. EXTRA VALIDATION (things HTML alone cannot check) ---------- */
  function validateExtras() {
    // Today's appointments must be later than the current time
    let timeMessage = "";
    if (dateInput.value === todayString() && timeInput.value) {
      const now = new Date();
      const nowText = pad(now.getHours()) + ":" + pad(now.getMinutes());
      if (timeInput.value <= nowText) timeMessage = "Please choose a time later than the current time.";
    }
    timeInput.setCustomValidity(timeMessage);

    // Sensible pet ages
    let ageMessage = "";
    const age = Number(ageInput.value);
    if (ageInput.value && $("ageUnit").value === "years" && age > 30) {
      ageMessage = "Please enter an age of 30 years or less.";
    } else if (ageInput.value && $("ageUnit").value === "months" && age > 60) {
      ageMessage = "For pets older than 60 months, please choose Years.";
    }
    ageInput.setCustomValidity(ageMessage);
  }

  /* ---------- Refresh everything whenever the visitor changes something ---------- */
  function refresh() {
    updateMeeting();
    blockDuplicateService();
    validateExtras();
    const total = updateEstimate();
    updateSummary(total);
    $("successMessage").hidden = true;   // old confirmation would no longer match the form
  }
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  refresh();

  /* ---------- 7. SUBMIT ---------- */
  const errorMessage = $("formError");

  // The browser fires "invalid" on each field that fails its HTML rules
  form.addEventListener("invalid", function () {
    form.classList.add("was-submitted");
    errorMessage.hidden = false;
  }, true);

  $("submitButton").addEventListener("click", validateExtras);

  // "submit" only fires when every field passed validation
  form.addEventListener("submit", function (event) {
    event.preventDefault();               // frontend only: nothing is sent anywhere
    errorMessage.hidden = true;
    $("successName").textContent = form.elements.fullName.value.trim();
    const success = $("successMessage");
    success.hidden = false;               // the form is NOT cleared, so the visitor can still review it
    success.focus({ preventScroll: true });
    success.scrollIntoView({ behavior: "smooth", block: "center" });
  });
})();
