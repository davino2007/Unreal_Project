const itemsContainer = document.getElementById("itemsContainer");
const form = document.getElementById("favoritesForm");
const formMessage = document.getElementById("formMessage");
const profilesContainer = document.getElementById("profilesContainer");
const refreshBtn = document.getElementById("refreshBtn");
const TOTAL_ITEMS = 10;
const PUBLIC_ITEMS = 5;

function escapeHtml(value = "") {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getVisibilityLabel(index) {
  return index <= PUBLIC_ITEMS ? "public" : "private";
}

function renderItemFields() {
  itemsContainer.innerHTML = "";
  for (let i = 1; i <= TOTAL_ITEMS; i += 1) {
    const visibility = getVisibilityLabel(i);
    const visibilityText = visibility === "public" ? "Public" : "Private";
    const box = document.createElement("div");
    box.className = "item-box";
    box.innerHTML = `
      <h3>Favorit #${i} (${visibilityText})</h3>
      <label>Judul/Topik Favorit</label>
      <input type="text" name="title_${i}" required />

      <label>Catatan Kecil</label>
      <textarea name="note_${i}" placeholder="Cerita singkat tentang foto ini"></textarea>

      <label>Spotify URL (track)</label>
      <input type="url" name="spotify_${i}" placeholder="https://open.spotify.com/track/..." />

      <label>Foto</label>
      <input type="file" name="photo_${i}" accept="image/*" required />

      <input type="hidden" name="visibility_${i}" value="${visibility}" />
      <p class="meta">Visibilitas terkunci: ${visibilityText}</p>
    `;
    itemsContainer.appendChild(box);
  }
}

async function loadProfiles() {
  profilesContainer.innerHTML = "<p class='meta'>Loading profil publik...</p>";
  try {
    const response = await fetch("/api/public-profiles");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal memuat profil.");
    }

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

            const note = fav.note ? `<p>${escapeHtml(fav.note)}</p>` : "<p class='meta'>Tanpa catatan.</p>";
            const image = fav.photoUrl
              ? `<img src="${fav.photoUrl}" alt="${escapeHtml(fav.title)}" />`
              : "<p class='meta'>Foto tidak tersedia.</p>";

            return `
              <article class="favorite-item">
                ${image}
                <h4>${escapeHtml(fav.title)}</h4>
                ${note}
                ${spotifyEmbed}
              </article>
            `;
          })
          .join("");

        return `
          <section class="profile-card">
            <h3>${escapeHtml(profile.studentName)}</h3>
            <p class="meta">Dibuat: ${new Date(profile.createdAt).toLocaleString("id-ID")}</p>
            <div class="favorite-grid">${favoritesHtml}</div>
          </section>
        `;
      })
      .join("");
  } catch (err) {
    profilesContainer.innerHTML = `<p class='message error'>${escapeHtml(err.message)}</p>`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.className = "message";
  formMessage.textContent = "Menyimpan data...";

  const formData = new FormData(form);
  formData.set("totalItems", String(TOTAL_ITEMS));

  try {
    const response = await fetch("/api/submit", {
      method: "POST",
      body: formData
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal menyimpan.");
    }

    formMessage.className = "message success";
    formMessage.textContent = data.message || "Berhasil disimpan.";
    form.reset();
    renderItemFields();
    loadProfiles();
  } catch (err) {
    formMessage.className = "message error";
    formMessage.textContent = err.message;
  }
});

refreshBtn.addEventListener("click", loadProfiles);

renderItemFields();
loadProfiles();
