document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('[data-demo-form="contact"]').forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      let status = form.querySelector(".form-status");
      if (!status) {
        status = document.createElement("p");
        status.className = "form-status";
        status.setAttribute("role", "status");
        form.append(status);
      }

      status.textContent = "Demo only: your message was not sent to a server.";
    });
  });

  const authForm = document.querySelector("[data-auth-form]");
  if (authForm) {
    const status = document.getElementById("authStatus");
    const sessionStatus = document.getElementById("sessionStatus");
    const sessionPanel = document.getElementById("authSession");
    const userLabel = document.getElementById("authUser");
    const emailInput = authForm.elements.email;
    const nameInput = authForm.elements.fullName;
    const passwordInput = authForm.elements.password;
    const confirmPasswordInput = authForm.elements.confirmPassword;
    const submitButton = document.getElementById("authSubmit");
    const tabs = authForm.querySelector(".auth-tabs");
    const supabaseReady = window.supabase
      && window.SUPABASE_URL
      && window.SUPABASE_ANON_KEY
      && !window.SUPABASE_URL.startsWith("YOUR_")
      && !window.SUPABASE_ANON_KEY.startsWith("YOUR_");
    let authMode = "login";
    let isRecoveryMode = false;

    const showMessage = (target, message, isError = false) => {
      target.textContent = message;
      target.dataset.kind = isError ? "error" : "success";
    };

    const setSession = (user) => {
      authForm.hidden = Boolean(user);
      sessionPanel.hidden = !user;
      if (user) userLabel.textContent = user.email || "";
    };

    const setMode = (mode) => {
      authMode = mode;
      const isSignup = mode === "signup";
      const isReset = mode === "reset";
      const isRecovery = mode === "recovery";

      document.getElementById("authTitle").textContent = isSignup
        ? "Create your account"
        : isRecovery ? "Choose a new password" : isReset ? "Reset your password" : "Sign in";
      document.getElementById("authDescription").textContent = isSignup
        ? "Enter your details to create a SkyFly account."
        : isRecovery ? "Choose a new password for your account."
          : isReset ? "We will email you a secure reset link."
            : "Use your SkyFly account to continue.";
      document.getElementById("nameGroup").hidden = !isSignup;
      document.getElementById("confirmPasswordGroup").hidden = !isSignup;
      document.getElementById("passwordGroup").hidden = isReset;
      document.getElementById("passwordGroup").querySelector("label").textContent = isRecovery ? "New password" : "Password";
      passwordInput.required = !isReset;
      passwordInput.minLength = isSignup || isRecovery ? 8 : 0;
      passwordInput.autocomplete = isSignup || isRecovery ? "new-password" : "current-password";
      nameInput.required = isSignup;
      confirmPasswordInput.required = isSignup;
      emailInput.disabled = isRecovery;
      tabs.hidden = isReset || isRecovery;
      document.getElementById("forgotPassword").hidden = mode !== "login";
      document.getElementById("backToSignIn").hidden = mode !== "reset";
      submitButton.textContent = isSignup ? "Create account"
        : isRecovery ? "Update password" : isReset ? "Send reset link" : "Sign in";
      authForm.querySelectorAll("[data-auth-mode-choice]").forEach((button) => {
        if (button.getAttribute("role") === "tab") {
          button.setAttribute("aria-selected", String(button.dataset.authModeChoice === mode));
        }
      });
      status.textContent = "";
      status.dataset.kind = "";
    };

    const setRecoveryMode = () => {
      isRecoveryMode = true;
      setMode("recovery");
      showMessage(status, "Enter a new password with at least 8 characters.");
    };

    const runAuthAction = async (action) => {
      status.textContent = "";
      sessionStatus.textContent = "";
      submitButton.disabled = true;

      try {
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        let result;

        if (!supabaseReady) {
          showMessage(status, "The form is ready. Add your Supabase project URL and public key in supabase-config.js to enable account access.");
          return;
        }

        const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
        if (action === "login") {
          result = await client.auth.signInWithPassword({ email, password });
        } else if (action === "signup") {
          result = await client.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: nameInput.value.trim() },
              emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
            },
          });
          if (!result.error && !result.data.session) {
            showMessage(status, "Check your email to confirm your account.");
          }
        } else if (action === "reset") {
          result = await client.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}${window.location.pathname}`,
          });
          if (!result.error) showMessage(status, "If an account exists, a password reset link will be sent.");
        } else if (action === "recovery") {
          result = await client.auth.updateUser({ password });
          if (!result.error) {
            await client.auth.signOut();
            isRecoveryMode = false;
            passwordInput.value = "";
            confirmPasswordInput.value = "";
            setMode("login");
            showMessage(status, "Password updated. You can now sign in.");
          }
        }
        if (result?.error) showMessage(status, result.error.message, true);
      } catch {
        showMessage(status, "Unable to reach the authentication service. Try again.", true);
      } finally {
        submitButton.disabled = false;
      }
    };

    authForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!authForm.reportValidity()) return;
      if (authMode === "signup" && passwordInput.value !== confirmPasswordInput.value) {
        showMessage(status, "The passwords do not match.", true);
        confirmPasswordInput.focus();
        return;
      }
      const action = authMode === "recovery" ? "recovery" : authMode;
      runAuthAction(action);
    });

    authForm.querySelectorAll("[data-auth-mode-choice]").forEach((button) => {
      button.addEventListener("click", () => setMode(button.dataset.authModeChoice));
    });

    authForm.querySelectorAll("[data-toggle-password]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = authForm.elements[button.dataset.togglePassword];
        const isVisible = input.type === "text";
        input.type = isVisible ? "password" : "text";
        button.textContent = isVisible ? "Show" : "Hide";
        button.setAttribute("aria-pressed", String(!isVisible));
      });
    });

    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery") {
      setRecoveryMode();
    } else {
      setMode("login");
    }

    if (supabaseReady) {
      const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      client.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          setSession(null);
          setRecoveryMode();
          return;
        }
        if (!isRecoveryMode) setSession(session?.user ?? null);
      });
      client.auth.getSession().then(({ data, error }) => {
        if (error) showMessage(status, error.message, true);
        if (!isRecoveryMode) setSession(data?.session?.user ?? null);
      });
            const logoutButton = document.querySelector(
        '[data-auth-action="logout"]'
      );

      if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
          const { error } = await client.auth.signOut();

          if (error) {
            showMessage(status, error.message, true);
          }
        });
      }
    }
  }

  const departureInput = document.querySelector('input[name="date"]');
  if (departureInput) {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
    departureInput.min = localDate.toISOString().slice(0, 10);
  }

  const details = document.getElementById("reservationDetails");
  if (!details) return;

  const params = new URLSearchParams(window.location.search);
  const reservation = {
    name: params.get("name"),
    from: params.get("from"),
    to: params.get("to"),
    date: params.get("date"),
  };

  details.replaceChildren();
  if (Object.values(reservation).some((value) => !value)) {
    const message = document.createElement("p");
    message.textContent = "Reservation details are missing. Please return to the service page and try again.";
    details.append(message);
    return;
  }

  const greeting = document.createElement("p");
  greeting.append("Hi ");
  const name = document.createElement("strong");
  name.textContent = reservation.name;
  greeting.append(name, ", your reservation is confirmed!");

  const list = document.createElement("ul");
  [
    ["From", reservation.from],
    ["To", reservation.to],
    ["Date", new Date(`${reservation.date}T00:00:00`).toLocaleDateString()],
  ].forEach(([label, value]) => {
    const item = document.createElement("li");
    const heading = document.createElement("strong");
    heading.textContent = `${label}: `;
    item.append(heading, document.createTextNode(value));
    list.append(item);
  });

  const closing = document.createElement("p");
  closing.textContent = "We look forward to flying with you.";
  details.append(greeting, list, closing);
});

/* Save SkyFly reservations in Supabase */
const reservationForm = document.getElementById("reservationForm");

if (reservationForm && window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
  const reservationClient = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  const reservationStatus = document.getElementById("reservationStatus");

  reservationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    reservationStatus.textContent = "Saving your reservation...";

    try {
      const { data: sessionData, error: sessionError } =
        await reservationClient.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData.session;

      if (!session) {
        reservationStatus.textContent =
          "Please log in before making a reservation.";
        return;
      }

      const formData = new FormData(reservationForm);

      const reservation = {
        user_id: session.user.id,
        passenger_name: formData.get("name").trim(),
        departure_city: formData.get("from").trim(),
        arrival_city: formData.get("to").trim(),
        departure_date: formData.get("date")
      };

      const { error } = await reservationClient
        .from("reservations")
        .insert(reservation);

      if (error) throw error;

      const params = new URLSearchParams({
        name: reservation.passenger_name,
        from: reservation.departure_city,
        to: reservation.arrival_city,
        date: reservation.departure_date
      });

      window.location.href =
        "reservation-confirmation.html?" + params.toString();

    } catch (error) {
      reservationStatus.textContent =
        "Reservation failed: " + error.message;
    }
  });
}

/* Save SkyFly contact messages in Supabase */
const contactForm = document.getElementById("contactForm");

if (
  contactForm &&
  window.supabase &&
  window.SUPABASE_URL &&
  window.SUPABASE_ANON_KEY
) {
  const contactClient = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  const contactStatus = document.getElementById("contactStatus");

  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = contactForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    contactStatus.textContent = "Sending your message...";

    try {
      const formData = new FormData(contactForm);

      const { error } = await contactClient
        .from("contact_messages")
        .insert({
          name: formData.get("name").trim(),
          email: formData.get("email").trim(),
          message: formData.get("message").trim()
        });

      if (error) throw error;

      contactStatus.textContent = "Your message was sent successfully!";
      contactForm.reset();

    } catch (error) {
      contactStatus.textContent =
        "Could not send your message: " + error.message;
    } finally {
      submitButton.disabled = false;
    }
  });
}


/* SkyFly - Live aviation news */
const newsFeed = document.getElementById("newsFeed");
const newsStatus = document.getElementById("newsStatus");

if (newsFeed && newsStatus) {
  async function loadAviationNews() {
    newsStatus.textContent = "Loading the latest aviation news...";

    const rssUrl = "https://simpleflying.com/feed/";
    const apiUrl = "https://proxy.cors.dev/" + rssUrl;

    try {
      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error("News service unavailable: " + response.status);
      }

      const xmlText = await response.text();
      const xml = new DOMParser().parseFromString(
        xmlText,
        "application/xml"
      );

      if (xml.querySelector("parsererror")) {
        throw new Error("Could not read the news feed.");
      }

      const articles = [...xml.querySelectorAll("item")].slice(0, 9);

      if (articles.length === 0) {
        throw new Error("No articles found.");
      }

      newsFeed.replaceChildren();

      articles.forEach((article) => {
        const card = document.createElement("article");
        card.className = "card";

        const body = document.createElement("div");
        body.className = "card-body";
        
const image = document.createElement("img");
image.className = "news-image";
image.src =
  article.querySelector("enclosure")?.getAttribute("url") ||
  article.querySelector("media\\:content")?.getAttribute("url") ||
  "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=80";

image.alt = "Aviation news";
image.loading = "lazy";
image.onerror = function () {
  this.style.display = "none";
};

card.append(image);


        const title = document.createElement("h3");
        title.textContent =
          article.querySelector("title")?.textContent || "Aviation News";

        const date = document.createElement("p");
        const pubDate = article.querySelector("pubDate")?.textContent;

        date.textContent = pubDate
          ? new Date(pubDate).toLocaleDateString("en-US")
          : "";

        const link = document.createElement("a");
        link.href = article.querySelector("link")?.textContent || "#";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Read full article";

        body.append(title, date, link);
        card.append(body);
        newsFeed.append(card);
      });

      newsStatus.textContent = "Latest aviation news";
    } catch (error) {
      newsStatus.textContent = "News error: " + error.message;
      console.error("SkyFly news error:", error);
    }
  }

  loadAviationNews();
}


/* SkyFly - My Reservations */
const myReservations = document.getElementById("myReservations");
const reservationsStatus = document.getElementById("reservationsStatus");

if (
    myReservations &&
    reservationsStatus &&
    window.supabase &&
    window.SUPABASE_URL &&
    window.SUPABASE_ANON_KEY
) {
    const reservationsClient = window.supabase.createClient(
        window.SUPABASE_URL,
        window.SUPABASE_ANON_KEY
    );

    async function loadMyReservations() {
        reservationsStatus.textContent = "Loading your reservations...";

        try {
            const { data: sessionData, error: sessionError } =
                await reservationsClient.auth.getSession();

            if (sessionError) throw sessionError;

            if (!sessionData.session) {
                reservationsStatus.textContent =
                    "Please log in to view your reservations.";

                const loginLink = document.createElement("a");
                loginLink.href = "login.html";
                loginLink.textContent = "Go to Login";
                reservationsStatus.append(" ", loginLink);
                return;
            }

            const { data: reservations, error } = await reservationsClient
                .from("reservations")
                .select("id, passenger_name, departure_city, arrival_city, departure_date, status, created_at")
                .order("created_at", { ascending: false });

            if (error) throw error;

            myReservations.replaceChildren();

            if (!reservations || reservations.length === 0) {
                reservationsStatus.textContent =
                    "You have no reservations yet.";
                return;
            }

            const table = document.createElement("table");
            const headers = [
                "ID", "Passenger", "Departure",
                "Arrival", "Date", "Status","Actions"
            ];

            const thead = document.createElement("thead");
            const headerRow = document.createElement("tr");

            headers.forEach((header) => {
                const th = document.createElement("th");
                th.textContent = header;
                headerRow.appendChild(th);
            });

            thead.appendChild(headerRow);
            table.appendChild(thead);

            const tbody = document.createElement("tbody");

            reservations.forEach((reservation) => {
                const row = document.createElement("tr");

                [
                    reservation.id,
                    reservation.passenger_name,
                    reservation.departure_city,
                    reservation.arrival_city,
                    reservation.departure_date,
                    reservation.status
                ].forEach((value) => {
                    const cell = document.createElement("td");
                    cell.textContent = value ?? "";
                    row.appendChild(cell);
                });

                tbody.appendChild(row);
            });

            table.appendChild(tbody);
            myReservations.appendChild(table);

            reservationsStatus.textContent =
                `You have ${reservations.length} reservation(s).`;

        } catch (error) {
            console.error("My Reservations error:", error);
            reservationsStatus.textContent =
                "Could not load reservations: " + error.message;
        }
    }

    loadMyReservations();
}

/* SkyFly - My Profile */
const profileStatus = document.getElementById("profileStatus");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileDate = document.getElementById("profileDate");

if (
  profileStatus &&
  profileName &&
  profileEmail &&
  profileDate &&
  window.supabase &&
  window.SUPABASE_URL &&
  window.SUPABASE_ANON_KEY
) {
  const profileClient = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  async function loadMyProfile() {
    profileStatus.textContent = "Loading your profile...";

    try {
      const { data: sessionData, error: sessionError } =
        await profileClient.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData.session;

      if (!session) {
        profileStatus.textContent = "Please log in to view your profile.";

        const loginLink = document.createElement("a");
        loginLink.href = "login.html";
        loginLink.textContent = "Go to Login";
        profileStatus.append(" ", loginLink);
        return;
      }

      const user = session.user;

      const { data: profile, error: profileError } =
        await profileClient
          .from("profiles")
          .select("full_name, created_at")
          .eq("id", user.id)
          .maybeSingle();

      if (profileError) throw profileError;

      profileName.textContent =
        profile?.full_name ||
        user.user_metadata?.full_name ||
        "Not provided";

      profileEmail.textContent = user.email || "Not available";

      profileDate.textContent = profile?.created_at
        ? new Date(profile.created_at).toLocaleDateString()
        : new Date(user.created_at).toLocaleDateString();

      profileStatus.textContent = "Your profile loaded successfully.";

    } catch (error) {
      profileStatus.textContent =
        "Could not load your profile: " + error.message;

      console.error("SkyFly profile error:", error);
    }
  }

  loadMyProfile();
}

/* SkyFly - Dynamic navigation */
(() => {
  const nav = document.querySelector(".nav-links");

  if (
    !nav ||
    !window.supabase ||
    !window.SUPABASE_URL ||
    !window.SUPABASE_ANON_KEY
  ) {
    return;
  }

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  const loginLink = nav.querySelector('a[href="login.html"]');

  if (!loginLink) return;

  let signupLink = nav.querySelector('[data-dynamic-signup]');
  if (!signupLink) {
    signupLink = document.createElement("a");
    signupLink.className = "nav-link";
    signupLink.href = "login.html?mode=signup";
    signupLink.textContent = "Sign Up";
    signupLink.dataset.dynamicSignup = "true";
    loginLink.after(signupLink);
  }

  let logoutButton = nav.querySelector('[data-dynamic-logout]');
  if (!logoutButton) {
    logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "nav-link";
    logoutButton.textContent = "Logout";
    logoutButton.dataset.dynamicLogout = "true";
    logoutButton.hidden = true;
    loginLink.after(logoutButton);
  }

  async function updateMenu(session) {
    const loggedIn = Boolean(session?.user);

    loginLink.hidden = loggedIn;
    signupLink.hidden = loggedIn;
    logoutButton.hidden = !loggedIn;

    const privateLinks = nav.querySelectorAll(
      'a[href="my-profile.html"], a[href="my-reservations.html"]'
    );

    privateLinks.forEach((link) => {
      link.hidden = !loggedIn;
    });
  }

  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    const { error } = await client.auth.signOut();

    if (error) {
      alert("Logout failed: " + error.message);
      logoutButton.disabled = false;
      return;
    }

    window.location.href = "index.html";
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("Could not check login status:", error);
      return;
    }

    updateMenu(data.session);
  });

  client.auth.onAuthStateChange((_event, session) => {
    updateMenu(session);
  });
})();

/* ===== SKYFLY ADMIN DASHBOARD ===== */
(async function initAdminDashboard() {
    const status = document.getElementById("adminStatus");

    // Run only on admin.html
    if (!status) return;

    const content = document.getElementById("adminContent");
    const reservationsBox = document.getElementById("adminReservations");
    const messagesBox = document.getElementById("adminMessages");

    try {
       const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
);
        if (!client) {
            throw new Error("Supabase client not found.");
        }

        // Verify the logged-in user
        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            status.textContent = "Please log in with your administrator account.";
            return;
        }

        // Verify the admin role on the server
        const { data: isAdmin, error: roleError } =
            await client.rpc("is_admin");

        if (roleError) throw roleError;

        if (isAdmin !== true) {
            status.textContent = "Access denied. Administrators only.";
            return;
        }

        status.textContent = "Administrator access verified.";
        content.hidden = false;

        // Load all reservations
        const { data: reservations, error: reservationsError } =
            await client
                .from("reservations")
                .select("*")
                .order("created_at", { ascending: false });

        if (reservationsError) throw reservationsError;

        if (!reservations || reservations.length === 0) {
            reservationsBox.textContent = "No reservations found.";
        } else {
            const table = document.createElement("table");
            table.border = "1";

            const headers = [
                "ID", "Passenger", "Departure",
                "Arrival", "Date", "Status","Actions"
            ];

            const thead = document.createElement("thead");
            const headerRow = document.createElement("tr");

            headers.forEach((header) => {
                const th = document.createElement("th");
                th.textContent = header;
                headerRow.appendChild(th);
            });

            thead.appendChild(headerRow);
            table.appendChild(thead);

            const tbody = document.createElement("tbody");

            reservations.forEach((reservation) => {
                const row = document.createElement("tr");

                
const values = [
    reservation.id,
    reservation.passenger_name,
    reservation.departure_city,
    reservation.arrival_city,
    reservation.departure_date,
    reservation.status
];

values.forEach((value) => {
    const cell = document.createElement("td");
    cell.textContent = value ?? "";
    row.appendChild(cell);
});


const actionCell = document.createElement("td");
const confirmButton = document.createElement("button");

async function updateReservationStatus(newStatus) {
    const action = newStatus === "confirmed"
        ? "confirm"
        : "cancel confirmation";

    if (
        newStatus === "pending" &&
        !window.confirm("Cancel confirmation and return to pending?")
    ) 
    {
        return;
    }

    confirmButton.disabled = true;
    confirmButton.textContent = "Updating...";

    try {
        const { error } = await client
            .from("reservations")
            .update({ status: newStatus })
            .eq("id", reservation.id);

        if (error) throw error;

        reservation.status = newStatus;
        row.children[5].textContent = newStatus;

        confirmButton.textContent =
            newStatus === "confirmed"
                ? "Cancel Confirmation"
                : "Confirm";

        confirmButton.onclick = () => updateReservationStatus(
            newStatus === "confirmed" ? "pending" : "confirmed"
        );

    } catch (error) {
        console.error("Status update error:", error);
        alert("Could not " + action + ": " + error.message);

        confirmButton.textContent =
            reservation.status === "confirmed"
                ? "Cancel Confirmation"
                : "Confirm";
    } finally {
        confirmButton.disabled = false;
    }
}

confirmButton.textContent =
    reservation.status === "confirmed"
        ? "Cancel Confirmation"
        : "Confirm";

confirmButton.onclick = () => updateReservationStatus(
    reservation.status === "confirmed" ? "pending" : "confirmed"
);

actionCell.appendChild(confirmButton);
row.appendChild(actionCell);



                tbody.appendChild(row);
            });

            table.appendChild(tbody);
            reservationsBox.replaceChildren(table);
        }

        // Load contact messages
        const { data: messages, error: messagesError } =
            await client
                .from("contact_messages")
                .select("*")
                .order("created_at", { ascending: false });

        if (messagesError) throw messagesError;

        if (!messages || messages.length === 0) {
            messagesBox.textContent = "No contact messages found.";
        } else {
            const list = document.createElement("div");

            messages.forEach((message) => {
                const article = document.createElement("article");
                const name = document.createElement("p");
                const email = document.createElement("p");
                const body = document.createElement("p");

                name.textContent = "Name: " + (message.name ?? "");
                email.textContent = "Email: " + (message.email ?? "");
                body.textContent = "Message: " + (message.message ?? "");

                article.append(name, email, body);
                article.style.borderBottom = "1px solid #ccc";
                article.style.padding = "12px 0";

                list.appendChild(article);
            });

            messagesBox.replaceChildren(list);
        }

    } catch (error) {
        console.error("Admin dashboard error:", error);
        status.textContent =
            "Could not load the admin dashboard. Check the browser console.";
    }
})();

