const API_URL = window.SKYFLY_API_URL;

const flightForm = document.getElementById("flightSearchForm");
const searchButton = document.getElementById("searchButton");
const searchStatus = document.getElementById("searchStatus");
const flightResults = document.getElementById("flightResults");
const departureInput = document.getElementById("departureDate");
const returnInput = document.getElementById("returnDate");
const tripType = document.getElementById("tripType");
const returnGroup = document.getElementById("returnGroup");

const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString().split("T")[0];
departureInput.min = localToday;
returnInput.min = localToday;

departureInput.addEventListener("change", () => {
    returnInput.min = departureInput.value || localToday;
});

tripType.addEventListener("change", () => {
    const isReturn = tripType.value === "return";
    returnGroup.hidden = !isReturn;
    returnInput.required = isReturn;
    if (!isReturn) returnInput.value = "";
});

function formatTime(iso) {
    if (!iso) return "Not available";
    return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function legLine(label, leg) {
    const p = document.createElement("p");
    p.className = "flight-leg";
    const stops = leg.stops === 0 ? "Direct" : `${leg.stops} stop${leg.stops > 1 ? "s" : ""}`;
    p.textContent = `${label}: ${leg.departure} → ${leg.arrival} | ${formatTime(leg.departureTime)} → ${formatTime(leg.arrivalTime)} | ${stops}`;
    return p;
}

flightForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const origin = document.getElementById("origin").value.trim().toUpperCase();
    const destination = document.getElementById("destination").value.trim().toUpperCase();
    const departureDate = departureInput.value;
    const returnDate = tripType.value === "return" ? returnInput.value : "";
    const passengers = Number(document.getElementById("passengers").value);
    const cabinClass = document.getElementById("cabinClass").value;

    if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
        searchStatus.textContent = "Please pick an airport from the suggestions (or type its 3-letter code).";
        return;
    }
    if (origin === destination) {
        searchStatus.textContent = "Departure and destination must be different.";
        return;
    }
    if (tripType.value === "return" && (!returnDate || returnDate < departureDate)) {
        searchStatus.textContent = "Please choose a return date after the departure date.";
        return;
    }

    flightResults.replaceChildren();
    searchStatus.textContent = "Searching for available flights...";
    searchButton.disabled = true;
    searchButton.textContent = "Searching...";

    try {
        const response = await fetch(`${API_URL}/api/flights/search`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ origin, destination, departureDate, returnDate, passengers, cabinClass })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Flight search failed.");

        if (!data.flights || data.flights.length === 0) {
            searchStatus.textContent = "No flights found for this journey.";
            return;
        }
        searchStatus.textContent = `${data.flights.length} flight offers found (cheapest first).`;

        data.flights.forEach((flight) => {
            const card = document.createElement("article");
            card.className = "flight-card";

            const airline = document.createElement("h3");
            airline.textContent = flight.airline;

            const price = document.createElement("p");
            price.className = "flight-price";
            price.textContent = `${flight.price} ${flight.currency}`;

            const bookButton = document.createElement("button");
            bookButton.textContent = "Book Now";
            bookButton.className = "book-button";
            bookButton.addEventListener("click", () => {
                sessionStorage.setItem("selectedFlight", JSON.stringify(flight));
                sessionStorage.removeItem("passengerDetails");
                window.location.href = "booking.html";
            });

            card.append(airline, legLine("Outbound", flight));
            if (flight.returnLeg) card.append(legLine("Return", flight.returnLeg));
            card.append(price, bookButton);
            flightResults.appendChild(card);
        });
    } catch (error) {
        console.error("Flight search error:", error);
        searchStatus.textContent = "Unable to search flights. Check that the SkyFly API is running.";
    } finally {
        searchButton.disabled = false;
        searchButton.textContent = "Search Flights →";
    }
});

// Recherche pré-remplie depuis la page d'accueil (?origin=KGL&destination=NBO&date=...&passengers=1)
(function () {
    const q = new URLSearchParams(window.location.search);
    if (!q.get("origin")) return;
    document.getElementById("origin").value = (q.get("origin") || "").toUpperCase().slice(0, 3);
    document.getElementById("destination").value = (q.get("destination") || "").toUpperCase().slice(0, 3);
    if (q.get("date") && q.get("date") >= localToday) departureInput.value = q.get("date");
    document.getElementById("passengers").value = Math.min(Math.max(Number(q.get("passengers")) || 1, 1), 9);
    if (flightForm.checkValidity()) flightForm.requestSubmit();
})();
