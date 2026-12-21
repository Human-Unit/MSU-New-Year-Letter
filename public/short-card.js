(() => {
  const link = document.getElementById("short-open");
  const status = document.getElementById("short-status");
  if (!link || !status) return;
  const prefix = location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{24}$/.test(prefix)) {
    status.textContent = "Скопируйте короткую ссылку целиком, вместе с частью после #.";
    return;
  }
  link.href = link.dataset.path + "#" + link.dataset.version + "." + prefix + link.dataset.tail;
  link.hidden = false;
})();
