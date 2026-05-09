const accountForm = document.getElementById("accountForm");
const usernameInput = document.getElementById("username");
const fullNameInput = document.getElementById("fullName");
const studentNameInput = document.getElementById("studentName");
const accountMessage = document.getElementById("accountMessage");
const logoutBtn = document.getElementById("logoutBtn");

logoutBtn.addEventListener("click", async () => {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch (error) {
    // ignore logout error
  }
  clearToken();
  location.href = "/index.html";
});

accountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  accountMessage.className = "message";
  accountMessage.textContent = "Menyimpan perubahan...";

  try {
    const data = await apiFetch("/api/auth/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: fullNameInput.value.trim(),
        studentName: studentNameInput.value.trim()
      })
    });
    accountMessage.className = "message success";
    accountMessage.textContent = data.message || "Tersimpan.";
  } catch (error) {
    accountMessage.className = "message error";
    accountMessage.textContent = error.message;
  }
});

(async () => {
  const me = await requireAuth();
  if (!me) return;
  usernameInput.value = me.username || "";
  fullNameInput.value = me.fullName || "";
  studentNameInput.value = me.studentName || "";
})();
