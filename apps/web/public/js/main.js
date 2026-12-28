/* Browser-side JavaScript for the pages rendered with HBS */
(() => {
  'use strict';

  // 1. Form validation with Bootstrap classes
  document.querySelectorAll('form.needs-validation').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!form.checkValidity()) {
        event.preventDefault();
        event.stopPropagation();
      }
      form.classList.add('was-validated');
    });
  });

  // 2. Confirmation before submitting forms marked with data-confirm
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  });

  // 3. Auto-dismiss flash alerts after a few seconds
  document.querySelectorAll('.alert-success, .alert-info').forEach((alertEl) => {
    setTimeout(() => {
      const instance = window.bootstrap?.Alert.getOrCreateInstance(alertEl);
      instance?.close();
    }, 6000);
  });

  // 4. Maximum date for the birthdate field (it cannot be in the future)
  const birth = document.getElementById('birthdate');
  if (birth) birth.max = new Date().toISOString().split('T')[0];

  // 5. Catalog filters are applied when a dropdown changes
  document.querySelectorAll('.filters-card select').forEach((select) => {
    select.addEventListener('change', () => select.form.requestSubmit());
  });
})();
