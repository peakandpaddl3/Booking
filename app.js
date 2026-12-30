const CONFIG = {
  facilityName: "Peak and Paddle",
  address: "Sitio Bali-Bali, Brgy. Poblacion, Compostela, Cebu",
  hourlyRate: 300,
  serviceCharge: 5,
  openHour: 5,
  closeHour: 23,
  disabledHours: [],
  courts: ["Court 1", "Court 2"],
  supabaseUrl: "https://fkvtxsyozilpuheexjio.supabase.co",
  supabaseAnonKey: "sb_publishable_ccBH2mBZycjN6RVicoy_7A_eu_Rs0ZI",
  gcashNumber: "0917 123 4567",
  gcashName: "Peak and Paddle",
  gcashQrImage: "gcash-qr.png",
  bankName: "BDO / InstaPay",
  bankAccountNum: "",
  bankAccountName: "Peak and Paddle",
  bankQrImage: "",
  promoBundles: [],
  timeRates: [],
  emailWebhookUrl: "https://script.google.com/macros/s/AKfycbxzCqiNFtUzzQRfRBAtOTwbnC_Ip_WWbf07aqVE8vWwV_hZTE6FST0xc1SAfyZDdxUwGA/exec"

};

let selectedCourts = [];
let dateOffset = 0;
let selectedDateStr = "";
let selectedSlots = [];
let bookedSlots = [];
let selectedPayMethod = "GCash";

function formatHour(h) {
  const period = h >= 12 && h < 24 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${period}`;
}

function getRateForHour(h) {
  const match = (CONFIG.timeRates || []).find(r => h >= Number(r.startHour) && h < Number(r.endHour));
  return match ? Number(match.rate) : Number(CONFIG.hourlyRate);
}

function getHourFromSlotLabel(label) {
  for (let h = CONFIG.openHour; h < CONFIG.closeHour; h++) {
    if (`${formatHour(h)} - ${formatHour(h + 1)}` === label) return h;
  }
  return -1;
}

function getRateForSlotLabel(label) {
  const h = getHourFromSlotLabel(label);
  return h >= 0 ? getRateForHour(h) : Number(CONFIG.hourlyRate);
}

async function applyBannerSettings() {
  try {
    const res = await fetch(`${CONFIG.supabaseUrl}/rest/v1/site_settings?id=eq.1`, {
      headers: { apikey: CONFIG.supabaseAnonKey, Authorization: `Bearer ${CONFIG.supabaseAnonKey}` }
    });
    const data = await res.json();
    if (data && data[0]) {
      const s = data[0];
      const header = document.getElementById("main-header");
      if (header) {
        if (window.innerWidth < 640) {
          header.style.height = "190px";
          header.style.backgroundSize = "cover";
          header.style.backgroundPosition = "center 45%";
          header.style.padding = "16px 20px";
        } else {
          header.style.backgroundSize = `${s.banner_zoom}% auto`;
          header.style.backgroundPosition = `${s.banner_x}% ${s.banner_y}%`;
          header.style.height = `${s.banner_height}px`;
        }
      }
      if (s.hourly_rate) {
        CONFIG.hourlyRate = Number(s.hourly_rate);
        const rateEl = document.getElementById("ui-rate");
        if (rateEl) rateEl.textContent = `₱${CONFIG.hourlyRate.toLocaleString()} / hr base`;
      }
      if (s.service_charge !== undefined && s.service_charge !== null) {
        CONFIG.serviceCharge = Number(s.service_charge);
      }
      if (s.gcash_number) CONFIG.gcashNumber = s.gcash_number;
      if (s.gcash_name) CONFIG.gcashName = s.gcash_name;
      if (s.gcash_qr_data) CONFIG.gcashQrImage = s.gcash_qr_data;
      if (s.bank_name) CONFIG.bankName = s.bank_name;
      if (s.bank_account_num) CONFIG.bankAccountNum = s.bank_account_num;
      if (s.bank_account_name) CONFIG.bankAccountName = s.bank_account_name;
      if (s.bank_qr_data) CONFIG.bankQrImage = s.bank_qr_data;
      if (Array.isArray(s.promo_bundles)) CONFIG.promoBundles = s.promo_bundles;
      if (Array.isArray(s.time_rates)) CONFIG.timeRates = s.time_rates;
      if (s.open_hour !== undefined && s.open_hour !== null) CONFIG.openHour = Number(s.open_hour);
      if (s.close_hour !== undefined && s.close_hour !== null) CONFIG.closeHour = Number(s.close_hour);
      if (Array.isArray(s.disabled_hours)) CONFIG.disabledHours = s.disabled_hours.map(Number);

      const hoursEl = document.getElementById("ui-hours");
      if (hoursEl) hoursEl.textContent = `Open Daily ${formatHour(CONFIG.openHour)} - ${formatHour(CONFIG.closeHour)}`;
      renderSlots();
      updateTotal();
    }
  } catch (e) {
    console.error("Settings load error:", e);
  }
}

function init() {
  const nameEl = document.getElementById("ui-name");
  const addrEl = document.getElementById("ui-address");
  const hoursEl = document.getElementById("ui-hours");
  const rateEl = document.getElementById("ui-rate");

  if (nameEl) nameEl.textContent = CONFIG.facilityName;
  if (addrEl) addrEl.textContent = CONFIG.address;
  if (hoursEl) hoursEl.textContent = `Open Daily ${formatHour(CONFIG.openHour)} - ${formatHour(CONFIG.closeHour)}`;
  if (rateEl) rateEl.textContent = `₱${CONFIG.hourlyRate.toLocaleString()} / hr base`;

  renderCourts();
  applyBannerSettings();
}
function renderCourts() {
  const box = document.getElementById("court-list");
  box.innerHTML = "";
  CONFIG.courts.forEach(c => {
    const active = selectedCourts.includes(c);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = active
      ? "py-3 px-5 rounded-full font-semibold text-sm bg-[#18231c] text-white shadow-md transition"
      : "py-3 px-5 rounded-full font-semibold text-sm bg-white text-[#18231c] shadow-sm hover:bg-gray-50 transition";
    btn.textContent = c;
    btn.onclick = () => {
      if (active) {
        selectedCourts = selectedCourts.filter(item => item !== c);
      } else {
        selectedCourts.push(c);
      }
      selectedSlots = [];
      renderCourts();

      if (selectedCourts.length > 0) {
        renderDates();
        document.getElementById("step-2").style.display = "block";
        if (selectedDateStr) {
          loadBookedSlots();
          document.getElementById("step-3").style.display = "block";
        }
      } else {
        document.getElementById("step-2").style.display = "none";
        document.getElementById("step-3").style.display = "none";
      }
      updateTotal();
    };
    box.appendChild(btn);
  });
}

function renderDates() {
  const box = document.getElementById("date-list");
  box.innerHTML = "";
  const today = new Date();
  for (let i = 0; i < 5; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + dateOffset + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const active = iso === selectedDateStr;

    const card = document.createElement("div");
    card.className = active
      ? "bg-[#18231c] text-white rounded-2xl py-3 px-2 text-center cursor-pointer shadow-md"
      : "bg-white text-[#18231c] rounded-2xl py-3 px-2 text-center cursor-pointer shadow-sm hover:bg-gray-50";
    card.innerHTML = `<div class="text-xl font-bold">${String(d.getDate()).padStart(2, "0")}</div><div class="text-xs opacity-75">${d.toLocaleDateString("en-US", { weekday: "short" })}</div>`;
    card.onclick = () => {
      selectedDateStr = iso;
      selectedSlots = [];
      renderDates();
      loadBookedSlots();
      document.getElementById("step-3").style.display = "block";
      updateTotal();
    };
    box.appendChild(card);
  }
}

async function loadBookedSlots() {
  bookedSlots = [];
  if (!selectedCourts.length || !selectedDateStr) return renderSlots();
  try {
    const courtFilter = `(${selectedCourts.map(c => `"${c}"`).join(",")})`;
    const url = `${CONFIG.supabaseUrl}/rest/v1/bookings?select=time_slot&court_name=in.${encodeURIComponent(courtFilter)}&booking_date=eq.${selectedDateStr}`;
    const res = await fetch(url, {
      headers: {
        apikey: CONFIG.supabaseAnonKey,
        Authorization: `Bearer ${CONFIG.supabaseAnonKey}`
      }
    });
    if (res.ok) {
      const data = await res.json();
      bookedSlots = data.map(r => r.time_slot);
    }
  } catch (e) {
    console.error("Could not load slots:", e);
  }
  renderSlots();
}

function renderSlots() {
  const box = document.getElementById("time-grid");
  if (!box) return;
  box.innerHTML = "";
  for (let h = CONFIG.openHour; h < CONFIG.closeHour; h++) {
    if ((CONFIG.disabledHours || []).includes(h)) continue;

    const label = `${formatHour(h)} - ${formatHour(h + 1)}`;
    const isBooked = bookedSlots.includes(label);
    const isSelected = selectedSlots.includes(label);

    const el = document.createElement("div");
    el.textContent = label;
    if (isBooked) {
      el.className = "py-3 px-2 rounded-xl text-xs font-semibold text-center bg-gray-200 text-gray-400 line-through cursor-not-allowed";
    } else if (isSelected) {
      el.className = "py-3 px-2 rounded-xl text-xs font-semibold text-center bg-[#18231c] text-white shadow-md cursor-pointer";
    } else {
      el.className = "py-3 px-2 rounded-xl text-xs font-semibold text-center bg-white text-[#18231c] shadow-sm hover:border-[#18231c] border border-transparent cursor-pointer";
    }

    if (!isBooked) {
      el.onclick = () => {
        selectedSlots = isSelected ? selectedSlots.filter(s => s !== label) : [...selectedSlots, label];
        renderSlots();
        updateTotal();
      };
    }
    box.appendChild(el);
  }
}
function calculateBookingCost(totalCourtHours) {
  const courtCount = selectedCourts.length;
  const fee = totalCourtHours * Number(CONFIG.serviceCharge || 0)

  let standardTotal = 0;
  selectedSlots.forEach(label => {
    standardTotal += getRateForSlotLabel(label) * courtCount;
  });

  const activePromos = (CONFIG.promoBundles || [])
    .filter(p => p.active && p.hours > 0 && p.price > 0)
    .sort((a, b) => b.hours - a.hours);

  if (!activePromos.length || totalCourtHours === 0) {
    return { total: standardTotal + fee, appliedNames: [], fee };
  }

  let unbundledSlots = selectedSlots.map(label => ({
    hour: getHourFromSlotLabel(label),
    rate: getRateForSlotLabel(label)
  }));

  let perCourtBundleCost = 0;
  let perCourtApplied = [];

  for (const promo of activePromos) {
    const hasStart = promo.startHour !== undefined && promo.startHour !== "" && promo.startHour !== null;
    const hasEnd = promo.endHour !== undefined && promo.endHour !== "" && promo.endHour !== null;

    while (true) {
      const eligible = unbundledSlots.filter(s =>
        (!hasStart || s.hour >= Number(promo.startHour)) &&
        (!hasEnd || s.hour < Number(promo.endHour))
      );

      if (eligible.length < promo.hours) break;

      eligible.sort((a, b) => b.rate - a.rate);
      const chosen = eligible.slice(0, promo.hours);

      perCourtBundleCost += Number(promo.price);
      perCourtApplied.push(promo.name);

      chosen.forEach(item => {
        const removeIdx = unbundledSlots.indexOf(item);
        if (removeIdx > -1) unbundledSlots.splice(removeIdx, 1);
      });
    }
  }

  if (perCourtApplied.length > 0) {
    const leftoverCost = unbundledSlots.reduce((sum, s) => sum + s.rate, 0);
    const totalBundleCost = (perCourtBundleCost + leftoverCost) * courtCount;

    if (totalBundleCost <= standardTotal) {
      const displayNames = courtCount > 1
        ? perCourtApplied.map(n => `${n} ×${courtCount}`)
        : perCourtApplied;
      return { total: totalBundleCost + fee, appliedNames: displayNames, fee };
    }
  }

  return { total: standardTotal + fee, appliedNames: [], fee };
}

function updateTotal() {
  const courtCount = selectedCourts.length;
  const slotCount = selectedSlots.length;
  const totalCourtHours = courtCount * slotCount;
  const { total, appliedNames } = calculateBookingCost(totalCourtHours);

  const promoBadge = appliedNames.length
    ? ` <span style="color:#16a34a; font-weight:700;">(${appliedNames.join(" + ")} applied!)</span>`
    : "";

  document.getElementById("ui-hours-count").innerHTML =
    `${slotCount} ${slotCount === 1 ? "hr" : "hrs"} × ${courtCount} ${courtCount === 1 ? "court" : "courts"}${promoBadge}`;
  document.getElementById("ui-total").textContent = `₱${total.toLocaleString()}`;

  const step4 = document.getElementById("step-4");
  const reviewBtn = document.getElementById("review-btn");
  if (step4) step4.style.display = totalCourtHours > 0 ? "block" : "none";
  if (reviewBtn) reviewBtn.style.display = totalCourtHours > 0 ? "block" : "none";
}

document.getElementById("prev-days").onclick = () => { if (dateOffset > 0) { dateOffset--; renderDates(); } };
document.getElementById("next-days").onclick = () => { dateOffset++; renderDates(); };

window.switchPaymentTab = function(method) {
  selectedPayMethod = method;
  const gcashTab = document.getElementById("tab-gcash");
  const bankTab = document.getElementById("tab-bank");
  const gcashPanel = document.getElementById("panel-gcash");
  const bankPanel = document.getElementById("panel-bank");
  const refLabel = document.getElementById("ref-input-label");
  const refInput = document.getElementById("modal-gcash-ref");

  if (method === "GCash") {
    gcashTab.style.background = "#18231c";
    gcashTab.style.color = "#ffffff";
    bankTab.style.background = "#f3f4f6";
    bankTab.style.color = "#18231c";
    gcashPanel.style.display = "block";
    bankPanel.style.display = "none";
    refLabel.textContent = "GCash Reference No. *";
    refInput.placeholder = "Enter 13-digit GCash Ref No.";
  } else {
    bankTab.style.background = "#18231c";
    bankTab.style.color = "#ffffff";
    gcashTab.style.background = "#f3f4f6";
    gcashTab.style.color = "#18231c";
    gcashPanel.style.display = "none";
    bankPanel.style.display = "block";
    refLabel.textContent = `${CONFIG.bankName || "Bank"} Reference No. *`;
    refInput.placeholder = "Enter Bank / InstaPay Reference No.";
  }
};

document.getElementById("review-btn").onclick = () => {
  const name = document.getElementById("full-name").value.trim();
  const contact = document.getElementById("contact-no").value.trim();
  const email = document.getElementById("email").value.trim();
  if (!selectedCourts.length || !selectedSlots.length) return alert("Please select at least one court and time slot.");
  if (!name || !contact || !email) return alert("Please enter your Full Name, Contact Number, and Email Address.");

  selectedPayMethod = "GCash";
  const { total, appliedNames, fee } = calculateBookingCost(selectedCourts.length * selectedSlots.length);
  const courtsLabel = [...selectedCourts].sort().join(" & ");
  const hasBank = Boolean(CONFIG.bankQrImage || CONFIG.bankAccountNum);

  document.getElementById("modal-title").textContent = "Review & Complete Payment";
  document.getElementById("modal-body").innerHTML = `
    <div style="font-size:0.88rem; margin-bottom:14px;">
      <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;">
        <span style="color:#6b7280;">Court(s) & Date</span><strong>${courtsLabel} &bull; ${selectedDateStr}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;">
        <span style="color:#6b7280;">Time</span><strong style="text-align:right;">${selectedSlots.join("<br>")}</strong>
      </div>
      ${appliedNames.length ? `<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;"><span style="color:#16a34a;">Promo Applied</span><strong style="color:#16a34a;">${appliedNames.join(" + ")}</strong></div>` : ""}
      ${fee > 0 ? `<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;"><span style="color:#6b7280;">Service Charge</span><strong>₱${fee.toLocaleString()}</strong></div>` : ""}
      <div style="display:flex; justify-content:space-between; padding:8px 0; font-size:1rem;">
        <span style="color:#6b7280;">Amount Due</span><strong>₱${total.toLocaleString()}</strong>
      </div>
    </div>

    ${hasBank ? `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
        <button type="button" id="tab-gcash" onclick="switchPaymentTab('GCash')" style="padding:8px; border-radius:999px; font-size:0.8rem; font-weight:700; border:none; cursor:pointer; background:#18231c; color:#ffffff;">GCash</button>
        <button type="button" id="tab-bank" onclick="switchPaymentTab('Bank')" style="padding:8px; border-radius:999px; font-size:0.8rem; font-weight:700; border:none; cursor:pointer; background:#f3f4f6; color:#18231c;">${CONFIG.bankName || "Bank QR"}</button>
      </div>
    ` : ""}

    <div id="panel-gcash" style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:14px; padding:14px; text-align:center; margin-bottom:12px;">
      <p style="font-size:0.8rem; font-weight:700; color:#1e40af; margin-bottom:6px;">Scan QR or Send via GCash</p>
      <img src="${CONFIG.gcashQrImage}" alt="GCash QR Code" style="width:150px; height:150px; object-fit:contain; margin:0 auto 8px; border-radius:10px; background:#fff; padding:6px;" />
      <p style="font-size:0.85rem; font-weight:700; color:#18231c;">${CONFIG.gcashNumber}</p>
      <p style="font-size:0.78rem; color:#4b5563;">${CONFIG.gcashName}</p>
    </div>

    <div id="panel-bank" style="display:none; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; padding:14px; text-align:center; margin-bottom:12px;">
      <p style="font-size:0.8rem; font-weight:700; color:#166534; margin-bottom:6px;">Scan QR or Transfer via ${CONFIG.bankName || "Bank"}</p>
      ${CONFIG.bankQrImage ? `<img src="${CONFIG.bankQrImage}" alt="Bank QR Code" style="width:150px; height:150px; object-fit:contain; margin:0 auto 8px; border-radius:10px; background:#fff; padding:6px;" />` : ""}
      ${CONFIG.bankAccountNum ? `<p style="font-size:0.85rem; font-weight:700; color:#18231c;">${CONFIG.bankAccountNum}</p>` : ""}
      <p style="font-size:0.78rem; color:#4b5563;">${CONFIG.bankAccountName}</p>
    </div>

    <div>
      <label id="ref-input-label" style="display:block; font-size:0.78rem; font-weight:600; color:#374151; margin-bottom:4px;">GCash Reference No. *</label>
      <input id="modal-gcash-ref" type="text" placeholder="Enter 13-digit GCash Ref No." style="width:100%; padding:9px 12px; border:1px solid #d1d5db; border-radius:8px; font-size:0.88rem;" />
    </div>`;
  document.getElementById("modal-actions").classList.remove("hidden");
  document.getElementById("modal").classList.remove("hidden");
};

document.getElementById("close-modal").onclick = () => document.getElementById("modal").classList.add("hidden");

document.getElementById("confirm-btn").onclick = async () => {
  const gcashRef = document.getElementById("modal-gcash-ref") ? document.getElementById("modal-gcash-ref").value.trim() : "";
  if (!gcashRef) {
    alert("Please enter your Reference Number before confirming your booking.");
    return;
  }

  const btn = document.getElementById("confirm-btn");
  btn.disabled = true;
  btn.textContent = "Saving...";
  const name = document.getElementById("full-name").value.trim();
  const contact = document.getElementById("contact-no").value.trim();
  const email = document.getElementById("email").value.trim();
  const { total, appliedNames } = calculateBookingCost(selectedCourts.length * selectedSlots.length);
  const promoNote = appliedNames.length ? `Promo: ${appliedNames.join(" + ")}` : "";
  const payLabel = selectedPayMethod === "Bank" ? `${CONFIG.bankName || "Bank"} Ref` : "GCash Ref";
  const notes = [`${payLabel}: ${gcashRef}`, promoNote].filter(Boolean).join(" | ");

  const totalRows = selectedCourts.length * selectedSlots.length;
  const perSlotAmount = Math.round((total / totalRows) * 100) / 100;

  const rows = [];
  selectedCourts.forEach(court => {
    selectedSlots.forEach(slot => {
      rows.push({
        court_name: court,
        booking_date: selectedDateStr,
        time_slot: slot,
        full_name: name,
        contact_no: contact,
        email,
        notes,
        total_amount: perSlotAmount,
        status: "pending"
      });
    });
  });

  const res = await fetch(`${CONFIG.supabaseUrl}/rest/v1/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: CONFIG.supabaseAnonKey,
      Authorization: `Bearer ${CONFIG.supabaseAnonKey}`,
      Prefer: "return=minimal"
    },
    body: JSON.stringify(rows)
  });

  if (!res.ok) {
    alert("Sorry, one of those slots was just taken or could not be saved! Please pick another.");
    btn.disabled = false;
    btn.textContent = "Confirm Booking";
    document.getElementById("modal").classList.add("hidden");
    loadBookedSlots();
    return;
  }
  
  if (CONFIG.emailWebhookUrl && CONFIG.emailWebhookUrl.startsWith("https://")) {
    fetch(CONFIG.emailWebhookUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        full_name: name,
        contact_no: contact,
        email: email,
        courts_label: [...selectedCourts].sort().join(" & "),
        booking_date: selectedDateStr,
        slots_label: selectedSlots.join(", "),
        total_amount: total.toLocaleString(),
        notes: notes
      })
    }).catch(() => {});
  }

  document.getElementById("modal-title").textContent = "Booking Confirmed!";
  document.getElementById("modal-body").innerHTML = `<p class="text-sm text-gray-600 mb-4">Thank you, <strong>${name}</strong>! Your reservation at <strong>${CONFIG.facilityName}</strong> is confirmed.</p><button onclick="location.reload()" class="w-full py-3 rounded-full bg-[#18231c] text-white font-bold">Done</button>`;
  document.getElementById("modal-actions").classList.add("hidden");
};

init();
