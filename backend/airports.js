// Autocomplétion des aéroports : tapez une ville ou un code, choisissez dans la liste.
(function () {
    const API = window.SKYFLY_API_URL;
    if (!API) return;

    const style = document.createElement("style");
    style.textContent = `
    .ac-list { position:absolute; z-index:9999; margin:0; padding:4px 0; list-style:none; background:#fff; color:#222;
        border:1px solid #ccc; border-radius:8px; box-shadow:0 6px 18px rgba(0,0,0,.18); max-height:260px; overflow-y:auto; }
    .ac-item { padding:8px 12px; cursor:pointer; font-size:14px; text-align:left; }
    .ac-item small { display:block; color:#666; }
    .ac-item.active, .ac-item:hover { background:#e8f1ff; }`;
    document.head.appendChild(style);

    function attach(input) {
        if (!input) return;
        input.setAttribute("autocomplete", "off");
        input.removeAttribute("maxlength");
        input.placeholder = "City or airport (e.g. Kigali)";

        const list = document.createElement("ul");
        list.className = "ac-list";
        list.hidden = true;
        document.body.appendChild(list);

        let items = [], active = -1, timer = null, seq = 0;

        const place = () => {
            const r = input.getBoundingClientRect();
            list.style.left = r.left + window.scrollX + "px";
            list.style.top = r.bottom + window.scrollY + 2 + "px";
            list.style.width = Math.max(r.width, 260) + "px";
        };
        const close = () => { list.hidden = true; active = -1; };
        const choose = (a) => {
            input.value = a.code;
            input.title = `${a.city} — ${a.name}`;
            close();
        };
        const highlight = () => {
            [...list.children].forEach((li, i) => li.classList.toggle("active", i === active));
        };
        const render = () => {
            list.replaceChildren();
            items.forEach((a) => {
                const li = document.createElement("li");
                li.className = "ac-item";
                li.textContent = `${a.city} (${a.code})`;
                const small = document.createElement("small");
                small.textContent = `${a.name}${a.country ? " — " + a.country : ""}`;
                li.appendChild(small);
                li.addEventListener("mousedown", (e) => { e.preventDefault(); choose(a); });
                list.appendChild(li);
            });
            list.hidden = items.length === 0;
            place();
        };

        input.addEventListener("input", () => {
            clearTimeout(timer);
            const q = input.value.trim();
            if (q.length < 2) { items = []; close(); return; }
            timer = setTimeout(async () => {
                const mine = ++seq;
                try {
                    const res = await fetch(`${API}/api/airports?q=${encodeURIComponent(q)}`);
                    const data = await res.json();
                    if (mine !== seq) return;
                    items = data.airports || [];
                    active = -1;
                    render();
                } catch (e) { close(); }
            }, 250);
        });

        input.addEventListener("keydown", (e) => {
            if (list.hidden) return;
            if (e.key === "ArrowDown") { e.preventDefault(); active = (active + 1) % items.length; highlight(); }
            else if (e.key === "ArrowUp") { e.preventDefault(); active = (active - 1 + items.length) % items.length; highlight(); }
            else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(items[active]); }
            else if (e.key === "Escape") close();
        });
        input.addEventListener("blur", () => setTimeout(close, 150));
        window.addEventListener("resize", () => { if (!list.hidden) place(); });
    }

    ["origin", "destination", "homeOrigin", "homeDestination"]
        .forEach(id => attach(document.getElementById(id)));
})();
