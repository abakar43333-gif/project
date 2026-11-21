const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const { Duffel } = require("@duffel/api");
require("dotenv").config();
const { searchLocal } = require("./airports-data");

const app = express();
const PORT = process.env.PORT || 3000;
app.set("trust proxy", 1); // derrière le proxy de l'hébergeur (IP réelle pour le limiteur)

// CORS : en production, définissez ALLOWED_ORIGINS="https://votre-site.github.io"
const origins = (process.env.ALLOWED_ORIGINS || "")
    .split(",").map(s => s.trim()).filter(Boolean);
app.use(cors(origins.length ? { origin: origins } : {}));
app.use(express.json({ limit: "50kb" }));

// Limiteur simple : 30 requêtes / minute / IP sur /api
const hits = new Map();
app.use("/api", (req, res, next) => {
    const now = Date.now();
    const recent = (hits.get(req.ip) || []).filter(t => now - t < 60000);
    recent.push(now);
    hits.set(req.ip, recent);
    if (recent.length > 30) {
        return res.status(429).json({ error: "Too many requests. Try again in a minute." });
    }
    next();
});

const CABINS = ["economy", "premium_economy", "business", "first"];
const IATA = /^[A-Za-z]{3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ---- Vérification de la connexion (jeton Supabase) ----
function supabaseCreds() {
    let url = process.env.SUPABASE_URL;
    let key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) {
        // En local, on réutilise la config publique du site (supabase-config.js)
        try {
            const txt = fs.readFileSync(path.join(__dirname, "..", "supabase-config.js"), "utf8");
            url = url || (txt.match(/SUPABASE_URL\s*=\s*"([^"]+)"/) || [])[1];
            key = key || (txt.match(/SUPABASE_ANON_KEY\s*=\s*"([^"]+)"/) || [])[1];
        } catch (e) { /* fichier absent (ex. hébergement du backend seul) */ }
    }
    return { url, key };
}

async function requireUser(req, res, next) {
    const { url, key } = supabaseCreds();
    if (!url || !key) {
        return res.status(500).json({ error: "Server login check is not configured (SUPABASE_URL / SUPABASE_ANON_KEY)." });
    }
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Please log in to book a flight." });

    try {
        const r = await fetch(`${url}/auth/v1/user`, {
            headers: { apikey: key, Authorization: `Bearer ${token}` }
        });
        if (!r.ok) return res.status(401).json({ error: "Your session has expired. Please log in again." });
        req.user = await r.json();
        next();
    } catch (error) {
        console.error("Auth check error:", error.message);
        res.status(502).json({ error: "Could not verify your login. Try again." });
    }
}

function getDuffel() {
    if (!process.env.DUFFEL_ACCESS_TOKEN) return null;
    return new Duffel({ token: process.env.DUFFEL_ACCESS_TOKEN });
}

app.get("/", (req, res) => res.json({ message: "SkyFly Airlines API is running." }));

app.get("/api/duffel-status", (req, res) => {
    if (!process.env.DUFFEL_ACCESS_TOKEN) {
        return res.status(500).json({ success: false, message: "Duffel token is missing." });
    }
    res.json({ success: true, message: "Duffel token is configured." });
});

// Autocomplétion des aéroports : Duffel d'abord, liste locale en secours
app.get("/api/airports", async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 40);
    if (q.length < 2) return res.json({ airports: [] });

    const results = new Map();
    const duffel = getDuffel();
    if (duffel) {
        try {
            const { data } = await duffel.suggestions.list({ query: q });
            (data || [])
                .filter(p => p.type === "airport" && p.iata_code)
                .forEach(p => results.set(p.iata_code, {
                    code: p.iata_code,
                    name: p.name,
                    city: p.city_name || p.name,
                    country: p.iata_country_code || ""
                }));
        } catch (error) {
            console.error("Airport suggestions error:", error.message);
        }
    }
    searchLocal(q).forEach(a => { if (!results.has(a.code)) results.set(a.code, a); });

    res.json({ airports: [...results.values()].slice(0, 8) });
});

function mapSlice(slice) {
    if (!slice) return null;
    const segs = slice.segments || [];
    return {
        departure: slice.origin?.iata_code,
        arrival: slice.destination?.iata_code,
        departureTime: segs[0]?.departing_at,
        arrivalTime: segs[segs.length - 1]?.arriving_at,
        stops: Math.max(segs.length - 1, 0),
        duration: slice.duration || null
    };
}

app.post("/api/flights/search", async (req, res) => {
    try {
        const { origin, destination, departureDate, returnDate, passengers, cabinClass } = req.body;

        if (!IATA.test(origin || "") || !IATA.test(destination || "") || !DATE.test(departureDate || "")) {
            return res.status(400).json({ error: "Valid origin, destination and departure date are required." });
        }
        if (origin.toUpperCase() === destination.toUpperCase()) {
            return res.status(400).json({ error: "Origin and destination must be different." });
        }
        if (returnDate && (!DATE.test(returnDate) || returnDate < departureDate)) {
            return res.status(400).json({ error: "Return date must be on or after the departure date." });
        }
        const cabin = CABINS.includes(cabinClass) ? cabinClass : "economy";

        const duffel = getDuffel();
        if (!duffel) return res.status(500).json({ error: "Duffel token is not configured." });

        const slices = [{
            origin: origin.toUpperCase(),
            destination: destination.toUpperCase(),
            departure_date: departureDate
        }];
        if (returnDate) {
            slices.push({
                origin: destination.toUpperCase(),
                destination: origin.toUpperCase(),
                departure_date: returnDate
            });
        }

        const count = Math.min(Math.max(Number(passengers) || 1, 1), 9);
        const { data } = await duffel.offerRequests.create({
            slices,
            passengers: Array.from({ length: count }, () => ({ type: "adult" })),
            cabin_class: cabin
        });

        const offers = (data.offers || [])
            .sort((a, b) => Number(a.total_amount) - Number(b.total_amount))
            .slice(0, 30);

        res.json({
            success: true,
            flights: offers.map(offer => {
                const outbound = mapSlice(offer.slices?.[0]);
                return {
                    id: offer.id,
                    passengers: (offer.passengers || []).map(p => ({ id: p.id, type: p.type })),
                    passengerCount: offer.passengers?.length || 0,
                    airline: offer.owner?.name || "Airline not available",
                    price: offer.total_amount,
                    currency: offer.total_currency,
                    cabinClass: cabin,
                    expiresAt: offer.expires_at,
                    ...outbound,
                    returnLeg: mapSlice(offer.slices?.[1])
                };
            })
        });
    } catch (error) {
        console.error("Duffel search error:", error.message);
        res.status(500).json({ error: "Flight search failed. Check the server logs." });
    }
});

// Création de la commande (réservation) chez Duffel
app.post("/api/orders", requireUser, async (req, res) => {
    try {
        const { offerId, passengers } = req.body;
        if (typeof offerId !== "string" || !Array.isArray(passengers) || passengers.length === 0) {
            return res.status(400).json({ error: "offerId and passengers are required." });
        }

        const duffel = getDuffel();
        if (!duffel) return res.status(500).json({ error: "Duffel token is not configured." });

        // On relit l'offre côté serveur : le prix ne vient jamais du navigateur.
        const { data: offer } = await duffel.offers.get(offerId);

        if (passengers.length !== offer.passengers.length) {
            return res.status(400).json({ error: "Passenger count does not match the offer." });
        }

        for (const p of passengers) {
            const ok = p && p.firstName && p.lastName && ["mr", "ms", "mrs", "miss", "dr"].includes(p.title)
                && ["m", "f"].includes(p.gender) && DATE.test(p.dateOfBirth || "")
                && /^\S+@\S+\.\S+$/.test(p.email || "") && /^\+\d{7,15}$/.test(p.phone || "");
            if (!ok) {
                return res.status(400).json({
                    error: "Invalid passenger data (phone must look like +250788123456)."
                });
            }
        }

        const { data: order } = await duffel.orders.create({
            type: "instant",
            selected_offers: [offer.id],
            passengers: passengers.map((p, i) => ({
                id: offer.passengers[i].id,
                title: p.title,
                gender: p.gender,
                given_name: p.firstName,
                family_name: p.lastName,
                born_on: p.dateOfBirth,
                email: p.email,
                phone_number: p.phone
            })),
            // Mode test Duffel : paiement par solde. Pour de vrais paiements par carte,
            // il faut activer Duffel Payments (voir README).
            payments: [{
                type: "balance",
                currency: offer.total_currency,
                amount: offer.total_amount
            }]
        });

        console.log(`Order ${order.booking_reference} created for user ${req.user.id}`);

        res.json({
            success: true,
            orderId: order.id,
            bookingReference: order.booking_reference,
            total: order.total_amount,
            currency: order.total_currency
        });
    } catch (error) {
        console.error("Duffel order error:", error.message);
        const expired = /expired|not_found/i.test(error.message || "");
        res.status(expired ? 410 : 500).json({
            error: expired
                ? "This offer has expired. Please search again."
                : "Booking failed. Check the server logs."
        });
    }
});

app.listen(PORT, () => console.log(`SkyFly API running at http://localhost:${PORT}`));
