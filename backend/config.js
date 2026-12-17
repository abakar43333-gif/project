// Adresse du backend : choisie automatiquement.
// - En local (VS Code / Live Server) : http://localhost:3000
// - En ligne (GitHub Pages) : remplacez l'adresse ci-dessous par celle de votre service Render.
const SKYFLY_PRODUCTION_API = "https://REMPLACEZ-PAR-VOTRE-SERVICE.onrender.com";

window.SKYFLY_API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:3000"
    : SKYFLY_PRODUCTION_API;
