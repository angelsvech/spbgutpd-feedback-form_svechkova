const form = document.querySelector("#feedbackForm");
const messageField = document.querySelector("#comment");
const messageCounter = document.querySelector("#message-counter");
const submitButton = document.querySelector("#submitButton");
const buttonText = submitButton.querySelector(".button-text");
const buttonLoader = submitButton.querySelector(".button-loader");
const statusBox = document.querySelector("#formMessage");

let cooldownInterval = null;

function showStatus(message, type) {
  statusBox.textContent = message;
  statusBox.className = `message is-visible ${type}`;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  buttonText.hidden = isLoading;
  buttonLoader.hidden = !isLoading;
}

function startCooldown(seconds = 30) {
  let remaining = seconds;
  submitButton.disabled = true;
  buttonText.hidden = false;
  buttonLoader.hidden = true;
  buttonText.textContent = `Повторная отправка через ${remaining} сек.`;

  if (cooldownInterval) clearInterval(cooldownInterval);
  cooldownInterval = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      buttonText.textContent = `Повторная отправка через ${remaining} сек.`;
    } else {
      clearInterval(cooldownInterval);
      cooldownInterval = null;
      submitButton.disabled = false;
      buttonText.textContent = "Отправить сообщение";
    }
  }, 1000);
}

messageField.addEventListener("input", () => {
  messageCounter.textContent = `${messageField.value.length} / 1500`;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusBox.className = "message";
  statusBox.textContent = "";

  if (!form.checkValidity()) {
    form.reportValidity();
    showStatus("Проверьте обязательные поля и правильность введённых данных.", "error");
    return;
  }

  const formData = new FormData(form);
  const payload = {
    name: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
    website: formData.get("website")
  };

  setLoading(true);
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "Сервис временно недоступен. Попробуйте позже.");
    }

    form.reset();
    messageCounter.textContent = "0 / 1500";
    showStatus(result.message || "Сообщение успешно отправлено администратору.", "success");
    startCooldown(30);
  } catch (error) {
    showStatus(error.message || "Не удалось отправить сообщение.", "error");
    setLoading(false);
  }
});
