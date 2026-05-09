const myUploads = document.getElementById("myUploads");
const reloadBtn = document.getElementById("reloadBtn");
const logoutBtn = document.getElementById("logoutBtn");

function renderUploadCard(group) {
  const cards = group.favorites
    .map((item) => {
      const spotifyEmbed = item.spotifyTrackId
        ? `
          <iframe
            style="border-radius:12px; margin-top:8px;"
            src="https://open.spotify.com/embed/track/${item.spotifyTrackId}?utm_source=generator"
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
          <p class="badge ${item.visibility}">${item.visibility.toUpperCase()}</p>
          ${
            item.visibility === "public" && item.photoUrl
              ? `<img src="${item.photoUrl}" alt="${escapeHtml(item.title)}" />`
              : "<p class='meta'>Foto private tersimpan di server (tidak dipublish).</p>"
          }
          <h4>${escapeHtml(item.title)}</h4>
          ${item.note ? `<p>${escapeHtml(item.note)}</p>` : "<p class='meta'>Tanpa catatan.</p>"}
          ${spotifyEmbed}
        </article>
      `;
    })
    .join("");

  return `
    <section class="profile-card">
      <h3>${escapeHtml(group.studentName)}</h3>
      <p class="meta">Upload: ${new Date(group.createdAt).toLocaleDateString("id-ID")}</p>
      <div class="favorite-grid">${cards}</div>
    </section>
  `;
}

async function loadMyUploads() {
  myUploads.innerHTML = "<p class='meta'>Loading data upload...</p>";
  try {
    const data = await apiFetch("/api/my-uploads");
    if (!data.length) {
      myUploads.innerHTML = "<p class='meta'>Belum ada upload dari akun ini.</p>";
      return;
    }
    myUploads.innerHTML = data.map(renderUploadCard).join("");
  } catch (error) {
    myUploads.innerHTML = `<p class='message error'>${escapeHtml(error.message)}</p>`;
  }
}

reloadBtn.addEventListener("click", loadMyUploads);
logoutBtn.addEventListener("click", async () => {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch (error) {
    // ignore logout error
  }
  clearToken();
  location.href = "/index.html";
});

(async () => {
  const me = await requireAuth();
  if (!me) return;
  loadMyUploads();
})();
