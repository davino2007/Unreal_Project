const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginMessage = document.getElementById("loginMessage");
const registerMessage = document.getElementById("registerMessage");

if (getToken()) {
  location.href = "/beranda.html";
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.className = "message";
  loginMessage.textContent = "Login...";
  const formData = new FormData(loginForm);

  try {
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: String(formData.get("username") || "").trim(),
        password: String(formData.get("password") || "").trim()
      })
    });
    setToken(data.token);
    location.href = "/beranda.html";
  } catch (error) {
    loginMessage.className = "message error";
    loginMessage.textContent = error.message;
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registerMessage.className = "message";
  registerMessage.textContent = "Membuat akun...";
  const formData = new FormData(registerForm);

  try {
    await apiFetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: String(formData.get("fullName") || "").trim(),
        studentName: String(formData.get("studentName") || "").trim(),
        username: String(formData.get("username") || "").trim(),
        password: String(formData.get("password") || "").trim()
      })
    });
    registerMessage.className = "message success";
    registerMessage.textContent = "Akun berhasil dibuat. Sekarang login ya.";
    registerForm.reset();
  } catch (error) {
    registerMessage.className = "message error";
    registerMessage.textContent = error.message;
  }
});
