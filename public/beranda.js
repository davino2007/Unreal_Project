const form = document.getElementById("favoritesForm");
const formMessage = document.getElementById("formMessage");
const profilesContainer = document.getElementById("profilesContainer");
const refreshBtn = document.getElementById("refreshBtn");
const logoutBtn = document.getElementById("logoutBtn");
const studentNameInput = document.getElementById("studentName");
const welcomeText = document.getElementById("welcomeText");

async function loadProfiles() {
  profilesContainer.innerHTML = "<p class='meta'>Loading profil publik...</p>";
  try {
    const data = await apiFetch("/api/public-profiles");
    if (!data.length) {
      profilesContainer.innerHTML = "<p class='meta'>Belum ada data publik.</p>";
      return;
    }

    profilesContainer.innerHTML = data
      .map((profile) => {
        const favoritesHtml = profile.favorites
          .map((fav) => {
            const spotifyEmbed = fav.spotifyTrackId
              ? `
                <iframe
                  style="border-radius:12px; margin-top:8px;"
                  src="https://open.spotify.com/embed/track/${fav.spotifyTrackId}?utm_source=generator"
                  width="100%"
                  height="80"
                  frameborder="0"
                  allowfullscreen=""
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                ></iframe>
              `
              : "";
            return `
              <article class="favorite-item">
                ${fav.photoUrl ? `<img src="${fav.photoUrl}" alt="${escapeHtml(fav.title)}" />` : "<p class='meta'>Foto tidak tersedia.</p>"}
                <h4>${escapeHtml(fav.title)}</h4>
                ${fav.note ? `<p>${escapeHtml(fav.note)}</p>` : "<p class='meta'>Tanpa catatan.</p>"}
                ${spotifyEmbed}
              </article>
            `;
          })
          .join("");
        return `
          <section class="profile-card">
            <h3>${escapeHtml(profile.studentName)}</h3>
            <p class="meta">Dibuat: ${new Date(profile.createdAt).toLocaleDateString("id-ID")}</p>
            <div class="favorite-grid">${favoritesHtml}</div>
          </section>
        `;
      })
      .join("");
  } catch (error) {
    profilesContainer.innerHTML = `<p class='message error'>${escapeHtml(error.message)}</p>`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.className = "message";
  formMessage.textContent = "Menyimpan data...";

  const formData = new FormData(form);

  try {
    const currentStudentName = studentNameInput.value;
    const data = await apiFetch("/api/submit", {
      method: "POST",
      body: formData
    });
    formMessage.className = "message success";
    const remaining = data.remaining || {};
    formMessage.textContent =
      `${data.message || "Berhasil disimpan."} Sisa public: ${remaining.public ?? "-"}, sisa private: ${remaining.private ?? "-"}.`;
    form.reset();
    studentNameInput.value = currentStudentName;
    loadProfiles();
  } catch (error) {
    formMessage.className = "message error";
    formMessage.textContent = error.message;
  }
});

refreshBtn.addEventListener("click", loadProfiles);
logoutBtn.addEventListener("click", async () => {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch (error) {
    // ignore logout error, local session still cleared
  }
  clearToken();
  location.href = "/index.html";
});

(async () => {
  const me = await requireAuth();
  if (!me) return;
  studentNameInput.value = me.studentName || me.fullName;
  welcomeText.textContent = `Selamat datang, ${me.fullName}!`;
  loadProfiles();
})();
