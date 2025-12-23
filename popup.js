const api = typeof browser !== 'undefined' ? browser : chrome;

document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggleBtn');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  function updateUI(active) {
    if (active) {
      statusDot.classList.add('active');
      statusText.textContent = 'Active';
      toggleBtn.textContent = 'Deactivate';
      toggleBtn.classList.remove('activate');
      toggleBtn.classList.add('deactivate');
    } else {
      statusDot.classList.remove('active');
      statusText.textContent = 'Inactive';
      toggleBtn.textContent = 'Activate';
      toggleBtn.classList.remove('deactivate');
      toggleBtn.classList.add('activate');
    }
  }

  api.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      api.tabs.sendMessage(tabs[0].id, { action: 'getState' }, (response) => {
        if (response) {
          updateUI(response.active);
        }
      });
    }
  });

  toggleBtn.addEventListener('click', () => {
    api.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        api.tabs.sendMessage(tabs[0].id, { action: 'toggle' }, (response) => {
          if (response) {
            updateUI(response.active);
          }
        });
      }
    });
  });
});
