/* SalleBook — démonstration frontend uniquement.
   Les données sont stockées dans localStorage. Aucun serveur ni base de données n'est connecté. */
const USERS_KEY = "sallebook_users",
  CURRENT_KEY = "sallebook_current_user",
  RES_KEY = "sallebook_reservations";
const $ = (s) => document.querySelector(s);
const read = (k, d = []) =>
  JSON.parse(localStorage.getItem(k) || JSON.stringify(d));
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function alertBox(message, type = "danger") {
  const box = $("#form-alert");
  if (box)
    box.innerHTML = `<div class="alert alert-${type}" role="alert">${message}</div>`;
}
function currentUser() {
  return read(CURRENT_KEY, null);
}
function requireUser() {
  if (!currentUser()) location.href = "login.html";
}
function dateLabel(d) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR");
}
function timePlus(start, hours) {
  const [h, m] = start.split(":").map(Number);
  const total = h * 60 + m + hours * 60;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
function initRegister() {
  const form = $("#register-form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nom = $("#nom").value.trim(),
      prenom = $("#prenom").value.trim(),
      email = $("#email").value.trim().toLowerCase(),
      password = $("#password").value,
      confirm = $("#confirm").value;
    let users = read(USERS_KEY);
    if (password.length < 6)
      return alertBox("Le mot de passe doit contenir au moins 6 caractères.");
    if (password !== confirm)
      return alertBox("Les mots de passe ne correspondent pas.");
    if (users.some((u) => u.email === email))
      return alertBox("Cette adresse e-mail est déjà utilisée.");
    users.push({ id: Date.now(), nom, prenom, email, password });
    write(USERS_KEY, users);
    alertBox("Compte créé avec succès. Vous pouvez vous connecter.", "success");
    form.reset();
    setTimeout(() => (location.href = "login.html"), 900);
  });
}
function initLogin() {
  const form = $("#login-form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#email").value.trim().toLowerCase(),
      password = $("#password").value;
    const user = read(USERS_KEY).find(
      (u) => u.email === email && u.password === password,
    );
    if (!user) return alertBox("Adresse e-mail ou mot de passe incorrect.");
    write(CURRENT_KEY, {
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
    });
    location.href = "dashboard.html";
  });
}
function initDashboard() {
  if (!$("#dashboard-reservations")) return;
  requireUser();
  const u = currentUser();
  $("#user-name").textContent = u.prenom;
  $("#user-fullname").textContent = `${u.nom} ${u.prenom}`;
  $("#user-email").textContent = u.email;
  const rows = read(RES_KEY).filter((r) => r.userId === u.id);
  $("#reservation-count").textContent = rows.length;
  $("#dashboard-reservations").innerHTML = rows.length
    ? rows
        .map(
          (r) =>
            `<tr><td>${r.room}</td><td>${dateLabel(r.date)}</td><td>${r.start}</td><td>${r.end}</td><td><span class="badge-available">Confirmée</span></td></tr>`,
        )
        .join("")
    : '<tr><td colspan="5" class="empty-state">Vous n’avez aucune réservation pour le moment.</td></tr>';
}
function initAvailability() {
  const form = $("#availability-form");
  if (!form) return;
  requireUser();
  const dateInput = $("#date");
  dateInput.min = new Date().toISOString().slice(0, 10);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const date = dateInput.value,
      start = $("#start").value,
      duration = Number($("#duration").value),
      end = timePlus(start, duration);
    if (date < dateInput.min)
      return alertBox("Veuillez choisir une date valide.");
    if (start < "08:00" || start >= "18:00" || end > "18:00")
      return alertBox(
        "Les réservations sont possibles entre 08:00 et 18:00. La durée ne peut pas dépasser 18:00.",
      );
    const rooms = [
      { id: 1, name: "Salle 101", capacity: 20 },
      { id: 2, name: "Salle 102", capacity: 12 },
      { id: 3, name: "Salle 201", capacity: 30 },
      { id: 4, name: "Salle 202", capacity: 16 },
    ];
    const all = read(RES_KEY);
    const available = rooms.filter(
      (room) =>
        !all.some(
          (r) =>
            r.roomId === room.id &&
            r.date === date &&
            start < r.end &&
            end > r.start,
        ),
    );
    const target = $("#available-rooms");
    target.innerHTML =
      `<h2 class="h5 fw-bold mb-3">Salles disponibles</h2>` +
      (available.length
        ? available
            .map(
              (r) =>
                `<article class="room-card"><div><h3 class="h6 fw-bold mb-1">${r.name}</h3><p>Capacité : ${r.capacity} personnes · ${start} — ${end}</p></div><div class="d-flex align-items-center gap-3"><span class="badge-available">Disponible</span><button class="btn btn-primary" data-book="${r.id}" data-name="${r.name}" data-date="${date}" data-start="${start}" data-end="${end}">Réserver</button></div></article>`,
            )
            .join("")
        : '<div class="panel empty-state">Aucune salle disponible pour ce créneau. Essayez un autre horaire.</div>');
    target.querySelectorAll("[data-book]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const u = currentUser(),
          reservations = read(RES_KEY);
        reservations.push({
          id: Date.now(),
          userId: u.id,
          roomId: Number(btn.dataset.book),
          room: btn.dataset.name,
          date: btn.dataset.date,
          start: btn.dataset.start,
          end: btn.dataset.end,
        });
        write(RES_KEY, reservations);
        alertBox("Votre réservation a été enregistrée.", "success");
        target.innerHTML = "";
        setTimeout(() => (location.href = "dashboard.html"), 700);
      }),
    );
  });
}
function initManage() {
  const tbody = $("#manage-reservations");
  if (!tbody) return;
  requireUser();
  const u = currentUser();
  function render() {
    const rows = read(RES_KEY).filter((r) => r.userId === u.id);
    tbody.innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<tr><td>${r.room}</td><td>${dateLabel(r.date)}</td><td>${r.start}</td><td>${r.end}</td><td><button class="btn btn-sm btn-outline-danger" data-delete="${r.id}">Supprimer</button></td></tr>`,
          )
          .join("")
      : '<tr><td colspan="5" class="empty-state">Vous n’avez aucune réservation.</td></tr>';
    tbody.querySelectorAll("[data-delete]").forEach((b) =>
      b.addEventListener("click", () => {
        if (confirm("Supprimer cette réservation ?")) {
          write(
            RES_KEY,
            read(RES_KEY).filter((r) => r.id !== Number(b.dataset.delete)),
          );
          render();
        }
      }),
    );
  }
  render();
}
document.querySelectorAll("[data-logout]").forEach((b) =>
  b.addEventListener("click", () => {
    localStorage.removeItem(CURRENT_KEY);
    location.href = "index.html";
  }),
);
document
  .querySelectorAll("[data-year]")
  .forEach((e) => (e.textContent = new Date().getFullYear()));
initRegister();
initLogin();
initDashboard();
initAvailability();
initManage();
