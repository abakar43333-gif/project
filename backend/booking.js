const selectedFlight = JSON.parse(sessionStorage.getItem("selectedFlight") || "null");
const flightSummary = document.getElementById("selectedFlight");
const bookingForm = document.getElementById("bookingForm");
const passengerForms = document.getElementById("passengerForms");
const bookingError = document.getElementById("bookingError");

function showError(message) {
    bookingError.textContent = message;
    bookingError.scrollIntoView({ behavior: "smooth", block: "center" });
}

function addLine(parent, label, value) {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = label + " ";
    p.append(strong, document.createTextNode(value));
    parent.appendChild(p);
}

function field(id, label, type, extra = {}) {
    const wrap = document.createDocumentFragment();
    const l = document.createElement("label");
    l.htmlFor = id;
    l.textContent = label;
    let input;
    if (type === "select") {
        input = document.createElement("select");
        extra.options.forEach(([value, text]) => {
            const o = document.createElement("option");
            o.value = value;
            o.textContent = text;
            input.appendChild(o);
        });
    } else {
        input = document.createElement("input");
        input.type = type;
        if (extra.placeholder) input.placeholder = extra.placeholder;
        if (extra.max) input.max = extra.max;
    }
    input.id = id;
    input.required = true;
    wrap.append(l, input);
    return wrap;
}

if (!selectedFlight) {
    flightSummary.textContent = "No flight selected. Please search for a flight first.";
    bookingForm.hidden = true;
} else {
    const h = document.createElement("h2");
    h.textContent = "Selected Flight";
    flightSummary.appendChild(h);
    addLine(flightSummary, "Airline:", selectedFlight.airline);
    addLine(flightSummary, "Outbound:", `${selectedFlight.departure} → ${selectedFlight.arrival} (${selectedFlight.departureTime ? new Date(selectedFlight.departureTime).toLocaleString() : "-"})`);
    if (selectedFlight.returnLeg) {
        const r = selectedFlight.returnLeg;
        addLine(flightSummary, "Return:", `${r.departure} → ${r.arrival} (${new Date(r.departureTime).toLocaleString()})`);
    }
    addLine(flightSummary, "Cabin:", (selectedFlight.cabinClass || "economy").replace("_", " "));
    addLine(flightSummary, "Price:", `${selectedFlight.price} ${selectedFlight.currency}`);

    const count = selectedFlight.passengerCount || 1;
    const today = new Date().toISOString().split("T")[0];
    for (let i = 0; i < count; i++) {
        const box = document.createElement("fieldset");
        const legend = document.createElement("legend");
        legend.textContent = `Passenger ${i + 1}`;
        box.appendChild(legend);
        box.append(
            field(`title${i}`, "Title", "select", { options: [["mr", "Mr"], ["ms", "Ms"], ["mrs", "Mrs"], ["miss", "Miss"], ["dr", "Dr"]] }),
            field(`gender${i}`, "Gender (as on passport)", "select", { options: [["m", "Male"], ["f", "Female"]] }),
            field(`firstName${i}`, "First Name", "text"),
            field(`lastName${i}`, "Last Name", "text"),
            field(`dob${i}`, "Date of Birth", "date", { max: today }),
            field(`email${i}`, "Email Address", "email"),
            field(`phone${i}`, "Phone Number", "tel", { placeholder: "+250788123456" })
        );
        passengerForms.appendChild(box);
    }
}

bookingForm.addEventListener("submit", (event) => {
    event.preventDefault();
    bookingError.textContent = "";
    if (!selectedFlight) return;

    const passengers = [];
    for (let i = 0; i < (selectedFlight.passengerCount || 1); i++) {
        const v = (id) => document.getElementById(id + i).value.trim();
        const phone = v("phone").replace(/[\s-]/g, "");
        if (!/^\+\d{7,15}$/.test(phone)) {
            showError(`Passenger ${i + 1}: phone must start with + and the country code (e.g. +250788123456).`);
            return;
        }
        passengers.push({
            title: v("title"), gender: v("gender"),
            firstName: v("firstName"), lastName: v("lastName"),
            dateOfBirth: v("dob"), email: v("email"), phone
        });
    }
    sessionStorage.setItem("passengerDetails", JSON.stringify(passengers));
    window.location.href = "checkout.html";
});
