/* SkyFly - page d'accueil (recherche, bienvenue) et profil (dernières réservations) */
(function () {
  const today = new Date();
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString().split("T")[0];

  // 1) Formulaire de recherche : envoie vers backend/flights.html
  const form = document.getElementById("homeSearchForm");
  if (form) {
    const dateInput = document.getElementById("homeDate");
    const errorBox = document.getElementById("homeSearchError");
    dateInput.min = localToday;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const origin = document.getElementById("homeOrigin").value.trim().toUpperCase();
      const destination = document.getElementById("homeDestination").value.trim().toUpperCase();
      errorBox.textContent = "";

      if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
        errorBox.textContent = "Please pick an airport from the suggestions (or type its 3-letter code).";
        return;
      }
      if (origin === destination) {
        errorBox.textContent = "Departure and destination must be different.";
        return;
      }
      const params = new URLSearchParams({
        origin,
        destination,
        date: dateInput.value,
        passengers: document.getElementById("homePassengers").value
      });
      window.location.href = "backend/flights.html?" + params.toString();
    });
  }

  // 2) Données de l'utilisateur connecté
  const welcome = document.getElementById("welcomeBlock");
  const recent = document.getElementById("recentReservations");
  if ((!welcome && !recent) || !window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return;

  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

  async function init() {
    const { data } = await client.auth.getSession();
    const session = data.session;

    if (!session) {
      if (recent) recent.textContent = "Please log in to see your reservations.";
      return;
    }

    if (welcome) {
      let name = session.user.user_metadata?.full_name || session.user.email;
      try {
        const { data: profile } = await client
          .from("profiles").select("full_name").eq("id", session.user.id).maybeSingle();
        if (profile?.full_name) name = profile.full_name;
      } catch (e) { /* on garde le nom par défaut */ }
      document.getElementById("welcomeName").textContent = `Welcome back, ${name}!`;
      welcome.hidden = false;
    }

    if (welcome || recent) {
      const { data: rows, error } = await client
        .from("reservations")
        .select("passenger_name, departure_city, arrival_city, departure_date, status")
        .order("departure_date", { ascending: true });

      if (error) {
        if (recent) recent.textContent = "Unable to load your reservations.";
        return;
      }

      const upcoming = (rows || []).filter(r => r.departure_date >= localToday);
      const nextTripBox = document.getElementById("nextTrip");
      if (nextTripBox) {
        const n = upcoming[0];
        nextTripBox.textContent = n
          ? `Your next trip: ${n.departure_city} → ${n.arrival_city} on ${n.departure_date}`
          : "You have no upcoming trips.";
      }

      if (recent) {
        const last = (rows || []).slice().reverse().slice(0, 3);
        if (last.length === 0) {
          recent.textContent = "You have no reservations yet.";
        } else {
          const ul = document.createElement("ul");
          ul.className = "recent-list";
          last.forEach(r => {
            const li = document.createElement("li");
            li.textContent = `${r.departure_city} → ${r.arrival_city} | ${r.departure_date} | ${r.passenger_name}${r.status ? " | " + r.status : ""}`;
            ul.appendChild(li);
          });
          recent.replaceChildren(ul);
        }
      }
    }
  }

  init().catch(() => { if (recent) recent.textContent = "Unable to load your reservations."; });
})();
