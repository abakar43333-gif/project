const API_URL = window.SKYFLY_API_URL;
const selectedFlight = JSON.parse(sessionStorage.getItem("selectedFlight") || "null");
const passengers = JSON.parse(sessionStorage.getItem("passengerDetails") || "null");

const flightSummary = document.getElementById("flightSummary");
const passengerSummary = document.getElementById("passengerSummary");
const confirmButton = document.getElementById("confirmButton");
const checkoutStatus = document.getElementById("checkoutStatus");

function addLine(parent, label, value) {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = label + " ";
    p.append(strong, document.createTextNode(value));
    parent.appendChild(p);
}

if (!selectedFlight || !Array.isArray(passengers)) {
    checkoutStatus.textContent = "Booking information is missing. Please start again.";
    confirmButton.disabled = true;
} else {
    const fh = document.createElement("h2");
    fh.textContent = "Flight Details";
    flightSummary.appendChild(fh);
    addLine(flightSummary, "Airline:", selectedFlight.airline);
    addLine(flightSummary, "Route:", `${selectedFlight.departure} → ${selectedFlight.arrival}${selectedFlight.returnLeg ? " (round trip)" : ""}`);
    addLine(flightSummary, "Total price:", `${selectedFlight.price} ${selectedFlight.currency}`);

    const ph = document.createElement("h2");
    ph.textContent = "Passenger Details";
    passengerSummary.appendChild(ph);
    passengers.forEach((p, i) => {
        addLine(passengerSummary, `Passenger ${i + 1}:`, `${p.firstName} ${p.lastName} — ${p.email} — ${p.phone}`);
    });
}

const supabaseClient = (window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY)
    ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY)
    : null;

// Enregistre la réservation Duffel dans la table "reservations" de Supabase
async function saveReservation(userId, order) {
    const first = passengers[0];
    const extra = passengers.length > 1 ? ` +${passengers.length - 1}` : "";
    const base = {
        user_id: userId,
        passenger_name: `${first.firstName} ${first.lastName}${extra}`,
        departure_city: selectedFlight.departure,
        arrival_city: selectedFlight.arrival,
        departure_date: (selectedFlight.departureTime || "").slice(0, 10)
    };
    // On essaie avec les colonnes optionnelles ; sinon on retombe sur les colonnes de base.
    let { error } = await supabaseClient.from("reservations").insert({
        ...base,
        booking_reference: order.bookingReference,
        total_price: Number(order.total),
        currency: order.currency
    });
    if (error) ({ error } = await supabaseClient.from("reservations").insert(base));
    return error;
}

confirmButton.addEventListener("click", async () => {
    confirmButton.disabled = true;
    checkoutStatus.className = "";

    // Il faut être connecté avant de réserver
    let userId = null;
    let accessToken = null;
    if (supabaseClient) {
        const { data } = await supabaseClient.auth.getSession();
        userId = data.session?.user.id || null;
        accessToken = data.session?.access_token || null;
    }
    if (!userId) {
        checkoutStatus.className = "error-text";
        checkoutStatus.textContent = "Please log in before confirming your booking. ";
        const link = document.createElement("a");
        link.href = "../login.html";
        link.textContent = "Go to Login";
        checkoutStatus.appendChild(link);
        confirmButton.disabled = false;
        return;
    }

    checkoutStatus.textContent = "Confirming your booking...";

    try {
        const response = await fetch(`${API_URL}/api/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({ offerId: selectedFlight.id, passengers })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Booking failed.");

        sessionStorage.removeItem("selectedFlight");
        sessionStorage.removeItem("passengerDetails");
        const saveError = await saveReservation(userId, data);

        checkoutStatus.className = "success-box";
        checkoutStatus.textContent =
            `Booking confirmed! Reference: ${data.bookingReference} — Total: ${data.total} ${data.currency}. `;
        if (saveError) {
            checkoutStatus.append("It could not be saved to your account, so keep this reference.");
        } else {
            const link = document.createElement("a");
            link.href = "../my-reservations.html";
            link.textContent = "View my reservations";
            checkoutStatus.appendChild(link);
        }
    } catch (error) {
        checkoutStatus.className = "error-text";
        checkoutStatus.textContent = error.message;
        confirmButton.disabled = false;
    }
});
